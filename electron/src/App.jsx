import React, { useState } from "react";
import {
  LayoutDashboard,
  FileSpreadsheet,
  MessageSquarePlus,
  Bell,
  ListChecks,
  RefreshCw,
  Circle,
} from "lucide-react";
import LedgerTable from "./components/LedgerTable";
import ActivityInput from "./components/ActivityInput";
import NotificationsPanel from "./components/NotificationsPanel";
import CommitmentsView from "./components/CommitmentsView";
import PipelineDashboard from "./components/PipelineDashboard";
import { useAPI } from "./hooks/useAPI";

const TABS = [
  { id: "ledger", label: "台帳", icon: FileSpreadsheet },
  { id: "activity", label: "活動追加", icon: MessageSquarePlus },
  { id: "commitments", label: "約束", icon: ListChecks },
  { id: "notifications", label: "通知", icon: Bell },
];

export default function App() {
  const [activeTab, setActiveTab] = useState("ledger");
  const { data: summary, refetch: refetchSummary } = useAPI("/api/summary", { pollMs: 10000 });

  const notificationCount = summary?.notifications?.length || 0;

  return (
    <div className="h-screen flex flex-col bg-gray-950">
      {/* Title bar */}
      <header className="drag-region h-12 flex items-center justify-between px-4 border-b border-gray-800 bg-gray-900 shrink-0">
        <div className="flex items-center gap-2">
          <Circle className="w-3 h-3 fill-green-500 text-green-500" />
          <h1 className="text-sm font-semibold text-gray-200">商談台帳</h1>
          <span className="text-xs text-gray-500 ml-2">Personal Sales Agent</span>
        </div>
        <div className="flex items-center gap-3 no-drag">
          <PipelineDashboard summary={summary} />
          <button
            onClick={() => {
              refetchSummary();
              window.location.reload();
            }}
            className="p-1.5 rounded hover:bg-gray-800 text-gray-400 hover:text-gray-200 transition"
            title="更新"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Tab bar */}
      <nav className="flex border-b border-gray-800 bg-gray-900 shrink-0 no-drag">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`
              flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition relative
              ${activeTab === id
                ? "text-blue-400 border-b-2 border-blue-500 -mb-px bg-gray-800/50"
                : "text-gray-400 hover:text-gray-200 hover:bg-gray-800/30"
              }
            `}
          >
            <Icon className="w-4 h-4" />
            {label}
            {id === "notifications" && notificationCount > 0 && (
              <span className="bg-red-600 text-white text-xs rounded-full px-1.5 py-0.5 min-w-[18px] text-center">
                {notificationCount}
              </span>
            )}
          </button>
        ))}
      </nav>

      {/* Content area */}
      <main className="flex-1 overflow-auto">
        {activeTab === "ledger" && <LedgerTable />}
        {activeTab === "activity" && <ActivityInput onActivityAdded={refetchSummary} />}
        {activeTab === "commitments" && <CommitmentsView />}
        {activeTab === "notifications" && <NotificationsPanel summary={summary} />}
      </main>

      {/* Status bar */}
      <footer className="h-7 flex items-center px-3 border-t border-gray-800 bg-gray-900 text-xs text-gray-500 shrink-0">
        <span>商談台帳 v1.0</span>
        <span className="ml-auto">
          {summary && `申告額: ¥${summary.total_claimed_amount.toLocaleString()}万 | 根拠額: ¥${summary.total_evidence_amount.toLocaleString()}万 | 乖離: ¥${summary.total_gap.toLocaleString()}万`}
        </span>
      </footer>
    </div>
  );
}
