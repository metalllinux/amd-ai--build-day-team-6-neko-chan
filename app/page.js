"use client";

import React, { useEffect, useState } from "react";
import { FileSpreadsheet, MessageSquarePlus, Bell, ListChecks, RefreshCw, Cat, FolderOpen, CircleDollarSign } from "lucide-react";
import LedgerTable from "@/components/LedgerTable";
import ActivityInput from "@/components/ActivityInput";
import InboxStatus from "@/components/InboxStatus";
import NotificationsPanel from "@/components/NotificationsPanel";
import CommitmentsView from "@/components/CommitmentsView";
import ChatPanel from "@/components/ChatPanel";
import GlobalSearch from "@/components/GlobalSearch";
import NekoMascot from "@/components/NekoMascot";

const TABS = [
  { id: "ledger", label: "台帳", en: "Ledger", icon: FileSpreadsheet },
  { id: "activity", label: "活動追加", en: "Add activity", icon: MessageSquarePlus },
  { id: "inbox", label: "自動取り込み", en: "Inbox", icon: FolderOpen },
  { id: "commitments", label: "約束", en: "Promises", icon: ListChecks },
  { id: "notifications", label: "通知", en: "Notifications", icon: Bell },
  { id: "agent", label: "ねこちゃん", en: "Nekochan", icon: Cat },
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

  const fetchSummary = async () => {
    try {
      const res = await fetch("/api/summary");
      setSummary(await res.json());
    } catch {}
  };
  useEffect(() => { fetchSummary(); const t = setInterval(fetchSummary, 10000); return () => clearInterval(t); }, []);

  function switchLocale() {
    const next = locale === "ja" ? "en" : "ja";
    setLocale(next);
    localStorage.setItem("neko-language", next);
    document.documentElement.lang = next;
  }

  function navigate(tab) {
    if (tab === "agent") setChatExpanded(v => !v);
    else { setActiveTab(tab); setChatExpanded(false); }
  }

  return (
    <div className="flex h-screen flex-col bg-[var(--canvas)] text-[var(--ink)]">
      <header className="flex min-h-16 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-[var(--line)] bg-[var(--surface)] px-4 py-2 lg:flex-nowrap lg:gap-5 lg:px-6 lg:py-0">
        <button className="flex shrink-0 items-center gap-2.5 text-left" onClick={() => navigate("ledger")} aria-label="商談台帳ホーム">
          <NekoMascot size={30} className="text-[var(--navy)]" />
          <div>
            <span className="block text-base font-semibold leading-5 tracking-tight">商談台帳</span>
            <span className="hidden text-[10px] font-medium uppercase tracking-wider text-[var(--muted)] sm:block">Nekochan Sales Agent</span>
          </div>
        </button>
        <div className="order-3 w-full min-w-0 flex-1 pb-1 lg:order-none lg:mx-auto lg:max-w-lg lg:pb-0">
          <GlobalSearch locale={locale} onOpenLedger={() => navigate("ledger")} />
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1.5 lg:ml-0">
          <button onClick={switchLocale} className="flex h-10 items-center rounded-lg px-2.5 text-xs font-semibold text-[var(--muted)] transition hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]" aria-label="Switch display language">
            {locale === "ja" ? "EN" : "JA"}
          </button>
          <button onClick={fetchSummary} className="flex h-10 w-10 items-center justify-center rounded-lg text-[var(--muted)] transition hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]" title="更新" aria-label="サマリーを更新">
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </header>

      <nav aria-label="ワークフロー" className="h-12 shrink-0 overflow-x-auto border-b border-[var(--line)] bg-[var(--surface)] px-2 lg:px-4">
        <div className="mx-auto flex h-full min-w-max max-w-[1440px] items-stretch gap-1">
          {TABS.map(({ id, label, en, icon: Icon }) => (
            <button key={id} onClick={() => navigate(id)}
              className={`relative flex items-center gap-2 border-b-[3px] px-3.5 text-sm font-semibold transition ${(activeTab === id && id !== "agent") || (id === "agent" && chatExpanded) ? "border-[var(--navy)] text-[var(--navy)]" : "border-transparent text-[var(--muted)] hover:bg-[var(--surface-subtle)] hover:text-[var(--ink)]"}`}>
              <Icon className="h-4 w-4" aria-hidden="true" />
              {locale === "en" ? en : label}
              {id === "notifications" && (summary?.notifications?.length || 0) > 0 && (
                <span className="min-w-[20px] rounded-md bg-[var(--danger)] px-1.5 text-center text-xs leading-5 text-white">{summary.notifications.length}</span>
              )}
            </button>
          ))}
        </div>
      </nav>

      <main className="min-h-0 flex-1 overflow-auto">
        {activeTab === "ledger" && (
          <section className="border-b border-[var(--line)] bg-[var(--surface)] px-4 pb-4 pt-5 lg:px-8">
            <div className="mx-auto max-w-[1600px]">
              <div className="flex items-end justify-between gap-4">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight text-[var(--ink)]">{locale === "en" ? "Sales ledger" : "商談台帳"}</h1>
                  <p className="mt-1 text-sm text-[var(--muted)]">{locale === "en" ? "Compare self-declared progress against customer evidence." : "自己申告とお客様の発言に基づく進捗を比較します。"}</p>
                </div>
                <span className="hidden items-center gap-1.5 rounded-md border border-[var(--line)] px-2.5 py-1.5 text-xs font-medium text-[var(--muted)] lg:flex">
                  <CircleDollarSign className="h-3.5 w-3.5" />{summary?.total_deals || 0}件
                </span>
              </div>
              <PipelineStrip summary={summary} />
            </div>
          </section>
        )}
        {activeTab === "ledger" && <LedgerTable />}
        {activeTab === "activity" && <ActivityInput onActivityAdded={fetchSummary} />}
        {activeTab === "inbox" && <InboxStatus onOpenLedger={() => navigate("ledger")} />}
        {activeTab === "commitments" && <CommitmentsView />}
        {activeTab === "notifications" && <NotificationsPanel summary={summary} />}
      </main>

      <footer className="flex h-7 shrink-0 items-center justify-between border-t border-[var(--line)] bg-[var(--surface)] px-4 text-[11px] text-[var(--muted)] lg:px-6">
        <span>商談台帳 v1.0</span><span>Demo data · AI& inference</span>
      </footer>

      <button onClick={() => setChatExpanded(!chatExpanded)}
        className={`fixed bottom-5 right-5 z-40 flex h-13 w-13 items-center justify-center rounded-full border shadow-sm transition ${chatExpanded ? "border-[var(--navy)] bg-[var(--navy)]" : "border-[var(--line-strong)] bg-[var(--surface)] hover:border-[var(--navy)]"}`}
        title="ねこちゃんと話す" aria-label={chatExpanded ? "ねこちゃんを閉じる" : "ねこちゃんと話す"} aria-expanded={chatExpanded}>
        <NekoMascot size={34} className={chatExpanded ? "text-white" : "text-[var(--navy)]"} />
      </button>

      <ChatPanel expanded={chatExpanded} onToggle={() => setChatExpanded(!chatExpanded)} summary={summary} locale={locale} onNavigate={navigate} />
    </div>
  );
}

