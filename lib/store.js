import path from "node:path";
import databasePackage from "./local-database.cjs";
import { generateDummyData, computeSummary, STAGES } from "./data.js";

const { LocalDatabase } = databasePackage;
const database = new LocalDatabase(
  process.env.NEKO_DATABASE_PATH || (process.env.VERCEL ? "/tmp/neko-chan.sqlite" : path.join(process.cwd(), "data", "neko-chan.sqlite")),
);

let state = null;

function persist() {
  database.saveState(getState());
}

export function getState() {
  if (!state) {
    state = database.loadState() || generateDummyData();
    database.saveState(state);
  }
  return state;
}

export function getDeals() {
  return getState().deals;
}

export function getCommitments(dealId) {
  const all = getState().commitments;
  return dealId ? all.filter(c => c.deal_id === dealId) : all;
}

export function getActivities(dealId) {
  const all = getState().activities;
  return dealId ? all.filter(a => a.deal_id === dealId) : all;
}

export function getSummary() {
  return computeSummary(getState().deals, getState().commitments);
}

export function addActivity(dealId, activityType, content) {
  const s = getState();

  const activity = {
    activity_id: `A-NEW-${Date.now().toString(36)}`,
    deal_id: dealId,
    timestamp: new Date().toISOString(),
    activity_type: activityType,
    content,
    confidence: 0.8,
  };
  s.activities.push(activity);
  persist();

  return activity;
}

export function addCommitment(dealId, who, person, content, deadline, source, quote) {
  const s = getState();
  const c = {
    commitment_id: `C-EXT-${Date.now().toString(36)}`,
    deal_id: dealId,
    who,
    person: person || "",
    content: content || "",
    deadline: deadline || null,
    status: "未完了",
    source: source || "LLM抽出",
    quote: quote || "",
  };
  s.commitments.push(c);
  persist();
  return c;
}

export function updateDeal(dealId, updates) {
  const deal = getState().deals.find(d => d.deal_id === dealId);
  if (!deal) return null;

  if (updates.evidence_stage !== undefined) {
    deal.evidence_stage = updates.evidence_stage;
    deal.evidence_stage_label = STAGES[updates.evidence_stage]?.label || "";
    deal.evidence_amount = Math.floor(deal.amount * (STAGES[updates.evidence_stage]?.prob || 0));
    deal.gap = deal.claimed_amount - deal.evidence_amount;
  }
  if (updates.evidence_quote !== undefined) deal.evidence_quote = updates.evidence_quote;
  if (updates.evidence_source !== undefined) deal.evidence_source = updates.evidence_source;
  if (updates.evidence_date !== undefined) deal.evidence_date = updates.evidence_date;
  if (updates.needs_review !== undefined) deal.needs_review = updates.needs_review;
  if (updates.last_activity_date !== undefined) deal.last_activity_date = updates.last_activity_date;
  if (updates.claimed_stage !== undefined) {
    deal.claimed_stage = updates.claimed_stage;
    deal.claimed_stage_label = STAGES[updates.claimed_stage]?.label || "";
    deal.claimed_amount = Math.floor(deal.amount * (STAGES[updates.claimed_stage]?.prob || 0));
    deal.gap = deal.claimed_amount - deal.evidence_amount;
  }

  persist();
  return deal;
}

export function reviewDeal(dealId, action, newStage, newEvidenceQuote) {
  const deal = getState().deals.find(d => d.deal_id === dealId);
  if (!deal) return null;

  if (action === "approve") {
    deal.claimed_stage = deal.evidence_stage;
    deal.claimed_stage_label = STAGES[deal.evidence_stage]?.label || "";
    deal.claimed_amount = deal.evidence_amount;
    deal.gap = 0;
    deal.needs_review = false;
  } else if (action === "correct" && newStage) {
    deal.evidence_stage = newStage;
    deal.evidence_stage_label = STAGES[newStage]?.label || "";
    deal.claimed_stage = newStage;
    deal.claimed_stage_label = STAGES[newStage]?.label || "";
    if (newEvidenceQuote) deal.evidence_quote = newEvidenceQuote;
    deal.claimed_amount = Math.floor(deal.amount * STAGES[newStage].prob);
    deal.evidence_amount = deal.claimed_amount;
    deal.gap = 0;
    deal.needs_review = false;
  }

  persist();
  return deal;
}

export function resetData() {
  state = generateDummyData();
  persist();
  return state;
}
