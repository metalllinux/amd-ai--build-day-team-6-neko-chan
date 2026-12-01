import React from "react";
import { User, Building, Clock, Check, AlertTriangle } from "lucide-react";
import { useAPI } from "../hooks/useAPI";

function StatusBadge({ status }) {
  switch (status) {
    case "完了":
      return <span className="flex items-center gap-1 text-xs text-green-400"><Check className="w-3 h-3" />完了</span>;
    case "期限超過":
      return <span className="flex items-center gap-1 text-xs text-red-400"><AlertTriangle className="w-3 h-3" />期限超過</span>;
    default:
      return <span className="flex items-center gap-1 text-xs text-gray-400"><Clock className="w-3 h-3" />未完了</span>;
  }
}

export default function CommitmentsView() {
  const { data: commitments, loading } = useAPI("/api/commitments", { pollMs: 5000 });

  if (loading) {
    return <div className="p-8 text-center text-gray-500">読込中...</div>;
  }

  if (!commitments?.length) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <h2 className="text-lg font-semibold text-gray-200 mb-4">約束一覧</h2>
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-8 text-center">
          <p className="text-gray-500">約束はありません</p>
        </div>
      </div>
    );
  }

  const grouped = {};
  for (const c of commitments) {
    if (!grouped[c.deal_id]) grouped[c.deal_id] = [];
    grouped[c.deal_id].push(c);
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-4">
      <h2 className="text-lg font-semibold text-gray-200">約束一覧</h2>

      {Object.entries(grouped).map(([dealId, comms]) => (
        <div key={dealId} className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
          <div className="bg-gray-800/50 px-4 py-2 text-sm font-medium text-gray-300 font-mono">
            {dealId}
          </div>
          <div className="divide-y divide-gray-800/50">
            {comms.map((c) => (
              <div key={c.commitment_id} className="flex items-center gap-4 px-4 py-3 hover:bg-gray-800/30 transition">
                <div className={`p-1.5 rounded-lg ${c.who === "お客様" ? "bg-blue-900/40" : "bg-green-900/40"}`}>
                  {c.who === "お客様" ? (
                    <User className="w-4 h-4 text-blue-400" />
                  ) : (
                    <Building className="w-4 h-4 text-green-400" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-medium ${c.who === "お客様" ? "text-blue-400" : "text-green-400"}`}>
                      {c.who}
                    </span>
                    <span className="text-xs text-gray-500">{c.person}</span>
                  </div>
                  <p className="text-sm text-gray-300 mt-0.5">{c.content}</p>
                  {c.quote && (
                    <p className="text-xs text-gray-500 mt-0.5 italic">「{c.quote}」</p>
                  )}
                </div>
                <div className="text-right">
                  <p className={`text-sm font-mono ${c.deadline && new Date(c.deadline) < new Date() ? "text-red-400" : "text-gray-400"}`}>
                    {c.deadline || "-"}
                  </p>
                  <StatusBadge status={c.status} />
                </div>
                <span className="text-xs text-gray-600">{c.source}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
