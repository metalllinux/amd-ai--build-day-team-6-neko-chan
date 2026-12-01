import React, { useState } from "react";
import { TriangleAlert, Check, Pencil, Eye } from "lucide-react";
import { useAPI, apiPost } from "../hooks/useAPI";

const STAGE_COLORS = {
  1: "bg-gray-700 text-gray-300",
  2: "bg-blue-900/60 text-blue-300",
  3: "bg-blue-800/60 text-blue-200",
  4: "bg-indigo-800/60 text-indigo-200",
  5: "bg-purple-800/60 text-purple-200",
  6: "bg-green-800/60 text-green-300",
  7: "bg-red-900/60 text-red-300",
};

function StageBadge({ stage }) {
  if (!stage) return <span className="text-gray-600">-</span>;
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STAGE_COLORS[stage] || "bg-gray-700"}`}>
      {stage}
    </span>
  );
}

export default function LedgerTable() {
  const { data: deals, loading, refetch } = useAPI("/api/deals", { pollMs: 5000 });
  const [reviewing, setReviewing] = useState(null);

  if (loading) {
    return <div className="p-8 text-center text-gray-500">読込中...</div>;
  }

  if (!deals?.length) {
    return <div className="p-8 text-center text-gray-500">デタがありません</div>;
  }

  function getRowClass(deal) {
    if (deal.lost_candidate) return "bg-red-950/30 border-l-2 border-red-600";
    if (deal.needs_review) return "bg-yellow-950/20 border-l-2 border-yellow-600";
    if (deal.stagnant) return "bg-gray-800/40";
    if (deal.gap > 0) return "bg-red-950/20";
    return "";
  }

  async function handleReview(dealId, action, newStage = null) {
    try {
      await apiPost("/api/review", {
        deal_id: dealId,
        action,
        new_stage: newStage,
      });
      setReviewing(null);
      refetch();
    } catch (e) {
      console.error("Review failed:", e);
    }
  }

  return (
    <div className="overflow-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-800 text-gray-300 text-xs uppercase tracking-wider sticky top-0 z-10">
            <th className="text-left p-3 font-medium">商談ID</th>
            <th className="text-left p-3 font-medium">顧客名</th>
            <th className="text-left p-3 font-medium">商談名</th>
            <th className="text-right p-3 font-medium">金額(万円)</th>
            <th className="text-center p-3 font-medium">申告</th>
            <th className="text-center p-3 font-medium">根拠</th>
            <th className="text-right p-3 font-medium">申告額</th>
            <th className="text-right p-3 font-medium">根拠額</th>
            <th className="text-right p-3 font-medium">乖離</th>
            <th className="text-left p-3 font-medium">お客様の次の約束</th>
            <th className="text-left p-3 font-medium">期限</th>
            <th className="text-center p-3 font-medium w-20">操作</th>
          </tr>
        </thead>
        <tbody>
          {deals.map((deal) => (
            <React.Fragment key={deal.deal_id}>
              <tr className={`border-b border-gray-800/50 hover:bg-gray-800/30 transition ${getRowClass(deal)}`}>
                <td className="p-3 font-mono text-xs text-gray-400">{deal.deal_id}</td>
                <td className="p-3 font-medium text-gray-200">{deal.customer_name}</td>
                <td className="p-3 text-gray-300">{deal.deal_name}</td>
                <td className="p-3 text-right font-mono text-gray-200">¥{deal.amount.toLocaleString()}</td>
                <td className="p-3 text-center">
                  <StageBadge stage={deal.claimed_stage} />
                </td>
                <td className="p-3 text-center">
                  <StageBadge stage={deal.evidence_stage} />
                </td>
                <td className={`p-3 text-right font-mono ${deal.gap > 0 ? "text-yellow-400" : "text-gray-300"}`}>
                  ¥{deal.claimed_amount.toLocaleString()}
                </td>
                <td className="p-3 text-right font-mono text-green-400">
                  ¥{deal.evidence_amount.toLocaleString()}
                </td>
                <td className={`p-3 text-right font-mono font-bold ${deal.gap > 0 ? "text-red-400" : "text-gray-500"}`}>
                  {deal.gap > 0 ? `▲¥${deal.gap.toLocaleString()}` : "-"}
                </td>
                <td className="p-3 text-gray-400 text-xs max-w-[200px] truncate">
                  {deal.next_customer_commitment || "-"}
                </td>
                <td className={`p-3 text-xs ${deal.next_customer_deadline && new Date(deal.next_customer_deadline) < new Date() ? "text-red-400 font-bold" : "text-gray-400"}`}>
                  {deal.next_customer_deadline || "-"}
                </td>
                <td className="p-3 text-center">
                  <div className="flex items-center gap-1 justify-center">
                    {deal.evidence_quote && (
                      <span title={deal.evidence_quote} className="text-gray-500 hover:text-gray-300 cursor-help">
                        <Eye className="w-3.5 h-3.5" />
                      </span>
                    )}
                    {deal.needs_review && (
                      <button
                        onClick={() => setReviewing(deal.deal_id)}
                        className="text-yellow-500 hover:text-yellow-400"
                        title="確認待ち — クリックで承認/修正"
                      >
                        <TriangleAlert className="w-4 h-4" />
                      </button>
                    )}
                    {deal.stagnant && (
                      <span className="text-orange-500" title="停滞">
                        <TriangleAlert className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                </td>
              </tr>

              {/* Review popover */}
              {reviewing === deal.deal_id && (
                <tr>
                  <td colSpan={12} className="bg-yellow-950/30 p-4">
                    <div className="flex items-start gap-4">
                      <div className="flex-1">
                        <p className="text-sm font-medium text-yellow-300 mb-1">確認待ち — {deal.deal_name}</p>
                        <p className="text-xs text-gray-400 mb-2">
                          根拠の原文: "{deal.evidence_quote}" ({deal.evidence_source})
                        </p>
                        <p className="text-xs text-gray-500">
                          申告: {deal.claimed_stage} → 根拠: {deal.evidence_stage || "なし"}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleReview(deal.deal_id, "approve")}
                          className="flex items-center gap-1 px-3 py-1.5 bg-green-700 hover:bg-green-600 text-white text-xs rounded font-medium transition"
                        >
                          <Check className="w-3.5 h-3.5" />
                          承認（根拠に合せる）
                        </button>
                        <button
                          onClick={() => handleReview(deal.deal_id, "correct", deal.claimed_stage_num || 1)}
                          className="flex items-center gap-1 px-3 py-1.5 bg-blue-700 hover:bg-blue-600 text-white text-xs rounded font-medium transition"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          修正を入力
                        </button>
                        <button
                          onClick={() => setReviewing(null)}
                          className="px-3 py-1.5 text-gray-400 hover:text-gray-200 text-xs transition"
                        >
                          閉じる
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
