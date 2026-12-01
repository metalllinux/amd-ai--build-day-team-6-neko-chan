"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { Send, Loader2, Minus, Maximize2, X, Sparkles, Bot, Trash2 } from "lucide-react";

const STARTERS = [
  "パイプラインの状況を教えて",
  "停滞している商談は？",
  "D-005のステータスを確認して",
  "お客様の約束の期限を超過している商談は？",
  "D-004の最新状況をまとめて",
  "音声レポートを録音したので抽出して",
];

export default function ChatPanel({ expanded, onToggle }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (expanded && inputRef.current) setTimeout(() => inputRef.current?.focus(), 100);
  }, [expanded]);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg = { role: "user", content: text };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    try {
      const history = messages.map(m => ({ role: m.role, content: m.content }));
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      });
      const data = await res.json();
      setMessages(prev => [...prev, { role: "assistant", content: data.content, tool_calls: data.tool_calls }]);
    } catch (e) {
      setMessages(prev => [...prev, { role: "assistant", content: "エラーが発生しました: " + e.message }]);
    } finally {
      setLoading(false);
    }
  }, [input, loading, messages]);

  if (!expanded) return null;

  return (
    <div className="w-80 border-l border-gray-800 bg-gray-900 flex flex-col shrink-0">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-800">
        <Bot className="w-4 h-4 text-blue-400" />
        <span className="text-sm font-semibold text-gray-200">ねこちゃん</span>
        <span className="text-[10px] bg-blue-900/50 text-blue-300 px-1.5 py-0.5 rounded">Agent</span>
        <div className="ml-auto flex items-center gap-1">
          <button onClick={() => setMessages([])} className="p-1 rounded hover:bg-gray-800 text-gray-500 hover:text-gray-300" title="履歴クリア"><Trash2 className="w-3.5 h-3.5" /></button>
          <button onClick={onToggle} className="p-1 rounded hover:bg-gray-800 text-gray-500 hover:text-gray-300" title="閉じる"><X className="w-3.5 h-3.5" /></button>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 && (
          <div className="space-y-2">
            <p className="text-xs text-gray-500 mb-3">何か聞いてみてください 👇</p>
            {STARTERS.map((s, i) => (
              <button key={i} onClick={() => { setInput(s); setTimeout(() => inputRef.current?.focus(), 50); }}
                className="w-full text-left text-xs bg-gray-800/50 hover:bg-gray-800 border border-gray-700/50 rounded-lg px-3 py-2 text-gray-400 hover:text-gray-200 transition group">
                <span className="flex items-center gap-2"><Sparkles className="w-3 h-3 text-gray-600 group-hover:text-blue-400 shrink-0" />{s}</span>
              </button>
            ))}
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[90%] rounded-xl px-3 py-2 text-xs leading-relaxed
              ${msg.role === "user" ? "bg-blue-600 text-white" : "bg-gray-800 text-gray-200 border border-gray-700/50"}`}>
              {msg.tool_calls?.length > 0 && (
                <div className="text-[10px] text-gray-400 mb-1 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />{msg.tool_calls.length}ツールを実行しました
                </div>
              )}
              <div className="whitespace-pre-wrap">{msg.content}</div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-gray-800 border border-gray-700/50 rounded-xl px-4 py-3">
              <Loader2 className="w-4 h-4 text-gray-400 animate-spin" />
            </div>
          </div>
        )}
      </div>

      <div className="p-3 border-t border-gray-800">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), sendMessage())}
            placeholder="質問、またはテキストを貼り付け..."
            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-xs text-gray-200 placeholder-gray-600 focus:outline-none focus:border-blue-500"
            disabled={loading}
          />
          <button onClick={sendMessage} disabled={loading || !input.trim()}
            className="p-2 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded-lg transition">
            <Send className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
