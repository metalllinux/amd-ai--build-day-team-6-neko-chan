"use client";

import React, { useState, useEffect } from "react";
import { FileSpreadsheet, MessageSquarePlus, Bell, ListChecks,
  RefreshCw, Circle, TrendingUp, TrendingDown, HelpCircle,
  AlertTriangle, Pause, Archive, Cat, CircleDollarSign, FolderOpen } from "lucide-react";
import LedgerTable from "@/components/LedgerTable";
import ActivityInput from "@/components/ActivityInput";
import InboxStatus from "@/components/InboxStatus";
import NotificationsPanel from "@/components/NotificationsPanel";
import CommitmentsView from "@/components/CommitmentsView";
import ChatPanel from "@/components/ChatPanel";
import GlobalSearch from "@/components/GlobalSearch";
import NekoMascot from "@/components/NekoMascot";

const TABS = [
  { id: "ledger", label: "台帳", icon: FileSpreadsheet },
  { id: "activity", label: "活動追加", icon: MessageSquarePlus },
  { id: "inbox", label: "自動取り込み", icon: FolderOpen },
  { id: "commitments", label: "約束", icon: ListChecks },
  { id: "notifications", label: "通知", icon: Bell },
  { id: "agent", label: "ねこちゃん", icon: Cat },
];

