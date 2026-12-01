import { NextResponse } from "next/server";
import { reviewDeal, getDeals } from "@/lib/store";

export async function POST(request) {
  const body = await request.json();
  const { deal_id, action, new_stage, new_evidence_quote } = body;

  const deal = reviewDeal(deal_id, action, new_stage, new_evidence_quote);

  return NextResponse.json({ status: "ok", updated_deal: deal });
}
