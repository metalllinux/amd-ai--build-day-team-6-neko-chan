"use client";

import React, { useState, useEffect, useCallback } from "react";
import { User, Building, Clock, Check, AlertTriangle } from "lucide-react";

function StatusBadge({ status }) {
  if (status === "完了") return <span className="flex items-center gap-1 text-xs font-medium text-[var(--success)]"><Check className="h-3 w-3" aria-hidden="true" />完了</span>;
  if (status === "期限超過") return <span className="flex items-center gap-1 text-xs font-medium text-[var(--danger)]"><AlertTriangle className="h-3 w-3" aria-hidden="true" />期限超過</span>;
  return <span className="flex items-center gap-1 text-xs text-[var(--muted)]"><Clock className="h-3 w-3" aria-hidden="true" />未完了</span>;
}

export default function CommitmentsView() {
  const [commitments, setCommitments] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    try { const res = await fetch("/api/commitments"); setCommitments(await res.json()); } catch (e) {} finally { setLoading(false); }
  }, []);

  useEffect(() => { fetch(); const t = setInterval(fetch, 5000); return () => clearInterval(t); }, [fetch]);

  if (loading) return <div className="p-8 text-center text-[var(--muted)]">読込中...</div>;

  const grouped = {};
  for (const c of commitments) {
    if (!grouped[c.deal_id]) grouped[c.deal_id] = [];
    grouped[c.deal_id].push(c);
  }

  return (
    <div className="mx-auto max-w-4xl p-4 sm:p-6 lg:p-8">
      <div className="mb-5">
        <h2 className="text-xl font-semibold tracking-tight text-[var(--ink)]">約束一覧</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">お客様と自社の約束、期限の状態を商談ごとに確認します。</p>
      </div>
      <div className="space-y-4">
        {Object.entries(grouped).map(([dealId, comms]) => (
          <div key={dealId} className="overflow-hidden rounded-md border border-[var(--line)] bg-[var(--surface)]">
            <div className="flex items-center gap-2 border-b border-[var(--line)] bg-[var(--surface-subtle)] px-4 py-2.5">
              <span className="font-mono text-xs font-semibold text-[var(--ink)]">{dealId}</span>
              <span className="text-xs text-[var(--muted)]">{comms.length}件</span>
            </div>
            <div className="divide-y divide-[var(--line)]">
              {comms.map(c => (
                <div key={c.commitment_id} className="flex flex-wrap items-start gap-3 px-4 py-3 transition-colors hover:bg-[var(--surface-subtle)] sm:flex-nowrap sm:items-center sm:gap-4">
                  <div className={`rounded p-1.5 ${c.who === "お客様" ? "bg-[var(--accent-soft)]" : "bg-[var(--success-soft)]"}`}>
                    {c.who === "お客様" ? <User className="h-4 w-4 text-[var(--navy)]" aria-hidden="true" /> : <Building className="h-4 w-4 text-[var(--success)]" aria-hidden="true" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-xs font-medium ${c.who === "お客様" ? "text-[var(--navy)]" : "text-[var(--success)]"}`}>{c.who}</span>
                      <span className="text-xs text-[var(--muted)]">{c.person}</span>
                    </div>
                    <p className="mt-0.5 text-sm leading-relaxed text-[var(--ink)]">{c.content}</p>
                    {c.quote && <p className="mt-0.5 text-xs italic leading-relaxed text-[var(--muted)]">「{c.quote}」</p>}
                  </div>
                  <div className="shrink-0 text-right sm:ml-2">
                    <p className={`font-mono text-sm tabular-nums ${c.deadline && new Date(c.deadline) < new Date() ? "font-semibold text-[var(--danger)]" : "text-[var(--ink)]"}`}>{c.deadline || "-"}</p>
                    <StatusBadge status={c.status} />
                  </div>
                  <span className="w-full shrink-0 truncate text-xs text-[var(--muted)] sm:w-24 sm:text-right">{c.source}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
