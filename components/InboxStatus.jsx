"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock3, FolderOpen, Loader2, RefreshCw, XCircle } from "lucide-react";

const STATUS = {
  processing: { label: "処理中", icon: Loader2, className: "bg-blue-900/60 text-blue-300" },
  review: { label: "確認待ち", icon: AlertTriangle, className: "bg-yellow-900/60 text-yellow-300" },
  completed: { label: "完了", icon: CheckCircle2, className: "bg-green-900/60 text-green-300" },
  failed: { label: "失敗", icon: XCircle, className: "bg-red-900/60 text-red-300" },
};

function StatusBadge({ value }) {
  const config = STATUS[value] || { label: value, icon: Clock3, className: "bg-gray-800 text-gray-300" };
  const Icon = config.icon;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs whitespace-nowrap ${config.className}`}>
      <Icon className={`w-3.5 h-3.5 ${value === "processing" ? "animate-spin" : ""}`} />
      {config.label}
    </span>
  );
}

export default function InboxStatus({ onOpenLedger }) {
  const [status, setStatus] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState(null);

  const fetchStatus = useCallback(async () => {
    try {
      const response = await fetch("/api/inbox", { cache: "no-store" });
      if (!response.ok) throw new Error("取り込み状況を取得できませんでした");
      setStatus(await response.json());
      setError(null);
    } catch (cause) {
      setError(cause.message);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
    const timer = setInterval(fetchStatus, 2000);
    return () => clearInterval(timer);
  }, [fetchStatus]);

  async function scanNow() {
    setScanning(true);
    setError(null);
    try {
      const response = await fetch("/api/inbox", { method: "POST" });
      if (!response.ok) throw new Error("スキャンに失敗しました");
      await fetchStatus();
    } catch (cause) {
      setError(cause.message);
    } finally {
      setScanning(false);
    }
  }

  const imports = status?.imports || [];
  const counts = imports.reduce((result, item) => {
    result[item.status] = (result[item.status] || 0) + 1;
    return result;
  }, {});

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-5">
      <section className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-100 flex items-center gap-2">
              <FolderOpen className="w-5 h-5 text-blue-400" /> 固定フォルダから自動取り込み
            </h2>
            <p className="text-sm text-gray-400 mt-2">ファイルを入れると3秒ごとに検出し、約束・ステージ・根拠を分析してSQLiteへ保存します。</p>
          </div>
          <button onClick={scanNow} disabled={scanning} className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 text-white text-sm rounded-lg whitespace-nowrap">
            {scanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            {scanning ? "スキャン中..." : "今すぐスキャン"}
          </button>
        </div>
        <div className="mt-4 bg-gray-950 border border-gray-800 rounded-lg px-4 py-3">
          <p className="text-xs text-gray-500 mb-1">このフォルダへファイルを追加</p>
          <code className="text-sm text-blue-300 break-all">{status?.folder || "data/inbox"}</code>
        </div>
        <p className="text-xs text-gray-500 mt-3">対応: .txt / .csv / .json / .md / .eml　ファイル名または本文に商談ID（例: D-003）が必要です。同じファイルの重複取り込みは防ぎます。</p>
        <p className="text-xs text-yellow-500/80 mt-1">音声ファイル自体の文字起こしには未対応です。録音は文字起こししたテキストで追加してください。</p>
      </section>

      {error && <div className="bg-red-950/40 border border-red-900 rounded-lg p-3 text-sm text-red-300">{error}</div>}

      <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {Object.entries(STATUS).map(([key, config]) => (
          <div key={key} className="bg-gray-900 border border-gray-800 rounded-lg p-4 flex items-center justify-between">
            <StatusBadge value={key} />
            <span className="text-xl font-semibold text-gray-200">{counts[key] || 0}</span>
          </div>
        ))}
      </section>

      <section className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-800">
          <h3 className="text-sm font-semibold text-gray-200">取り込みファイル</h3>
        </div>
        {!status ? (
          <div className="p-8 text-center text-gray-500"><Loader2 className="w-5 h-5 animate-spin mx-auto" /></div>
        ) : imports.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">新しいファイルを待っています</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="bg-gray-800/70 text-xs text-gray-400 text-left">
                <th className="p-3 font-medium">ファイル</th><th className="p-3 font-medium">商談</th><th className="p-3 font-medium">判定ステージ</th><th className="p-3 font-medium">状態</th><th className="p-3 font-medium">根拠・エラー</th><th className="p-3 font-medium">更新日時</th><th className="p-3" />
              </tr></thead>
              <tbody>{imports.map(item => (
                <tr key={item.file_name} className="border-t border-gray-800/60 align-top">
                  <td className="p-3 text-gray-200 max-w-[240px]"><span className="break-all">{item.file_name}</span><span className="block text-xs text-gray-600 mt-1">{item.file_size.toLocaleString()} B</span></td>
                  <td className="p-3 font-mono text-xs text-blue-300 whitespace-nowrap">{item.deal_id || "-"}</td>
                  <td className="p-3 text-gray-300 whitespace-nowrap">{item.stage_label || "判定なし"}{item.suggested_stage && <span className="text-xs text-gray-600 ml-1">({item.suggested_stage})</span>}</td>
                  <td className="p-3"><StatusBadge value={item.status} /></td>
                  <td className={`p-3 text-xs max-w-[300px] ${item.error ? "text-red-300" : "text-gray-400"}`}>{item.error || (item.evidence_quote ? `「${item.evidence_quote}」` : "-")}</td>
                  <td className="p-3 text-xs text-gray-500 whitespace-nowrap">{new Date(item.updated_at).toLocaleString("ja-JP")}</td>
                  <td className="p-3">{item.status === "review" && <button onClick={onOpenLedger} className="text-xs text-yellow-400 hover:text-yellow-300 whitespace-nowrap">台帳で確認 →</button>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
      <p className="text-xs text-gray-600">「今すぐスキャン」では、失敗したファイルも再解析されます。</p>
    </div>
  );
}
