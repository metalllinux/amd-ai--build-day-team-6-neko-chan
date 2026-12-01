import { NextResponse } from "next/server";

export async function POST(request) {
  const { url } = await request.json();

  if (!url) {
    return NextResponse.json({ error: "URLが必要です" }, { status: 400 });
  }

  // Validate URL
  try {
    new URL(url);
  } catch {
    return NextResponse.json({ error: "正しいURLを入只してください" }, { status: 400 });
  }

  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; NekoAgent/1.0)" },
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      return NextResponse.json({ error: `HTTP ${res.status}: ${res.statusText}` }, { status: 502 });
    }

    const html = await res.text();

    // Simple HTML to text conversion (strip tags)
    let text = html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
      .replace(/<[^>]+>/g, "\n")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (text.length > 10000) {
      text = text.slice(0, 10000) + "\n\n...(truncated)";
    }

    return NextResponse.json({ text });
  } catch (e) {
    console.error("Fetch link failed:", e.message);
    return NextResponse.json({ error: `URLの取得に失敗しました: ${e.message}` }, { status: 502 });
  }
}
