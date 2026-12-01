import { NextResponse } from "next/server";
import { addActivity, addCommitment, updateDeal, getDeals } from "@/lib/store";
import { extractFromText } from "@/lib/extractor";

export async function POST(request) {
  const body = await request.json();
  const { deal_id, activity_type, content } = body;

  // Save activity
  const activity = addActivity(deal_id, activity_type, content);

  // Build deals context
  const deals = getDeals();
  const dealsContext = deals.map(d => `- ${d.deal_id}: ${d.deal_name} (${d.customer_name})`).join("\n");

  // Run LLM extraction
  const result = await extractFromText(content, dealsContext);

  // Use provided deal_id if LLM didn't find one
  const effectiveDealId = result.deal_id || deal_id;

  // Save commitments
  const custCommits = [];
  const compCommits = [];
  for (const c of result.customer_commitments || []) {
    custCommits.push(addCommitment(effectiveDealId, "お客様", c.person, c.content, c.deadline, "LLM抽出", c.content));
  }
  for (const c of result.company_commitments || []) {
    compCommits.push(addCommitment(effectiveDealId, "自社", c.person, c.content, c.deadline, "LLM抽出", ""));
  }

  // Update deal evidence
  let updatedDeal = null;
  if (result.suggested_stage && result.confidence >= 0.5) {
    updatedDeal = updateDeal(effectiveDealId, {
      evidence_stage: result.suggested_stage,
      evidence_quote: result.evidence_quote,
      evidence_source: activity_type,
      evidence_date: new Date().toISOString().slice(0, 10),
      last_activity_date: new Date().toISOString().slice(0, 10),
    });

    // Check if claimed > evidence
    if (updatedDeal && updatedDeal.evidence_stage < updatedDeal.claimed_stage) {
      updateDeal(effectiveDealId, { needs_review: true });
    }
  } else {
    updateDeal(effectiveDealId, {
      last_activity_date: new Date().toISOString().slice(0, 10),
    });
  }

  // Re-fetch updated deal
  const finalDeal = getDeals().find(d => d.deal_id === effectiveDealId);

  return NextResponse.json({
    activity,
    extraction: {
      deal_id: result.deal_id,
      customer_commitments: custCommits,
      company_commitments: compCommits,
      customer_actions: result.customer_actions || [],
      suggested_stage: result.suggested_stage ? require("@/lib/data").STAGES[result.suggested_stage]?.label : null,
      suggested_stage_num: result.suggested_stage,
      evidence_quote: result.evidence_quote,
      confidence: result.confidence,
      summary: result.summary,
    },
    updated_deal: finalDeal,
  });
}
