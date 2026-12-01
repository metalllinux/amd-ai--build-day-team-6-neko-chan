import { NextResponse } from "next/server";
import { resetData } from "@/lib/store";

export async function POST() {
  resetData();
  return NextResponse.json({ status: "reset complete" });
}
