// Data models and dummy data generator

export const STAGES = {
  1: { label: "課題確認", prob: 0.10 },
  2: { label: "検討体制確認", prob: 0.20 },
  3: { label: "提案・評価", prob: 0.40 },
  4: { label: "見積・稟議", prob: 0.60 },
  5: { label: "契約手続き", prob: 0.80 },
  6: { label: "受注", prob: 1.00 },
  7: { label: "失注", prob: 0.00 },
};

export const ACTIVITY_TYPES = ["email", "オンライン商談", "音声レポート", "電話", "ビジネスチャット"];

const EVIDENCE_QUOTES = {
  1: "「月末の集計に3日かかっていて、ミスも多い」と営業推進部長が述べた",
  2: "「4月導入で、部長も次回同席します」とお客様が言った",
  3: "「来週金曜までに社内で試します」と約束した",
  4: "「今月の稟議に上げます」と言った",
  5: "「法務で契約書を確認中です」と連絡があった",
  6: "注文書をメールで受領した",
  7: "「今期は見送ります」と明言した",
};

const DEAL_DEFS = [
  { customer: "株式会社テクノフューチャー", name: "ERP基幹システム刷新", amount: 5000, close: "2026-06", claimed: 6, evidence: 6, stagnant: false, lost: false },
  { customer: "メディカルシステムズ株式会社", name: "電子カレテ管理システム", amount: 3000, close: "2026-04", claimed: 6, evidence: 6, stagnant: false, lost: false },
  { customer: "株式会社ロジネクスト", name: "倉庫WMSリプレイス", amount: 2000, close: "2026-05", claimed: 6, evidence: 6, stagnant: false, lost: false },
  { customer: "株式会社データストリーム", name: "BIダッシュボード構築", amount: 8000, close: "2026-07", claimed: 4, evidence: 3, stagnant: false, lost: false },
  { customer: "山田製薬株式会社", name: "製造実行システム更新", amount: 12000, close: "2026-09", claimed: 3, evidence: 2, stagnant: false, lost: false },
  { customer: "株式会社スマートリテール", name: "POSデータ連携基盤", amount: 4500, close: "2026-06", claimed: 5, evidence: 4, stagnant: false, lost: false },
  { customer: "株式会社セキュアネット", name: "セキュリティ監視サビース", amount: 3500, close: "2026-08", claimed: 2, evidence: 1, stagnant: false, lost: false },
  { customer: "株式会社フューチャーエッジ", name: "AI予測発注システム", amount: 6000, close: "2026-10", claimed: 3, evidence: 3, stagnant: true, lost: false },
  { customer: "株式会社グリーンエネジー", name: "EMSエネルギ-管理", amount: 4000, close: "2026-07", claimed: 2, evidence: 2, stagnant: true, lost: false },
  { customer: "株式会社ネクストウェーブ", name: "クラウド移行支援", amount: 7000, close: "2026-05", claimed: 1, evidence: 1, stagnant: false, lost: true },
];

const SAMPLE_CONTENTS = [
  "メール：次回打合せの日程調整",
  "オンライン商談：課題のヒアリング",
  "オンライン商談：デモの実施",
  "音声レポート：お客様が社内試用の結果を連絡。来月の稟議に諮る予定",
  "音声レポート：見積の確認。法務へ展開の予定",
  "電話：契約条件の確認",
  "電話：納期の打合せ",
  "ビジネスチャット：技術質疑への回答",
  "ビジネスチャット：スケジユール確認",
  "メール：注文書の送付",
];

function randomInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function randomChoice(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function daysAgo(n) { const d = new Date(); d.setDate(d.getDate() - n); return d; }
function daysFromNow(n) { const d = new Date(); d.setDate(d.getDate() + n); return d; }

function makeId(prefix, i, j) {
  return `${prefix}-${String(i + 1).padStart(3, "0")}${j !== undefined ? `-${j + 1}` : ""}`;
}

export function generateDummyData() {
  const deals = [];
  const commitments = [];
  const activities = [];

  for (let i = 0; i < DEAL_DEFS.length; i++) {
    const def = DEAL_DEFS[i];
    const dealId = makeId("D", i);

    const claimedAmount = Math.floor(def.amount * STAGES[def.claimed].prob);
    const evidenceAmount = Math.floor(def.amount * (STAGES[def.evidence]?.prob || 0));
    const gap = claimedAmount - evidenceAmount;

    const custDeadline = def.stagnant || def.lost
      ? daysAgo(randomInt(15, 30))
      : daysFromNow(randomInt(-10, 30));
    const compDeadline = daysFromNow(randomInt(1, 14));

    // Trap deal: D-005 looks healthy but customer deadline passed
    const needsReview = dealId === "D-005" || (def.claimed > def.evidence && gap > 0);

    const deal = {
      deal_id: dealId,
      customer_name: def.customer,
      deal_name: def.name,
      sales_person: "吉野 賢治",
      amount: def.amount,
      expected_close_month: def.close,
      claimed_stage: def.claimed,
      claimed_stage_label: STAGES[def.claimed].label,
      evidence_stage: def.evidence,
      evidence_stage_label: STAGES[def.evidence]?.label || "",
      evidence_quote: EVIDENCE_QUOTES[def.evidence] || "",
      evidence_source: i % 2 === 0 ? "音声レポート" : "メール",
      evidence_date: daysAgo(randomInt(1, 30)).toISOString().slice(0, 10),
      claimed_amount: claimedAmount,
      evidence_amount: evidenceAmount,
      gap,
      next_customer_commitment: i % 3 === 0 ? "社内試用の結果を連絡" : "次回打合せの日程を調整",
      next_customer_deadline: custDeadline.toISOString().slice(0, 10),
      next_company_commitment: i % 2 === 0 ? "提案書を送付" : "見積書を作成",
      next_company_deadline: compDeadline.toISOString().slice(0, 10),
      last_activity_date: daysAgo(randomInt(0, 14)).toISOString().slice(0, 10),
      needs_review: needsReview,
      stagnant: def.stagnant,
      lost_candidate: def.lost,
    };
    deals.push(deal);

    // Customer commitment
    commitments.push({
      commitment_id: makeId("C", i, 1),
      deal_id: dealId,
      who: "お客様",
      person: `${def.customer} 担当者`,
      content: deal.next_customer_commitment,
      deadline: deal.next_customer_deadline,
      status: new Date(deal.next_customer_deadline) < new Date() ? "期限超過" : "未完了",
      source: "オンライン商談",
      quote: "「来週中に連絡します」",
    });

    // Company commitment
    commitments.push({
      commitment_id: makeId("C", i, 2),
      deal_id: dealId,
      who: "自社",
      person: "吉野 賢治",
      content: deal.next_company_commitment,
      deadline: deal.next_company_deadline,
      status: "未完了",
      source: "社内",
      quote: "",
    });

    // 3-5 activities per deal
    const numActs = randomInt(3, 5);
    for (let j = 0; j < numActs; j++) {
      activities.push({
        activity_id: makeId("A", i, j),
        deal_id: dealId,
        timestamp: daysAgo(randomInt(0, 60)).toISOString(),
        activity_type: randomChoice(ACTIVITY_TYPES),
        content: `[${def.customer}] ${randomChoice(SAMPLE_CONTENTS)}`,
        confidence: Math.round((0.5 + Math.random() * 0.5) * 100) / 100,
      });
    }
  }

  return { deals, commitments, activities };
}

export function computeNotifications(deals, commitments) {
  const notes = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (const d of deals) {
    // Company deadline tomorrow
    if (d.next_company_deadline) {
      const dl = new Date(d.next_company_deadline);
      const daysLeft = Math.ceil((dl - today) / 86400000);
      if (daysLeft === 1) {
        notes.push({ deal_id: d.deal_id, deal_name: d.deal_name, type: "company_deadline_tomorrow", message: `自社の約束「${d.next_company_commitment}」の期限が明日です` });
      }
    }

    // Customer deadline overdue
    if (d.next_customer_deadline) {
      const dl = new Date(d.next_customer_deadline);
      const daysOver = Math.ceil((today - dl) / 86400000);
      if (daysOver > 0) {
        notes.push({ deal_id: d.deal_id, deal_name: d.deal_name, type: "customer_deadline_overdue", message: `お客様の約束「${d.next_customer_commitment}」の期限を${daysOver}日超過` });
      }
      if (daysOver > 14 && !d.stagnant) {
        notes.push({ deal_id: d.deal_id, deal_name: d.deal_name, type: "stagnant", message: `お客様の約束期限から${daysOver}日経過。停滞の印を付けました` });
      }
    }

    // No commitments
    const hasCust = commitments.some(c => c.deal_id === d.deal_id && c.who === "お客様");
    const hasComp = commitments.some(c => c.deal_id === d.deal_id && c.who === "自社");
    if (!hasCust && !hasComp) {
      notes.push({ deal_id: d.deal_id, deal_name: d.deal_name, type: "no_commitments", message: "どちらにも約束がありません" });
    }

    if (d.lost_candidate) {
      notes.push({ deal_id: d.deal_id, deal_name: d.deal_name, type: "lost_candidate", message: "60日間反応がなく、失注候補です。確認してください" });
    }
  }

  return notes;
}

export function computeSummary(deals, commitments) {
  const notifications = computeNotifications(deals, commitments);
  return {
    total_deals: deals.length,
    total_claimed_amount: deals.reduce((s, d) => s + d.claimed_amount, 0),
    total_evidence_amount: deals.reduce((s, d) => s + d.evidence_amount, 0),
    total_gap: deals.reduce((s, d) => s + d.gap, 0),
    needs_review_count: deals.filter(d => d.needs_review).length,
    stagnant_count: deals.filter(d => d.stagnant).length,
    lost_candidate_count: deals.filter(d => d.lost_candidate).length,
    notifications,
  };
}
