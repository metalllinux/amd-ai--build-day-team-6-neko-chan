"use client";

import React, { useState, useEffect } from "react";
import {
  FileSpreadsheet, MessageSquarePlus, Bell, ListChecks,
  RefreshCw, Circle, TrendingUp, TrendingDown, CircleDollarSign,
  AlertTriangle, Pause, Archive, Bot,
} from "lucide-react";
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
  { id: "agent", label: "ねこちゃん", icon: Bot },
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
      <span className="flex items-center gap-1"><CircleDollarSign className="w-3.5 h-3.5 text-yellow-400" /><span className="text-gray-500">申告額</span><span className="font-mono font-semibold text-yellow-400">¥{summary.total_claimed_amount.toLocaleString()}万</span></span>
      <span className="flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5 text-green-400" /><span className="text-gray-500">根拠額</span><span className="font-mono font-semibold text-green-400">¥{summary.total_evidence_amount.toLocaleString()}万</span></span>
      <span className="flex items-center gap-1"><TrendingDown className="w-3.5 h-3.5 text-red-400" /><span className="text-gray-500">乖離</span><span className="font-mono font-semibold text-red-400">¥{summary.total_gap.toLocaleString()}万</span></span>
      <span className="w-px h-4 bg-gray-700" />
      <span className="flex items-center gap-1"><AlertTriangle className="w-3 h-3 text-yellow-400" /><span className="text-gray-500">確認待ち</span><span className={`font-bold ${summary.needs_review_count > 0 ? "text-yellow-400" : "text-gray-600"}`}>{summary.needs_review_count}</span></span>
      <span className="flex items-center gap-1"><Pause className="w-3 h-3 text-orange-400" /><span className="text-gray-500">停滞</span><span className={`font-bold ${summary.stagnant_count > 0 ? "text-orange-400" : "text-gray-600"}`}>{summary.stagnant_count}</span></span>
      <span className="flex items-center gap-1"><Archive className="w-3 h-3 text-red-400" /><span className="text-gray-500">失注候補</span><span className={`font-bold ${summary.lost_candidate_count > 0 ? "text-red-400" : "text-gray-600"}`}>{summary.lost_candidate_count}</span></span>
    </div>
  );
}
