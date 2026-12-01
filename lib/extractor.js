// LLM extraction via AI& API (OpenAI-compatible)

import OpenAI from "openai";

const PROMPT = `あなたは営業支援AIです。与えられたテキストから、以下の情報をJSONで抽出してください。

## 抽出する情報

1. deal_id: このテキストが属する商談ID（D-001, D-002 など）。特定できなければ null。
2. customer_commitments: お客様の約束のリスト。各要素:
   - person: 誰が（担当者名）
   - content: 約束の内容（例：「社内で試用し結果を連絡」）
   - deadline: 期限（YYYY-MM-DD）。なければ null。
3. company_commitments: 自社の約束のリスト。各要素:
   - person: 誰が
   - content: 約束の内容（例：「提案書を送付」）
   - deadline: 期限（YYYY-MM-DD）。なければ null。
4. customer_actions: お客様の言動のリスト（例：「課長が次回同席すると言った」）
5. suggested_stage: 以下の基準で最も適切なステージ番号（1-7）:
   - 1: お客様が課題とその影響を自分の言葉で述べた（例：「月末の集計に3日かかっている」）
   - 2: お客様が検討の時期か、決裁者・関係者を示した（例：「4月導入で、部長も次回同席します」）
   - 3: お客様が提案の場や試用を受け入れ、評価の期限を示した（例：「来週金曜までに試します」）
   - 4: お客様が見積を依頼・受領し、稟議の時期を示した（例：「今月の稟議に上げます」）
   - 5: お客様が発注の意思を示し、契約手続きに入った（例：「法務で契約書を確認中」）
   - 6: 注文書の受領、または契約の締結
   - 7: お客様が見送りを明言した（例：「今期は見送ります」）
   - 根拠がなければ null
6. evidence_quote: suggested_stage の根拠となるお客様の発言の原文
7. confidence: 抽出全体の自信（0.0 〜 1.0）
8. summary: 1文の要約

## 注意
- 根拠はお客様の言動だけ。自社の行動ではステージを進めない
- 期限付きのものを約束とする。「前向きに検討します」は根拠にしない
- 段飛ばしは可。根拠があれば1から4に進んでもよい

## 現在の商談一覧
{deals_context}

## 入力テキスト
{text}

## 出只
JSONのみを返してください。`;

// Simple keyword-based fallback when no API key
const STAGE_KEYWORDS = [
  [7, ["見送り", "中止", "やめ"]],
  [6, ["注文書", "発注", "契約締結", "受注"]],
  [5, ["契約書", "法務", "手続き", "確認中"]],
  [4, ["見積", "稟議", "予算", "稟議に上げ"]],
  [3, ["試用", "試します", "評価", "検証", "来週"]],
  [2, ["部長", "決裁者", "同席", "導入", "体制"]],
  [1, ["課是", "困", "かかって"]],
];

function ruleBasedExtract(text, dealsContext) {
  // Find deal ID
  const dealMatch = text.match(/D-\d{3}/);
  const dealId = dealMatch ? dealMatch[0] : null;

  // Find stage
  let stage = null;
  let evidenceQuote = "";
  for (const [stageNum, keywords] of STAGE_KEYWORDS) {
    for (const kw of keywords) {
      const idx = text.indexOf(kw);
      if (idx !== -1) {
        stage = stageNum;
        evidenceQuote = text.slice(Math.max(0, idx - 20), idx + kw.length + 30);
        break;
      }
    }
    if (stage) break;
  }

  // Find commitments
  const custCommits = [];
  const compCommits = [];

  if (text.includes("連絡します") || text.includes("試します")) {
    custCommits.push({ person: "", content: text.includes("試します") ? "社内で試用する" : "連絡する", deadline: null });
  }
  if (text.includes("提案書") || text.includes("送付") || text.includes("見積書")) {
    compCommits.push({ person: "", content: text.includes("見積書") ? "見積書の送付" : "提案書の送付", deadline: null });
  }

  return {
    deal_id: dealId,
    customer_commitments: custCommits,
    company_commitments: compCommits,
    customer_actions: [],
    suggested_stage: stage,
    evidence_quote: evidenceQuote.trim(),
    confidence: stage ? 0.55 : 0.3,
    summary: `ルールベス抽出: stage=${stage || "N/A"}, conf=${stage ? 0.55 : 0.3}`,
  };
}

export async function extractFromText(text, dealsContext = "") {
  const apiKey = process.env.AIAND_API_KEY;

  if (!apiKey) {
    console.log("No AIAND_API_KEY — using rule-based fallback");
    return ruleBasedExtract(text, dealsContext);
  }

  try {
    const client = new OpenAI({ apiKey, baseURL: "https://api.aiand.com/v1" });
    const prompt = PROMPT.replace("{deals_context}", dealsContext || "なし").replace("{text}", text);

    const response = await client.chat.completions.create({
      model: "google/gemma-4-31b-it",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.1,
      max_tokens: 2000,
    });

    const raw = response.choices[0].message.content.trim();
    const cleaned = raw.replace(/^```(?:json)?\s*/, "").replace(/\s*```$/, "");
    const data = JSON.parse(cleaned);

    return {
      deal_id: data.deal_id || null,
      customer_commitments: (data.customer_commitments || []).map(c => ({
        person: c.person || "",
        content: c.content || "",
        deadline: c.deadline || null,
      })),
      company_commitments: (data.company_commitments || []).map(c => ({
        person: c.person || "",
        content: c.content || "",
        deadline: c.deadline || null,
      })),
      customer_actions: data.customer_actions || [],
      suggested_stage: data.suggested_stage || null,
      evidence_quote: data.evidence_quote || "",
      confidence: data.confidence || 0.5,
      summary: data.summary || "",
    };
  } catch (e) {
    console.error("LLM extraction failed:", e.message);
    return ruleBasedExtract(text, dealsContext);
  }
}
