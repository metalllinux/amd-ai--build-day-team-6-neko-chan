// Tool definitions for the AI agent

import { getDeals, getCommitments, getSummary, addActivity, addCommitment, updateDeal, reviewDeal, getState } from "@/lib/store";
import { extractFromText } from "@/lib/extractor";
import { STAGES } from "@/lib/data";

export const TOOL_DEFINITIONS = [
  {
    name: "get_deals",
    description: "商談台帳の全商談の一覧を取得する。各商談のID、顧客名、金額、申告ステージ、根拠ステージ、乖離額、停滞・確認待ちフラグを返す。",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "get_deal",
    description: "特定の商談の詳細情報（約束、活動ログ込み）を取得する。",
    parameters: {
      type: "object",
      properties: { deal_id: { type: "string", description: "商談ID (例: D-001)" } },
      required: ["deal_id"],
    },
  },
  {
    name: "get_summary",
    description: "パイプライン全体のサマリー（申告額合計、根拠額合計、乖離、通知件数）を返す。",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "extract_text",
    description: "入力されたテキスト（メール、文字起こし、音声レポート、チャット）から商談ID・約束・ステージ・根拠を抽出する。結果はJSONで返る。",
    parameters: {
      type: "object",
      properties: { text: { type: "string", description: "抽出元のテキスト" } },
      required: ["text"],
    },
  },
  {
    name: "add_activity",
    description: "商談に新しい活動（メール、音声レポートなど）を登録する。LLMが自動で約束とステージを抽出する。",
    parameters: {
      type: "object",
      properties: {
        deal_id: { type: "string", description: "商談ID" },
        activity_type: { type: "string", enum: ["email", "オンライン商談", "音声レポート", "電話", "ビジネスチャット"], description: "活動の種別" },
        content: { type: "string", description: "活動の本文" },
      },
      required: ["deal_id", "activity_type", "content"],
    },
  },
  {
    name: "review_deal",
    description: "確認待ち中の商談のステージを承認または修正する。",
    parameters: {
      type: "object",
      properties: {
        deal_id: { type: "string" },
        action: { type: "string", enum: ["approve", "correct"], description: "承認(根拠に合わせる) or 修正" },
        new_stage: { type: "integer", description: "修正時の新しいステージ番号", minimum: 1, maximum: 7 },
      },
      required: ["deal_id", "action"],
    },
  },
  {
    name: "get_notifications",
    description: "現在の通知一覧（期限超過、停滞、失注候補、約束なし）を返す。営業推進部長向けのアラートに使う。",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "scan_overdue",
    description: "お客様の約束の期限を超過している商談をスキャンして返す。停滞商談や落ちている案件が一目でわかる。",
    parameters: { type: "object", properties: {} },
  },
];

export async function executeTool(name, args) {
  switch (name) {
    case "get_deals": {
      const deals = getDeals();
      return { deals: deals.map(d => ({ id: d.deal_id, name: d.deal_name, customer: d.customer_name, amount: d.amount, claimed: d.claimed_stage_label, evidence: d.evidence_stage_label, gap: d.gap, needs_review: d.needs_review, stagnant: d.stagnant, lost: d.lost_candidate })) };
    }
    case "get_deal": {
      const deal = getDeals().find(d => d.deal_id === args.deal_id);
      if (!deal) return { error: "商談が見つかりません" };
      const comms = getCommitments(args.deal_id);
      return { deal, commitments: comms };
    }
    case "get_summary": return getSummary();
    case "extract_text": {
      const deals = getDeals();
      const ctx = deals.map(d => `- ${d.deal_id}: ${d.deal_name} (${d.customer_name})`).join("\n");
      return await extractFromText(args.text, ctx);
    }
    case "add_activity": {
      const activity = addActivity(args.deal_id, args.activity_type, args.content);
      const deals = getDeals();
      const ctx = deals.map(d => `- ${d.deal_id}: ${d.deal_name} (${d.customer_name})`).join("\n");
      const result = await extractFromText(args.content, ctx);
      const effectiveDealId = result.deal_id || args.deal_id;

      for (const c of result.customer_commitments || []) {
        addCommitment(effectiveDealId, "お客様", c.person, c.content, c.deadline, "LLM抽出", c.content);
      }
      for (const c of result.company_commitments || []) {
        addCommitment(effectiveDealId, "自社", c.person, c.content, c.deadline, "LLM抽出", "");
      }

      let updatedDeal = null;
      if (result.suggested_stage && result.confidence >= 0.5) {
        updatedDeal = updateDeal(effectiveDealId, {
          evidence_stage: result.suggested_stage,
          evidence_quote: result.evidence_quote,
          evidence_source: args.activity_type,
          evidence_date: new Date().toISOString().slice(0, 10),
          last_activity_date: new Date().toISOString().slice(0, 10),
        });
        if (updatedDeal && updatedDeal.evidence_stage < updatedDeal.claimed_stage) {
          updateDeal(effectiveDealId, { needs_review: true });
        }
      }

      return { activity, extraction: result, updated_deal: getDeals().find(d => d.deal_id === effectiveDealId) };
    }
    case "review_deal": return reviewDeal(args.deal_id, args.action, args.new_stage, args.evidence_quote);
    case "get_notifications": {
      const summary = getSummary();
      return { notifications: summary.notificatons, counts: { needs_review: summary.needs_review_count, stagnant: summary.stagnant_count, lost: summary.lost_candidate_count } };
    }
    case "scan_overdue": {
      const deals = getDeals();
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const overdue = deals.filter(d => {
        if (!d.next_customer_deadline) return false;
        return new Date(d.next_customer_deadline) < today;
      });
      return {
        overdue_count: overdue.length,
        deals: overdue.map(d => ({ id: d.deal_id, name: d.deal_name, customer: d.customer_name, commitment: d.next_customer_commitment, deadline: d.next_customer_deadline, days_overdue: Math.ceil((today - new Date(d.next_customer_deadline)) / 86400000) })),
      };
    }
    default: return { error: `Unknown tool: ${name}` };
  }
}
