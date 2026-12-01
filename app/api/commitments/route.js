import { NextResponse } from "next/server";
import { getCommitments } from "@/lib/store";

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const dealId = searchParams.get("deal_id");
  return NextResponse.json(getCommitments(dealId));
}
