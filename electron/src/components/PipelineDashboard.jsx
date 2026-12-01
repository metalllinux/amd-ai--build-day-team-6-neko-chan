import React from "react";
import { TrendingUp, TrendingDown, CircleDollarSign, AlertTriangle, Pause, Archive } from "lucide-react";

export default function PipelineDashboard({ summary }) {
  if (!summary) return null;

  const items = [
    { label: "申告額合計", value: `¥${summary.total_claimed_amount.toLocaleString()}万`, color: "text-yellow-400", icon: CircleDollarSign },
    { label: "根拠のある額", value: `¥${summary.total_evidence_amount.toLocaleString()}万`, color: "text-green-400", icon: TrendingUp },
    { label: "乖離", value: `¥${summary.total_gap.toLocaleString()}万`, color: summary.total_gap > 0 ? "text-red-400" : "text-gray-400", icon: TrendingDown },
  ];

  const flags = [
    { label: "確認待ち", count: summary.needs_review_count, color: "text-yellow-400", icon: AlertTriangle },
    { label: "停滞", count: summary.stagnant_count, color: "text-orange-400", icon: Pause },
    { label: "失注候補", count: summary.lost_candidate_count, color: "text-red-400", icon: Archive },
  ];

  return (
    <div className="flex items-center gap-4 text-xs">
      {items.map(({ label, value, color, icon: Icon }) => (
        <div key={label} className="flex items-center gap-1.5">
          <Icon className={`w-3.5 h-3.5 ${color}`} />
          <span className="text-gray-500">{label}</span>
          <span className={`font-mono font-semibold ${color}`}>{value}</span>
        </div>
      ))}
      <div className="w-px h-4 bg-gray-700" />
      {flags.map(({ label, count, color, icon: Icon }) => (
        <div key={label} className="flex items-center gap-1">
          <Icon className={`w-3 h-3 ${color}`} />
          <span className="text-gray-500">{label}</span>
          <span className={`font-bold ${count > 0 ? color : "text-gray-600"}`}>{count}</span>
        </div>
      ))}
    </div>
  );
}
