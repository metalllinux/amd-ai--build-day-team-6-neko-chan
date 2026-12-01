import { NextResponse } from "next/server";
import { getDeals } from "@/lib/store";

export async function GET() {
  return NextResponse.json(getDeals());
}
