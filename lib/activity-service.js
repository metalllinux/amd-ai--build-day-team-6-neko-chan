import { addActivity, addCommitment, updateDeal, getDeals } from "./store.js";
import { extractFromText } from "./extractor.js";
import { STAGES } from "./data.js";

export async function processActivity(
  { deal_id, activity_type, content },
  extract = extractFromText,
) {
  const activity = addActivity(deal_id, activity_type, content);
  const deals = getDeals();
  const dealsContext = deals
    .map(d => `- ${d.deal_id}: ${d.deal_name} (${d.customer_name})`)
    .join("\n");
  const result = await extract(content, dealsContext);
  const effectiveDealId = result.deal_id || deal_id;

  const custCommits = [];
  const compCommits = [];
  for (const c of result.customer_commitments || []) {
    custCommits.push(addCommitment(effectiveDealId, "お客様", c.person, c.content, c.deadline, "LLM抽出", c.content));
  }
  for (const c of result.company_commitments || []) {
    compCommits.push(addCommitment(effectiveDealId, "自社", c.person, c.content, c.deadline, "LLM抽出", ""));
  }

  let updatedDeal = null;
  const today = new Date().toISOString().slice(0, 10);
  if (result.suggested_stage && result.confidence >= 0.5) {
    updatedDeal = updateDeal(effectiveDealId, {
      evidence_stage: result.suggested_stage,
      evidence_quote: result.evidence_quote,
      evidence_source: activity_type,
      evidence_date: today,
      last_activity_date: today,
    });
    if (updatedDeal && updatedDeal.evidence_stage < updatedDeal.claimed_stage) {
      updateDeal(effectiveDealId, { needs_review: true });
    }
  } else {
    updateDeal(effectiveDealId, { last_activity_date: today });
  }

  return {
    activity,
    extraction: {
      deal_id: result.deal_id,
      customer_commitments: custCommits,
      company_commitments: compCommits,
      customer_actions: result.customer_actions || [],
      suggested_stage: result.suggested_stage ? STAGES[result.suggested_stage]?.label : null,
      suggested_stage_num: result.suggested_stage,
      evidence_quote: result.evidence_quote,
      confidence: result.confidence,
      summary: result.summary,
    },
    updated_deal: getDeals().find(d => d.deal_id === effectiveDealId) || null,
  };
}