export default function Home() {
  const [activeTab, setActiveTab] = useState("ledger");
  const [summary, setSummary] = useState(null);
  const [chatExpanded, setChatExpanded] = useState(false);
  const [locale, setLocale] = useState("ja");

  useEffect(() => {
    const saved = localStorage.getItem("neko-language");
    if (saved === "en" || saved === "ja") setLocale(saved);
  }, []);

  function switchLocale() {
    const next = locale === "ja" ? "en" : "ja";
    setLocale(next);
    localStorage.setItem("neko-language", next);
    document.documentElement.lang = next;
  }

  const fetchSummary = async () => {
    try {
      const res = await fetch("/api/summary");
      setSummary(await res.json());
    } catch (e) {}
  };

  useEffect(() => { fetchSummary(); const t = setInterval(fetchSummary, 10000); return () => clearInterval(t); }, []);

  const notifCount = summary?.notifications?.length || 0;

  function navigateFromHelper(tab) {
    if (!TABS.some(t => t.id === tab) || tab === "agent") return;
    setActiveTab(tab);
    setChatExpanded(false);
  }

  return (
    <div className="h-screen flex flex-col bg-[var(--canvas)] text-[var(--ink)]">
      {/* Floating cat avatar — click to toggle chat */
      }
      <button
        onClick={() => setChatExpanded(!chatExpanded)}
        className={`fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full border transition-colors ${chatExpanded ? "border-[var(--navy)] bg-[var(--navy)]" : "border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--navy)] hover:bg-[var(--accent-soft)]"}`}
        title="ねこちゃんと話す"
        aria-label={chatExpanded ? "ねこちゃんを閉じる" : "ねこちゃんと話す"}
        aria-expanded={chatExpanded}
      >
        <NekoMascot size={34} className={chatExpanded ? "text-white" : "text-[var(--navy)]"} />
      </button>

      {/* Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--surface)] px-4 py-3 sm:px-6 xl:flex-nowrap">
        <div className="flex shrink-0 items-center gap-2.5">
          <Circle className="h-2.5 w-2.5 fill-[var(--success)] text-[var(--success)]" />
          <h1 className="text-base font-semibold tracking-tight text-[var(--ink)]">商談台帳</h1>
          <span className="hidden border-l border-[var(--line)] pl-2.5 text-xs text-[var(--muted)] sm:inline">Personal Sales Agent</span>
        </div>
        <div className="flex w-full min-w-0 items-start gap-2 xl:w-auto xl:items-center">
          <PipelineStrip summary={summary} />
          <button onClick={() => { fetchSummary(); }} className="shrink-0 rounded-md border border-[var(--line)] bg-[var(--surface)] p-2 text-[var(--muted)] transition hover:border-[var(--line-strong)] hover:bg-[var(--accent-soft)] hover:text-[var(--ink)]" title="更新" aria-label="サマリーを更新">
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Tabs */}
      <nav aria-label="ワークフロー" className="shrink-0 overflow-x-auto border-b border-[var(--line)] bg-[var(--surface)] px-2 sm:px-4">
        <div className="mx-auto flex min-w-max max-w-[1600px]">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => {
              if (id === "agent") { setChatExpanded(!chatExpanded); }
              else { setActiveTab(id); setChatExpanded(false); }
            }}
              className={`relative -mb-px flex min-h-11 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition
                ${activeTab === id && id !== "agent" ? "border-[var(--navy)] bg-[var(--accent-soft)] text-[var(--navy)]" : id === "agent" && chatExpanded ? "border-[var(--navy)] bg-[var(--accent-soft)] text-[var(--navy)]" : "border-transparent text-[var(--muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]"}`}>
              <Icon className="h-4 w-4" aria-hidden="true" /> {locale === "en" ? ({ ledger: "Ledger", activity: "Add activity", inbox: "Inbox", commitments: "Promises", notifications: "Notifications", agent: "Nekochan" })[id] : label}
              {id === "notifications" && notifCount > 0 && (
                <span className="min-w-[20px] rounded bg-[var(--danger)] px-1.5 py-0.5 text-center text-xs font-semibold text-white">{notifCount}</span>
              )}
            </button>
          ))}
        </div>
      </nav>

      {/* Search, navigation and language */}
      <div className="flex shrink-0 items-center gap-2 border-b border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 sm:px-4">
        <GlobalSearch locale={locale} onOpenLedger={() => setActiveTab("ledger")} />
        <button onClick={switchLocale} className="shrink-0 rounded-md border border-[var(--line)] px-2.5 py-1.5 text-xs font-medium text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--ink)]" aria-label="Switch display language">
          {locale === "ja" ? "EN / 日本語" : "日本語/ EN"}
        </button>
      </div>

      {/* Content */}
      <main className="min-h-0 flex-1 overflow-auto">
        {activeTab === "ledger" && <LedgerTable />}
        {activeTab === "activity" && <ActivityInput onActivityAdded={fetchSummary} />}
        {activeTab === "inbox" && <InboxStatus onOpenLedger={() => setActiveTab("ledger")} />}
        {activeTab === "commitments" && <CommitmentsView />}
        {activeTab === "notifications" && <NotificationsPanel summary={summary} />}
      </main>

      {/* Status bar */}
      <footer className="flex shrink-0 flex-col gap-1 border-t border-[var(--line)] bg-[var(--surface)] px-4 py-2 text-xs text-[var(--muted)] sm:flex-row sm:items-center sm:px-6">
        <span className="font-medium">商談台帳 v1.0</span>
        <span className="font-mono tabular-nums sm:ml-auto sm:text-right">
          {summary ? `申告額: ¥${summary.total_claimed_amount.toLocaleString()}万 | 根拠額: ¥${summary.total_evidence_amount.toLocaleString()}万 | 乖離: ¥${summary.total_gap.toLocaleString()}万` : ""}
        </span>
      </footer>

      <ChatPanel
        expanded={chatExpanded}
        onToggle={() => setChatExpanded(!chatExpanded)}
        summary={summary}
        locale={locale}
        onNavigate={navigateFromHelper}
      />
    </div>
  );
}

