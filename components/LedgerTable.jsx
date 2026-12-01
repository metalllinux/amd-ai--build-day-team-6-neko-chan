"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { TriangleAlert, Check, Pencil, Eye, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";

const COLUMNS = [
  { key: "deal_id", label: "ID", align: "text-left", justify: "justify-start", sort: true },
  { key: "customer_name", label: "顧客名", align: "text-left", justify: "justify-start", sort: true },
  { key: "deal_name", label: "商談名", align: "text-left", justify: "justify-start", sort: true },
  { key: "amount", label: "金額（万）", align: "text-right", justify: "justify-end", sort: true },
  { key: "claimed_stage_label", label: "申告", align: "text-center", justify: "justify-center", sort: true },
  { key: "evidence_stage_label", label: "根拠", align: "text-center", justify: "justify-center", sort: true },
  { key: "claimed_amount", label: "申告額", align: "text-right", justify: "justify-end", sort: true },
  { key: "evidence_amount", label: "根拠額", align: "text-right", justify: "justify-end", sort: true },
  { key: "gap", label: "乖離", align: "text-right", justify: "justify-end", sort: true },
  { key: "next_customer_commitment", label: "お客様の約束", align: "text-left", justify: "justify-start", sort: true },
  { key: "next_customer_deadline", label: "期限", align: "text-left", justify: "justify-start", sort: true },
  { key: null, label: "操作", align: "text-center", justify: "justify-center", sort: false },
];

const STAGE_COLORS = {
  "課題確認": "border-slate-200 bg-slate-100 text-slate-700",
  "検討体制確認": "border-slate-300 bg-slate-100 text-[var(--navy)]",
  "提案・評価": "border-slate-300 bg-[var(--accent-soft)] text-[var(--navy)]",
  "見積・稟議": "border-slate-300 bg-[var(--accent-soft)] text-[var(--navy)]",
  "契約手続き": "border-slate-400 bg-[var(--accent-soft)] text-[var(--navy)]",
  "受注": "border-emerald-200 bg-[var(--success-soft)] text-[var(--success)]",
  "失注": "border-red-200 bg-[var(--danger-soft)] text-[var(--danger)]",
};

function StageBadge({ stage }) {
  if (!stage) return <span className="text-[var(--muted)]">-</span>;
  return <span className={`inline-flex whitespace-nowrap rounded border px-2 py-1 text-xs font-medium ${STAGE_COLORS[stage] || "border-slate-200 bg-slate-100 text-slate-700"}`}>{stage}</span>;
}

