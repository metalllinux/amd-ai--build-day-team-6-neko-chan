import { NextResponse } from "next/server";
import { agentChat } from "@/lib/agent";
import { TOOL_DEFINITIONS, executeTool } from "@/lib/tools";
import { getDeals } from "@/lib/store";

export async function POST(request) {
  const body = await request.json();
  const { message, history = [] } = body;

  if (!message?.trim()) {
    return NextResponse.json({ error: "メッセージが空です" }, { status: 400 });
  }

  // Build deals context for the system prompt
  const deals = getDeals();
  const dealsContext = deals.map(d =>
    `- ${d.deal_id}: ${d.deal_name} (${d.customer_name}) | ¥${d.amount}万 | 申告=${d.claimed_stage_label} 根拠=${d.evidence_stage_label || "なし"} | 乖離=¥${d.gap}万${d.needs_review ? " ⚠確認待" : ""}${d.stagnant ? " ⏸停滞" : ""}${d.lost_candidate ? " ❌失注候補" : ""}`
  ).join("\n");

  const messages = [
    ...history,
    { role: "user", content: message },
  ];

  const response = await agentChat(messages, TOOL_DEFINITIONS, dealsContext);

  // If tool calls, execute them
  if (response.tool_calls?.length) {
    const toolResults = [];
    for (const tc of response.tool_calls) {
      try {
        const args = JSON.parse(tc.arguments);
        const result = await executeTool(tc.name, args);
        toolResults.push({ id: tc.id, name: tc.name, result });
      } catch (e) {
        toolResults.push({ id: tc.id, name: tc.name, error: e.message });
      }
    }

    // Send tool results back to agent for final response
    const followUpMessages = [
      ...messages,
      { role: "assistant", content: response.content, tool_calls: response.tool_calls },
      ...response.tool_calls.map((tc, i) => ({
        role: "tool",
        tool_call_id: tc.id,
        content: JSON.stringify(toolResults[i].result || { error: toolResults[i].error }),
      })),
    ];

    const finalResponse = await agentChat(followUpMessages, [], dealsContext);

    return NextResponse.json({
      role: "assistant",
      content: finalResponse.content,
      tool_calls: toolResults.map(tr => ({ name: tr.name, result: tr.result })),
    });
  }

  return NextResponse.json({
    role: "assistant",
    content: response.content,
  });
}
