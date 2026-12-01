"use client";

import React, { useState, useRef, useEffect } from "react";
import { Send, Loader2, X, Sparkles, Trash2, Cat, Mic, MicOff } from "lucide-react";

const STARTERS = [
  "停滞している商談は？",
  "D-005を承認して",
  "D-004に音声レポートを追加して:\nデータストリーム社のCIOが「来週金曜に社内で試す」と約束。見積依頼あり。",
  "パイプラインの状況を教えて",
  "期限超過の商談は？",
];

export default function ChatPanel({ expanded, onToggle }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const recRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (expanded && inputRef.current) setTimeout(() => inputRef.current?.focus(), 100);
  }, [expanded]);

  function toggleVoice() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) return;
    if (listening) { recRef.current?.stop(); setListening(false); return; }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new Recognition();
    rec.lang = 'ja-JP';
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      const t = Array.from(e.results).map(r => r[0].transcript).join('');
      setInput(t);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
    recRef.current = rec;
    setListening(true);
  }

  async function sendMessage() {
    const text = input.trim();
    if (!text || loading) return;

    setMessages(prev => [...prev, { role: "user", content: text }]);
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
      setMessages(prev => [...prev, { role: "assistant", content: "エラー: " + e.message }]);
    } finally {
      setLoading(false);
    }
  }

  if (!expanded) return null;

  return (
    <div className="fixed inset-y-0 right-0 w-96 bg-gray-900 border-l border-gray-700 z-50 flex flex-col shadow-2xl">
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-700">
        <div className="flex items-center gap-2">
          <Cat className="w-5 h-5 text-blue-400" />
          <span className="text-sm font-semibold text-gray-200">ねこちゃん</span>
          <span className="text-[10px] bg-blue-900/50 text-blue-300 px-1.5 py-0.5 rounded">Agent</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={() => setMessages([])} className="p-1 rounded hover:bg-gray-800 text-gray-500 hover:text-gray-300" title="履歴クリア"><Trash2 className="w-3.5 h-3.5" /></button>
          <button onClick={onToggle} className="p-1 rounded hover:bg-gray-800 text-gray-500 hover:text-gray-300"><X className="w-3.5 h-3.5" /></button>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.length === 0 && (
          <div className="space-y-3">
            <p className="text-sm text-gray-400 mb-4">何か聞いてみてください 👇</p>
            {STARTERS.map((s, i) => (
              <button key={i} onClick={() => { setInput(s); setTimeout(() => inputRef.current?.focus(), 50); }}
                className="w-full text-left text-xs bg-gray-800/50 hover:bg-gray-800 border border-gray-700/50 rounded-lg px-4 py-3 text-gray-400 hover:text-gray-200 transition group">
                <span className="flex items-center gap-2"><Sparkles className="w-3.5 h-3.5 text-gray-600 group-hover:text-blue-400 shrink-0" />{s}</span>
              </button>
            ))}
          </div>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${msg.role === "user" ? "bg-blue-600 text-white" : "bg-gray-800 text-gray-200 border border-gray-700/50"}`}>
              {msg.tool_calls?.length > 0 && (
                <div className="text-[11px] text-gray-400 mb-1.5 flex items-center gap-1">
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
            className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-200 placeholder-gray-600 focus:outline-none focus:border-blue-500"
            disabled={loading}
          />
          <button type="button" onClick={toggleVoice} title={listening ? "停止" : "音声入力"}
            className={`p-2 rounded-lg transition ${listening ? "bg-red-600 text-white animate-pulse" : "bg-gray-700 hover:bg-gray-600 text-gray-300"}`}>
            {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <button onClick={sendMessage} disabled={loading || !input.trim()} className="p-2 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded-lg transition">
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