export default function LedgerTable() {
  const [deals, setDeals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reviewing, setReviewing] = useState(null);
  const [sortKey, setSortKey] = useState(null);
  const [sortDir, setSortDir] = useState('asc');

  const fetchDeals = useCallback(async () => {
    try {
      const res = await fetch("/api/deals");
      setDeals(await res.json());
    } catch (e) {} finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchDeals(); const t = setInterval(fetchDeals, 5000); return () => clearInterval(t); }, [fetchDeals]);

  function handleSort(key) {
    if (sortKey === key) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  }

  const sorted = useMemo(() => {
    if (!sortKey) return deals;
    return [...deals].sort((a, b) => {
      const av = a[sortKey] ?? '';
      const bv = b[sortKey] ?? '';
      const cmp = typeof av === 'number' ? av - bv : String(av).localeCompare(String(bv), 'ja');
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [deals, sortKey, sortDir]);

  async function handleReview(dealId, action, newStage = null) {
    try {
      await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deal_id: dealId, action, new_stage: newStage }),
      });
      setReviewing(null);
      fetchDeals();
    } catch (e) { console.error(e); }
  }

  if (loading) return <div className="p-8 text-center text-[var(--muted)]">読込中...</div>;

  function getRowClass(deal) {
    if (deal.lost_candidate) return "border-l-2 border-l-[var(--danger)] bg-[var(--danger-soft)]";
    if (deal.needs_review) return "border-l-2 border-l-[var(--warning)] bg-[var(--warning-soft)]";
    if (deal.stagnant) return "border-l-2 border-l-slate-400 bg-slate-50";
    if (deal.gap > 0) return "bg-[var(--danger-soft)]";
    return "bg-[var(--surface)]";
  }

  return (
    <div className="mx-auto max-w-[1600px] p-4 sm:p-6 lg:p-8">
      <div className="mb-5">
        <h2 className="text-xl font-semibold tracking-tight text-[var(--ink)]">商談台帳</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">自己申告とお客様の発言に基づく進捗を比較します。</p>
      </div>
      <div className="overflow-x-auto rounded-md border border-[var(--line)] bg-[var(--surface)]">
        <table aria-label="商談一覧" className="w-full min-w-[1320px] border-collapse text-sm">
          <thead>
            <tr className="sticky top-0 z-10 bg-[var(--surface-subtle)] text-xs tracking-wide text-[var(--muted)]">
              {COLUMNS.map(col => (
                <th key={col.label} aria-sort={col.sort && sortKey === col.key ? (sortDir === "asc" ? "ascending" : "descending") : undefined}
                  className={`whitespace-nowrap border-b border-[var(--line)] px-4 py-3 font-semibold ${col.align}`}>
                  {col.sort ? (
                    <button type="button" onClick={() => handleSort(col.key)} className={`flex w-full items-center gap-1 rounded-sm ${col.justify}`}>
                      {col.label}
                      {sortKey === col.key
                        ? (sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)
                        : <ArrowUpDown className="h-3 w-3 opacity-40" />}
                    </button>
                  ) : col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map(deal => (
              <React.Fragment key={deal.deal_id}>
                <tr className={`border-b border-[var(--line)] transition-colors ${getRowClass(deal)}`}>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[var(--muted)]">{deal.deal_id}</td>
                  <td className="px-4 py-3 font-medium text-[var(--ink)]">{deal.customer_name}</td>
                  <td className="min-w-[180px] px-4 py-3 text-[var(--ink)]">{deal.deal_name}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-[var(--ink)]">¥{deal.amount.toLocaleString()}</td>
                  <td className="px-4 py-3 text-center"><StageBadge stage={deal.claimed_stage_label} /></td>
                  <td className="px-4 py-3 text-center"><StageBadge stage={deal.evidence_stage_label} /></td>
                  <td className={`whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums ${deal.gap > 0 ? "text-[var(--danger)]" : "text-[var(--ink)]"}`}>¥{deal.claimed_amount.toLocaleString()}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-[var(--success)]">¥{deal.evidence_amount.toLocaleString()}</td>
                  <td className={`whitespace-nowrap px-4 py-3 text-right font-mono font-semibold tabular-nums ${deal.gap > 0 ? "text-[var(--danger)]" : "text-[var(--muted)]"}`}>{deal.gap > 0 ? `▲¥${deal.gap.toLocaleString()}` : "-"}</td>
                  <td title={deal.next_customer_commitment || undefined} className="max-w-[220px] truncate px-4 py-3 text-xs text-[var(--muted)]">{deal.next_customer_commitment || "-"}</td>
                  <td className={`whitespace-nowrap px-4 py-3 text-xs ${deal.next_customer_deadline && new Date(deal.next_customer_deadline) < new Date() ? "font-semibold text-[var(--danger)]" : "text-[var(--muted)]"}`}>{deal.next_customer_deadline || "-"}</td>
                  <td className="px-4 py-3 text-center">
                    <div className="flex items-center justify-center gap-1">
                      {deal.evidence_quote && (
                        <div className="group relative">
                          <button type="button" className="rounded-sm p-1 text-[var(--muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--navy)]" title="根拠の原文を表示" aria-label={`${deal.deal_name}の根拠の原文`}>
                            <Eye className="h-4 w-4" />
                          </button>
                          <div role="tooltip" className="invisible absolute right-0 top-full z-50 mt-2 w-64 max-w-[calc(100vw-2rem)] whitespace-normal rounded-md border border-[var(--line-strong)] bg-[var(--surface)] p-3 text-left text-xs leading-relaxed text-[var(--ink)] opacity-0 shadow-sm transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--muted)]">根拠の原文 ({deal.evidence_source})</p>
                            <p>「{deal.evidence_quote}」</p>
                          </div>
                        </div>
                      )}
                      {deal.needs_review === true && (
                        <button onClick={() => setReviewing(deal.deal_id)} className="rounded-sm p-1 text-[var(--warning)] hover:bg-[var(--warning-soft)]" title="確認待ち — クリックで承認/修正">
                          <TriangleAlert className="h-4 w-4" />
                        </button>
                      )}
                      {deal.stagnant === true && (
                        <div className="group relative">
                          <button type="button" className="rounded-sm p-1 text-[var(--danger)] hover:bg-[var(--danger-soft)]" title="停滞の警告を表示" aria-label={`${deal.deal_name}の停滞警告`}>
                            <TriangleAlert className="h-4 w-4" />
                          </button>
                          <div role="tooltip" className="invisible absolute right-0 top-full z-50 mt-2 w-48 max-w-[calc(100vw-2rem)] whitespace-normal rounded-md border border-red-200 bg-[var(--danger-soft)] p-3 text-left text-xs leading-relaxed text-[var(--danger)] opacity-0 shadow-sm transition-opacity group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"><p>お客様の約束期限が超過しています</p></div>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
                {reviewing === deal.deal_id && (
                  <tr><td colSpan={12} className="border-b border-amber-200 bg-[var(--warning-soft)] p-4">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
                      <div className="min-w-0 flex-1">
                        <p className="mb-1 text-sm font-semibold text-[var(--warning)]">確認待ち — {deal.deal_name}</p>
                        <p className="mb-2 whitespace-normal text-xs leading-relaxed text-[var(--muted)]">根拠の原文: 「{deal.evidence_quote}」 ({deal.evidence_source})</p>
                        <p className="text-xs text-[var(--muted)]">申告: {deal.claimed_stage_label} → 根拠: {deal.evidence_stage_label || "なし"}</p>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2">
                        <button onClick={() => handleReview(deal.deal_id, "approve")} className="flex items-center gap-1 rounded-md bg-[var(--success)] px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800"><Check className="h-3.5 w-3.5" />承認</button>
                        <button onClick={() => handleReview(deal.deal_id, "correct", deal.evidence_stage || 1)} className="flex items-center gap-1 rounded-md bg-[var(--navy)] px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"><Pencil className="h-3.5 w-3.5" />修正</button>
                        <button onClick={() => setReviewing(null)} className="rounded-md border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--muted)] hover:text-[var(--ink)]">閉じる</button>
                      </div>
                    </div>
                  </td></tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