function PipelineStrip({ summary }) {
  if (!summary) return null;
  const tip = "invisible absolute top-full z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] rounded-md border border-[var(--line-strong)] bg-[var(--surface)] p-3 text-xs leading-relaxed text-[var(--muted)] opacity-0 shadow-md transition-opacity group-hover:visible group-hover:opacity-100";
  const metric = "group relative flex min-w-0 flex-1 items-baseline gap-2 border-r border-[var(--line)] px-4 py-2 first:pl-0 last:border-r-0";
  const label = "text-xs text-[var(--muted)]";
  const value = "font-mono text-sm font-semibold tabular-nums text-[var(--ink)]";
  return (
    <div className="mt-4 flex flex-wrap items-stretch border-y border-[var(--line)] py-1" aria-label="パイプライン指標">
      {[
        ["申告額", `¥${summary.total_claimed_amount.toLocaleString()}万`, "営業の自己申告ステージの確度×金額の合計。"],
        ["根拠額", `¥${summary.total_evidence_amount.toLocaleString()}万`, "AIが抽出した、お客様の言動に基づくステージの確度×金額の合計。"],
        ["乖離", `¥${summary.total_gap.toLocaleString()}万`, "申告額と根拠額の差。大きいほど自己申告が根拠より先行しています。"],
      ].map(([name, amount, help]) => (
        <div key={name} className={metric}>
          <span className={label}>{name}</span><span className={`${value} ${name === "乖離" && summary.total_gap > 0 ? "text-[var(--danger)]" : ""}`}>{amount}</span>
          <button tabIndex={-1} className="cursor-help text-[var(--muted)]" aria-label={`${name}の説明`}>ⓘ</button>
          <div role="tooltip" className={`${tip} left-0`}>{help}</div>
        </div>
      ))}
      <div className={metric}><span className={label}>確認待ち</span><span className={`${value} ${summary.needs_review_count ? "text-amber-700" : ""}`}>{summary.needs_review_count}</span></div>
      <div className={metric}><span className={label}>停滞</span><span className={`${value} ${summary.stagnant_count ? "text-[var(--danger)]" : ""}`}>{summary.stagnant_count}</span></div>
      <div className={metric}><span className={label}>失注候補</span><span className={`${value} ${summary.lost_candidate_count ? "text-[var(--danger)]" : ""}`}>{summary.lost_candidate_count}</span></div>
    </div>
  );
}
