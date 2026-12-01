// Agent chat — direct tool execution (no LLM tool-calling)

import OpenAI from "openai";

const apiKey = process.env.AIAND_API_KEY;

function getClient() {
  if (!apiKey) return null;
  return new OpenAI({ apiKey, baseURL: "https://api.aiand.com/v1" });
}

// Pattern matching for direct tool execution
const PATTERNS = [
  {
    name: "get_summary",
    patterns: [/パイプライン.*教えて|パイプライン.*状況|サマリ|申告額|根拠額|乖離|全体.*状況|pipeline|summary/i],
  },
  {
    name: "get_deals",
    patterns: [/商談.*一覧|商談.*すべて|全商談|商談.*リスト|デ.?ル.*一覧|台帳.*見せて|all deals|list deals|show deals/i],
  },
  {
    name: "scan_overdue",
    patterns: [/約束.*超過|期限.*超過|期限.*過ぎ|遅れ.*商談|年末.*整理|deadline.*過ぎ|停滞.*商談|停滞してい|overdue|stalled|stagnant/i],
  },
  {
    name: "get_notifications",
    patterns: [/通知|アラート|ねこちゃん|確認.*必要|警告|notifications|alerts/i],
  },
  {
    name: "get_deal",
    patterns: [/D-\d{3}.*(?:状況|ステータス|詳細|確認|教えて)|(?:status|detail|show).*D-\d{3}/i],
    extract: (text) => ({ deal_id: text.match(/D-\d{3}/)?.[0] }),
  },
  {
    name: "review_deal",
    patterns: [/D-\d{3}.*(?:承認|approve)/i],
    extract: (text) => ({
      deal_id: text.match(/D-\d{3}/)?.[0] || '',
      action: "approve",
    }),
  },
  {
    name: "add_activity",
    patterns: [/D-\d{3}.*(?:追加|追加して|更新|レポート取込|取り込んで)/i],
    extract: (text) => {
      const dealMatch = text.match(/D-\d{3}/);
      const typeMatch = text.match(/メール|音声レポート|オンライン商談|電話|ビジネスチャット|チャット|slack/);
      const cleaned = text.replace(/D-\d{3}/, '').replace(/(追加して?:?|して)/g, '').trim();
      return {
        deal_id: dealMatch?.[0] || "D-001",
        activity_type: typeMatch?.[0] === "メール" ? "email" : typeMatch?.[0] || "音声レポート",
        content: cleaned,
      };
    },
  },
  {
    name: "add_activity",
    patterns: [/音声レポート|文字起こし|メール.*追加|活動.*追加|活動.*入れる|取り込ん|貼り付け|入力して/],
    extract: (text) => {
      const dealMatch = text.match(/D-\d{3}/);
      const typeMatch = text.match(/メール|音声レポート|オンライン商談|電話|ビジネスチャット|チャット|slack/);
      return {
        deal_id: dealMatch?.[0] || "D-001",
        activity_type: typeMatch?.[0] === "メール" ? "email" : typeMatch?.[0] || "音声レポート",
        content: text.replace(/^(音声レポート|文字起こし|メール)[:：]?\s*/, ""),
      };
    },
  },
];

function matchTools(text) {
  const matched = [];
  for (const p of PATTERNS) {
    for (const re of p.patterns) {
      if (re.test(text)) {
        const args = p.extract ? p.extract(text) : {};
        matched.push({ name: p.name, args });
        break;
      }
    }
  }
  return matched;
}

export async function agentChat(messages, tools, dealsContext = "") {
  const client = getClient();
  if (!client) {
    return { role: "assistant", content: "AI& APIキーが設定されていません。" };
  }

  const userMessage = messages.filter(m => m.role === "user").pop()?.content || "";
  const responseLanguage = /[\u3000-\u30ff\u3400-\u9fff]/.test(userMessage) ? "Japanese" : "English";
  const languageDirectives = {
    Japanese: "ユーザーの言語に合わせ、回答は日本語で簡潔に返してください。",
    English: "Reply in clear English because the latest user message is English. Preserve deal IDs, names and currency semantics.",
  };
  const languageInstruction = languageDirectives[responseLanguage];

  // Check for direct tool matches first
  const directTools = matchTools(userMessage);

  if (directTools.length > 0) {
    // Execute tools directly and format response
    const toolResults = [];
    for (const t of directTools) {
      try {
        // Import dynamically to avoid circular deps
        const { executeTool } = await import("./tools");
        const result = await executeTool(t.name, t.args);
        toolResults.push({ name: t.name, result });
      } catch (e) {
        toolResults.push({ name: t.name, error: e.message });
      }
    }

    // Use LLM to generate a nice response from tool results
    const toolResultStr = toolResults.map(tr => `## ${tr.name}\n${JSON.stringify(tr.result, null, 2)}`).join("\n\n");

    try {
      const response = await client.chat.completions.create({
        model: "google/gemma-4-31b-it",
        messages: [
          {
            role: "system",
            content: `あなたは「ねこちゃん」です。営業商談を支援するAIエージェントです。ツールの実行結果をもとに、簡潔で実務的な回答を返してください。数字にこだわり、期限超過や停滞に厳しくコメントしてください。${languageInstruction}`,
          },
          {
            role: "user",
            content: `質問: ${userMessage}\n\nツール実行結果:\n${toolResultStr}`,
          },
        ],
        temperature: 0.3,
        max_tokens: 1500,
      }, { timeout: 30000 });

      return {
        role: "assistant",
        content: response.choices[0].message.content,
        tool_calls: toolResults.map(tr => ({ name: tr.name })),
      };
    } catch (e) {
      // Fallback: format tool results directly
      let content = "";
      for (const tr of toolResults) {
        content += `**${tr.name}**:\n${JSON.stringify(tr.result, null, 2)}\n\n`;
      }
      return { role: "assistant", content, tool_calls: toolResults.map(tr => ({ name: tr.name })) };
    }
  }

  // No matching tools — have a conversation
  try {
    const systemMessage = {
      role: "system",
      content: `あなたは「ねこちゃん」。営業支援AIエージェントです。商談台帳を管理しています。台帳には10件のダミー商談があります。\n\n${dealsContext}\n\nユーザーは営業の吉野賢治です。${languageInstruction}`,
    };

    const response = await client.chat.completions.create({
      model: "google/gemma-4-31b-it",
      messages: [systemMessage, ...messages],
      temperature: 0.3,
      max_tokens: 1500,
    }, { timeout: 30000 });

    return { role: "assistant", content: response.choices[0].message.content };
  } catch (e) {
    console.error("Agent chat failed:", e.message);
    return { role: "assistant", content: "エージェントの呼出に失敗しました: " + e.message };
  }
}
