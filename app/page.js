"use client";

import React, { useState, useEffect } from "react";
import { FileSpreadsheet, MessageSquarePlus, Bell, ListChecks,
  RefreshCw, Circle, TrendingUp, TrendingDown, HelpCircle,
  AlertTriangle, Pause, Archive, Cat } from "lucide-react";
import LedgerTable from "@/components/LedgerTable";
import ActivityInput from "@/components/ActivityInput";
import NotificationsPanel from "@/components/NotificationsPanel";
import CommitmentsView from "@/components/CommitmentsView";
import ChatPanel from "@/components/ChatPanel";

const TABS = [
  { id: "ledger", label: "台帳", icon: FileSpreadsheet },
  { id: "activity", label: "活動追加", icon: MessageSquarePlus },
  { id: "commitments", label: "約束", icon: ListChecks },
  { id: "notifications", label: "通知", icon: Bell },
  { id: "agent", label: "ねこちゃん", icon: Cat },
];

export default function Home() {
  const [activeTab, setActiveTab] = useState("ledger");
  const [summary, setSummary] = useState(null);
  const [chatExpanded, setChatExpanded] = useState(false);

  const fetchSummary = async () => {
    try {
      const res = await fetch("/api/summary");
      setSummary(await res.json());
    } catch (e) {}
  };

  useEffect(() => { fetchSummary(); const t = setInterval(fetchSummary, 10000); return () => clearInterval(t); }, []);

  const notifCount = summary?.notifications?.length || 0;

  return (
    <div className="h-screen flex flex-col bg-gray-950">
      {/* Floating cat avatar — click to toggle chat */
      }
      <button
        onClick={() => setChatExpanded(!chatExpanded)}
        className={`fixed bottom-6 right-6 z-40 w-14 h-14 rounded-full flex items-center justify-center shadow-xl transition-all duration-300 ${chatExpanded ? "bg-blue-600 rotate-0 scale-100" : "bg-gray-800 hover:bg-gray-700 hover:scale-110 shadow-lg shadow-blue-900/40"}`}
        title="ねこちゃんと話す"
      >
        <Cat className="w-8 h-8 text-gray-300" />
      </button>

      {/* Header */}
      <header className="h-12 flex items-center justify-between px-4 border-b border-gray-800 bg-gray-900 shrink-0">
        <div className="flex items-center gap-2">
          <Circle className="w-3 h-3 fill-green-500 text-green-500" />
          <h1 className="text-sm font-semibold text-gray-200">商談台帳</h1>
          <span className="text-xs text-gray-500 hidden sm:inline">Personal Sales Agent</span>
        </div>
        <div className="flex items-center gap-3">
          <PipelineStrip summary={summary} />
          <button onClick={() => { fetchSummary(); }} className="p-1.5 rounded hover:bg-gray-800 text-gray-400 hover:text-gray-200 transition" title="更新">
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Tabs */}
      <nav className="flex border-b border-gray-800 bg-gray-900 shrink-0">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => {
            if (id === "agent") { setChatExpanded(!chatExpanded); }
            else { setActiveTab(id); setChatExpanded(false); }
          }}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition relative
              ${activeTab === id && id !== "agent" ? "text-blue-400 border-b-2 border-blue-500 -mb-px bg-gray-800/50" : id === "agent" && chatExpanded ? "text-blue-400 border-b-2 border-blue-500 -mb-px bg-gray-800/50" : "text-gray-400 hover:text-gray-200 hover:bg-gray-800/30"}`}>
            <Icon className="w-4 h-4" /> {label}
            {id === "notifications" && notifCount > 0 && (
              <span className="bg-red-600 text-white text-xs rounded-full px-1.5 py-0.5 min-w-[18px] text-center">{notifCount}</span>
            )}
          </button>
        ))}
      </nav>

      {/* Content */}
      <main className="flex-1 overflow-auto">
        {activeTab === "ledger" && <LedgerTable />}
        {activeTab === "activity" && <ActivityInput onActivityAdded={fetchSummary} />}
        {activeTab === "commitments" && <CommitmentsView />}
        {activeTab === "notifications" && <NotificationsPanel summary={summary} />}
      </main>

      {/* Status bar */}
      <footer className="h-7 flex items-center px-3 border-t border-gray-800 bg-gray-900 text-xs text-gray-500 shrink-0">
        <span>商談台帳 v1.0</span>
        <span className="ml-auto">
          {summary ? `申告額: ¥${summary.total_claimed_amount.toLocaleString()}万 | 根拠額: ¥${summary.total_evidence_amount.toLocaleString()}万 | 乖離: ¥${summary.total_gap.toLocaleString()}万` : ""}
        </span>
      </footer>

      <ChatPanel expanded={chatExpanded} onToggle={() => setChatExpanded(!chatExpanded)} />
    </div>
  );
}

function PipelineStrip({ summary }) {
  if (!summary) return null;
  return (
    <div className="flex items-center gap-3 text-xs">
      <div className="relative group">
        <span className="flex items-center gap-1 cursor-help"><CircleDollarSign className="w-3.5 h-3.5 text-yellow-400" /><span className="text-gray-500">申告額</span><span className="font-mono font-semibold text-yellow-400">¥{summary.total_claimed_amount.toLocaleString()}万</span></span>
        <div className="absolute top-full left-0 mt-1 w-64 bg-gray-800 border border-gray-600 rounded-lg p-3 text-[10px] text-gray-300 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 shadow-xl">
          <p className="font-semibold text-gray-200 mb-1">申告額 (Self-declared Amount)</p>
          営業が自己申告したステージの確度×金額の合計。根拠のない進捗も含まれている可能性があります。
        </div>
      </div>
      <div className="relative group">
        <span className="flex items-center gap-1 cursor-help"><TrendingUp className="w-3.5 h-3.5 text-green-400" /><span className="text-gray-500">根拠額</span><span className="font-mono font-semibold text-green-400">¥{summary.total_evidence_amount.toLocaleString()}万</span></span>
        <div className="absolute top-full left-0 mt-1 w-64 bg-gray-800 border border-gray-600 rounded-lg p-3 text-[10px] text-gray-300 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 shadow-xl">
          <p className="font-semibold text-gray-200 mb-1">根拠のある額 (Evidence-backed Amount)</p>
          お客様の言動からAIが抽出したステージの確度×金額の合計。根拠の原文は台帳の👁アイコンで確認できます。
        </div>
      </div>
      <div className="relative group">
        <span className="flex items-center gap-1 cursor-help"><TrendingDown className="w-3.5 h-3.5 text-red-400" /><span className="text-gray-500">乖離</span><span className="font-mono font-semibold text-red-400">¥{summary.total_gap.toLocaleString()}万</span></span>
        <div className="absolute top-full left-0 mt-1 w-64 bg-gray-800 border border-gray-600 rounded-lg p-3 text-[10px] text-gray-300 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 shadow-xl">
          <p className="font-semibold text-gray-200 mb-1">乖離 (Gap)</p>
          申告額と根拠額の差。大きいほど自己申告が根拠より先行しています。赤い行が乖離がある商談です。
        </div>
      </div>
      <span className="w-px h-4 bg-gray-700" />
      <span className="flex items-center gap-1"><AlertTriangle className="w-3 h-3 text-yellow-400" /><span className="text-gray-500">確認待ち</span><span className={`font-bold ${summary.needs_review_count > 0 ? "text-yellow-400" : "text-gray-600"}`}>{summary.needs_review_count}</span></span>
      <span className="flex items-center gap-1"><Pause className="w-3 h-3 text-orange-400" /><span className="text-gray-500">停滞</span><span className={`font-bold ${summary.stagnant_count > 0 ? "text-orange-400" : "text-gray-600"}`}>{summary.stagnant_count}</span></span>
      <span className="flex items-center gap-1"><Archive className="w-3 h-3 text-red-400" /><span className="text-gray-500">失注候補</span><span className={`font-bold ${summary.lost_candidate_count > 0 ? "text-red-400" : "text-gray-600"}`}>{summary.lost_candidate_count}</span></span>
    </div>
  );
}