function PipelineStrip({ summary }) {
  if (!summary) return null;
  const tooltipClass = "invisible absolute top-full z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-md border border-[var(--line-strong)] bg-[var(--surface)] p-3 text-xs leading-relaxed text-[var(--muted)] opacity-0 shadow-sm transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100";
  const metricClass = "relative group min-w-0 bg-[var(--surface)] px-3 py-2.5 text-xs";
  const triggerClass = "flex cursor-help items-center gap-1.5 whitespace-nowrap rounded-sm";
  return (
    <div aria-label="商談サマリー" className="grid min-w-0 flex-1 grid-cols-2 gap-px overflow-visible rounded-md border border-[var(--line)] bg-[var(--line)] sm:grid-cols-3 xl:flex-none xl:grid-cols-6">
      <div className={metricClass}>
        <span tabIndex={0} className={triggerClass}><CircleDollarSign className="h-3.5 w-3.5 text-[var(--navy)]" /><span className="text-[var(--muted)]">申告額</span><span className="ml-auto font-mono font-semibold tabular-nums text-[var(--ink)]">¥{summary.total_claimed_amount.toLocaleString()}万</span></span>
        <div role="tooltip" className={`${tooltipClass} left-0`}>
          <p className="mb-1 font-semibold text-[var(--ink)]">申告額 (Self-declared Amount)</p>
          営業が自己申告したステージの確度×金額の合計。根拠のない進捗も含まれている可能性があります。
        </div>
      </div>
      <div className={metricClass}>
        <span tabIndex={0} className={triggerClass}><TrendingUp className="h-3.5 w-3.5 text-[var(--success)]" /><span className="text-[var(--muted)]">根拠額</span><span className="ml-auto font-mono font-semibold tabular-nums text-[var(--success)]">¥{summary.total_evidence_amount.toLocaleString()}万</span></span>
        <div role="tooltip" className={`${tooltipClass} right-0`}>
          <p className="mb-1 font-semibold text-[var(--ink)]">根拠のある額 (Evidence-backed Amount)</p>
          お客様の言動からAIが抽出したステージの確度×金額の合計。根拠の原文は台帳の👁アイコンで確認できます。
        </div>
      </div>
      <div className={metricClass}>
        <span tabIndex={0} className={triggerClass}><TrendingDown className={`h-3.5 w-3.5 ${summary.total_gap > 0 ? "text-[var(--danger)]" : "text-[var(--muted)]"}`} /><span className="text-[var(--muted)]">乖離</span><span className={`ml-auto font-mono font-semibold tabular-nums ${summary.total_gap > 0 ? "text-[var(--danger)]" : "text-[var(--muted)]"}`}>¥{summary.total_gap.toLocaleString()}万</span></span>
        <div role="tooltip" className={`${tooltipClass} right-0 xl:left-0 xl:right-auto`}>
          <p className="mb-1 font-semibold text-[var(--ink)]">乖離 (Gap)</p>
          申告額と根拠額の差。大きいほど自己申告が根拠より先行しています。赤い行が乖離がある商談です。
        </div>
      </div>
      <div className={metricClass}>
        <span className="flex h-full items-center gap-1.5 whitespace-nowrap"><AlertTriangle className={`h-3.5 w-3.5 ${summary.needs_review_count > 0 ? "text-[var(--warning)]" : "text-[var(--muted)]"}`} /><span className="text-[var(--muted)]">確認待ち</span><span className={`ml-auto font-mono font-semibold ${summary.needs_review_count > 0 ? "text-[var(--warning)]" : "text-[var(--muted)]"}`}>{summary.needs_review_count}</span></span>
      </div>
      <div className={metricClass}>
        <span className="flex h-full items-center gap-1.5 whitespace-nowrap"><Pause className={`h-3.5 w-3.5 ${summary.stagnant_count > 0 ? "text-[var(--danger)]" : "text-[var(--muted)]"}`} /><span className="text-[var(--muted)]">停滞</span><span className={`ml-auto font-mono font-semibold ${summary.stagnant_count > 0 ? "text-[var(--danger)]" : "text-[var(--muted)]"}`}>{summary.stagnant_count}</span></span>
      </div>
      <div className={metricClass}>
        <span className="flex h-full items-center gap-1.5 whitespace-nowrap"><Archive className={`h-3.5 w-3.5 ${summary.lost_candidate_count > 0 ? "text-[var(--danger)]" : "text-[var(--muted)]"}`} /><span className="text-[var(--muted)]">失注候補</span><span className={`ml-auto font-mono font-semibold ${summary.lost_candidate_count > 0 ? "text-[var(--danger)]" : "text-[var(--muted)]"}`}>{summary.lost_candidate_count}</span></span>
      </div>
    </div>
  );
}
