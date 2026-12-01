import { NextResponse } from "next/server";
import { getInboxStatus, scanInbox } from "@/lib/inbox";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getInboxStatus());
}

export async function POST() {
  const result = await scanInbox({ retryFailed: true });
  return NextResponse.json({ ...result, folder: getInboxStatus().folder });
}
