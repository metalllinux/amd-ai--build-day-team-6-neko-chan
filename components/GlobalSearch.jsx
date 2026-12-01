"use client";

import React, { useEffect, useRef, useState } from "react";
import { Search, FileSpreadsheet, ArrowRight, X } from "lucide-react";

export default function GlobalSearch({ locale = "ja", onOpenLedger }) {
  const [query, setQuery] = useState("");
  const [deals, setDeals] = useState([]);
  const [focused, setFocused] = useState(false);
  const inputRef = useRef(null);
  const text = locale === "en" ? { placeholder: "Search deals, customers…", all: "Open ledger", none: "No deals match" } : { placeholder: "商談・顧客を検索…", all: "台帳を開く", none: "一致する商談はありません" };
  const q = query.trim().toLowerCase();
  const results = q ? deals.filter(d => [d.deal_id, d.deal_name, d.customer_name].some(v => v?.toLowerCase().includes(q))).slice(0, 5) : [];

  useEffect(() => {
    fetch("/api/deals").then(r => r.json()).then(setDeals).catch(() => {});
  }, []);

  useEffect(() => {
    function onKey(e) {
      if ((e.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) || ((e.metaKey || e.ctrlKey) && e.key === "k")) {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === "Escape") {
        setQuery("");
        inputRef.current?.blur();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function select() {
    onOpenLedger();
    setFocused(false);
    setQuery("");
  }

  return (
    <div className="mr-2 w-full max-w-sm min-w-[150px] flex-1 md:flex-initial">
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-[var(--muted)]" />
        <input
          ref={inputRef}
          value={query}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 150)}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => { if (e.key === "Enter" && (q ? results.length : true)) select(); }}
          className="w-full rounded-md border border-[var(--line)] bg-[var(--surface-subtle)] py-1.5 pl-8 pr-16 text-xs text-[var(--ink)] placeholder-[var(--muted)] focus:border-[var(--focus)] focus:outline-none"
          placeholder={text.placeholder}
          aria-label={text.placeholder}
        />
        <span className="pointer-events-none absolute right-2 top-1.5 rounded border border-[var(--line)] px-1 py-px text-[9px] text-[var(--muted)]">⌘K / /</span>
        {focused && q && (
          <div className="absolute left-0 right-0 top-full z-[70] mt-1 overflow-hidden rounded-lg border border-[var(--line-strong)] bg-[var(--surface)] shadow-xl">
            {results.map(d => (
              <button key={d.deal_id} onMouseDown={e => e.preventDefault()} onClick={select} className="flex w-full items-center gap-2 border-b border-[var(--line)] px-3 py-2 text-left hover:bg-[var(--accent-soft)]">
                <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-[var(--ink)]">{d.deal_name} <span className="font-mono text-[10px] text-[var(--muted)]">{d.deal_id}</span></p>
                  <p className="truncate text-[11px] text-[var(--muted)]">{d.customer_name} · ¥{d.amount.toLocaleString()}万</p>
                </div>
                <ArrowRight className="h-3.5 w-3.5 text-[var(--muted)]" />
              </button>
            ))}
            {!results.length && <p className="px-3 py-4 text-center text-xs text-[var(--muted)]">{text.none}</p>}
            <button onMouseDown={e => e.preventDefault()} onClick={select} className="w-full bg-[var(--surface-subtle)] px-3 py-2 text-center text-xs text-[var(--navy)] hover:text-[var(--ink)]">{text.all}</button>
          </div>
        )}
      </div>
    </div>
  );
}
