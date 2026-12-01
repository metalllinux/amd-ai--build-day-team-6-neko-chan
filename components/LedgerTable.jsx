"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import { TriangleAlert, Check, Pencil, Eye, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";

const COLUMNS = [
  { key: "deal_id", label: "ID", align: "left", sort: true },
  { key: "customer_name", label: "顧客名", align: "left", sort: true },
  { key: "deal_name", label: "商談名", align: "left", sort: true },
  { key: "amount", label: "金額（万）", align: "right", sort: true },
  { key: "claimed_stage_label", label: "申告", align: "center", sort: true },
  { key: "evidence_stage_label", label: "根拠", align: "center", sort: true },
  { key: "claimed_amount", label: "申告額", align: "right", sort: true },
  { key: "evidence_amount", label: "根拠額", align: "right", sort: true },
  { key: "gap", label: "乖離", align: "right", sort: true },
  { key: "next_customer_commitment", label: "お客様の約束", align: "left", sort: true },
  { key: "next_customer_deadline", label: "期限", align: "left", sort: true },
  { key: null, label: "操作", align: "center", sort: false },
];

const STAGE_COLORS = {
  "課題確認": "bg-gray-700 text-gray-300",
  "検討体制確認": "bg-blue-900/60 text-blue-300",
  "提案・評価": "bg-blue-800/60 text-blue-200",
  "見積・稟議": "bg-indigo-800/60 text-indigo-200",
  "契約手続き": "bg-purple-800/60 text-purple-200",
  "受注": "bg-green-800/60 text-green-300",
  "失注": "bg-red-900/60 text-red-300",
};

function StageBadge({ stage }) {
  if (!stage) return <span className="text-gray-600">-</span>;
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STAGE_COLORS[stage] || "bg-gray-700"}`}>{stage}</span>;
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

  if (loading) return <div className="p-8 text-center text-gray-500">読込中...</div>;

  function getRowClass(deal) {
    if (deal.lost_candidate) return "bg-red-950/30 border-l-2 border-red-600";
    if (deal.needs_review) return "bg-yellow-950/20 border-l-2 border-yellow-600";
    if (deal.stagnant) return "bg-gray-800/40";
    if (deal.gap > 0) return "bg-red-950/20";
    return "";
  }

  return (
    <div className="overflow-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-800 text-gray-300 text-xs uppercase tracking-wider sticky top-0 z-10">
            {COLUMNS.map(col => (
              <th key={col.label} className={`p-3 font-medium text-${col.align} ${col.sort ? 'cursor-pointer select-none hover:bg-gray-700' : ''}`}
                onClick={() => col.sort && handleSort(col.key)}>
                <div className={`flex items-center gap-1 justify-${col.align === 'right' ? 'end' : col.align === 'center' ? 'center' : 'start'}`}>
                  {col.label}
                  {col.sort && (sortKey === col.key
                    ? (sortDir === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />)
                    : <ArrowUpDown className="w-3 h-3 opacity-30" />)}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map(deal => (
            <React.Fragment key={deal.deal_id}>
              <tr className={`border-b border-gray-800/50 hover:bg-gray-800/30 transition ${getRowClass(deal)}`}>
                <td className="p-3 font-mono text-xs text-gray-400">{deal.deal_id}</td>
                <td className="p-3 font-medium text-gray-200">{deal.customer_name}</td>
                <td className="p-3 text-gray-300">{deal.deal_name}</td>
                <td className="p-3 text-right font-mono text-gray-200">¥{deal.amount.toLocaleString()}</td>
                <td className="p-3 text-center"><StageBadge stage={deal.claimed_stage_label} /></td>
                <td className="p-3 text-center"><StageBadge stage={deal.evidence_stage_label} /></td>
                <td className={`p-3 text-right font-mono ${deal.gap > 0 ? "text-yellow-400" : "text-gray-300"}`}>¥{deal.claimed_amount.toLocaleString()}</td>
                <td className="p-3 text-right font-mono text-green-400">¥{deal.evidence_amount.toLocaleString()}</td>
                <td className={`p-3 text-right font-mono font-bold ${deal.gap > 0 ? "text-red-400" : "text-gray-500"}`}>{deal.gap > 0 ? `▲¥${deal.gap.toLocaleString()}` : "-"}</td>
                <td className="p-3 text-gray-400 text-xs max-w-[180px] truncate">{deal.next_customer_commitment || "-"}</td>
                <td className={`p-3 text-xs ${deal.next_customer_deadline && new Date(deal.next_customer_deadline) < new Date() ? "text-red-400 font-bold" : "text-gray-400"}`}>{deal.next_customer_deadline || "-"}</td>
                <td className="p-3 text-center">
                  <div className="flex items-center gap-1 justify-center">
                    {deal.evidence_quote && (
                      <div className="relative group">
                        <Eye className="w-3.5 h-3.5 text-gray-500 hover:text-gray-300 cursor-help" />
                        <div className="absolute right-full top-1/2 -translate-y-1/2 mr-2 w-64 bg-gray-800 border border-gray-600 rounded-lg p-3 text-xs text-gray-200 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 shadow-xl">
                          <p className="text-gray-400 text-[10px] mb-1">根拠の原文 ({deal.evidence_source})</p>
                          <p>「{deal.evidence_quote}」</p>
                        </div>
                      </div>
                    )}
                    {deal.needs_review === true && (
                      <button onClick={() => setReviewing(deal.deal_id)} className="text-yellow-500 hover:text-yellow-400" title="確認待ち — クリックで承認/修正">
                        <TriangleAlert className="w-4 h-4" />
                      </button>
                    )}
                    {deal.stagnant === true && (
                      <div className="relative group">
                        <TriangleAlert className="w-3.5 h-3.5 text-orange-500" />
                        <div className="absolute right-full top-1/2 -translate-y-1/2 mr-2 w-48 bg-gray-800 border border-gray-600 rounded-lg p-3 text-xs text-orange-300 opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 shadow-xl"><p>お客様の約束期限が超過しています</p></div>
                      </div>
                    )}
                  </div>
                </td>
              </tr>
              {reviewing === deal.deal_id && (
                <tr><td colSpan={12} className="bg-yellow-950/30 p-4">
                  <div className="flex items-start gap-4">
                    <div className="flex-1">
                      <p className="text-sm font-medium text-yellow-300 mb-1">確認待ち — {deal.deal_name}</p>
                      <p className="text-xs text-gray-400 mb-2">根拠の原文: 「{deal.evidence_quote}」 ({deal.evidence_source})</p>
                      <p className="text-xs text-gray-500">申告: {deal.claimed_stage_label} → 根拠: {deal.evidence_stage_label || "なし"}</p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleReview(deal.deal_id, "approve")} className="flex items-center gap-1 px-3 py-1.5 bg-green-700 hover:bg-green-600 text-white text-xs rounded font-medium"><Check className="w-3.5 h-3.5" />承認</button>
                      <button onClick={() => handleReview(deal.deal_id, "correct", deal.evidence_stage || 1)} className="flex items-center gap-1 px-3 py-1.5 bg-blue-700 hover:bg-blue-600 text-white text-xs rounded font-medium"><Pencil className="w-3.5 h-3.5" />修正</button>
                      <button onClick={() => setReviewing(null)} className="px-3 py-1.5 text-gray-400 hover:text-gray-200 text-xs">閉じる</button>
                    </div>
                  </div>
                </td></tr>
              )}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
