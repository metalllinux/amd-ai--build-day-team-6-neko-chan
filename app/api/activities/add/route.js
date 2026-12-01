import { NextResponse } from "next/server";
import { processActivity } from "@/lib/activity-service";

export async function POST(request) {
  const body = await request.json();
  return NextResponse.json(await processActivity(body));
}
