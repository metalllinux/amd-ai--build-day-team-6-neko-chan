import { NextResponse } from "next/server";
import { getSummary } from "@/lib/store";

export async function GET() {
  return NextResponse.json(getSummary());
}
