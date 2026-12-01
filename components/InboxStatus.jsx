"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Clock3, FolderOpen, Loader2, RefreshCw, XCircle } from "lucide-react";

const STATUS = {
  processing: { label: "処理中", icon: Loader2, className: "border-blue-200 bg-blue-50 text-blue-700" },
  review: { label: "確認待ち", icon: AlertTriangle, className: "border-amber-200 bg-amber-50 text-amber-700" },
  completed: { label: "完了", icon: CheckCircle2, className: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  failed: { label: "失敗", icon: XCircle, className: "border-red-200 bg-red-50 text-red-700" },
};

function StatusBadge({ value }) {
  const config = STATUS[value] || { label: value, icon: Clock3, className: "border-slate-200 bg-slate-50 text-slate-600" };
  const Icon = config.icon;
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-1 text-xs font-medium ${config.className}`}>
      <Icon className={`h-3.5 w-3.5 ${value === "processing" ? "animate-spin" : ""}`} />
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
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6 lg:p-8">
      <section className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-5 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold tracking-tight text-[var(--ink)]">
              <FolderOpen className="h-5 w-5 text-blue-600" /> 固定フォルダから自動取り込み
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">ファイルを入れると3秒ごとに検出し、約束・ステージ・根拠を分析してSQLiteへ保存します。</p>
          </div>
          <button onClick={scanNow} disabled={scanning} className="flex items-center gap-2 whitespace-nowrap rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:bg-slate-400">
            {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            {scanning ? "スキャン中..." : "今すぐスキャン"}
          </button>
        </div>
        <div className="mt-4 rounded-md border border-[var(--line)] bg-[var(--surface-subtle)] px-4 py-3">
          <p className="mb-1 text-xs text-[var(--muted)]">このフォルダへファイルを追加</p>
          <code className="break-all text-sm font-medium text-blue-700">{status?.folder || "data/inbox"}</code>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">対応: .txt / .csv / .json / .md / .eml　ファイル名または本文に商談ID（例: D-003）が必要です。同じファイルの重複取り込みは防ぎます。</p>
        <p className="mt-1 text-xs leading-relaxed text-amber-700">音声ファイル自体の文字起こしには未対応です。録音は文字起こししたテキストで追加してください。</p>
      </section>

      {error && <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Object.entries(STATUS).map(([key]) => (
          <div key={key} className="flex items-center justify-between rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4 shadow-sm">
            <StatusBadge value={key} />
            <span className="text-2xl font-semibold tabular-nums text-[var(--ink)]">{counts[key] || 0}</span>
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--surface)] shadow-sm">
        <div className="border-b border-[var(--line)] px-5 py-4">
          <h3 className="text-sm font-semibold text-[var(--ink)]">取り込みファイル</h3>
        </div>
        {!status ? (
          <div className="p-8 text-center text-[var(--muted)]"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></div>
        ) : imports.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--muted)">新しいファイルを待っています</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="bg-[var(--surface-subtle)] text-left text-xs font-medium text-[var(--muted)]">
                <th className="p-3">ファイル</th><th className="p-3">商談</th><th className="p-3">判定ステージ</th><th className="p-3">状態</th><th className="p-3">根拠・エラー</th><th className="p-3">更新日時</th><th className="p-3" />
              </tr></thead>
              <tbody>{imports.map(item => (
                <tr key={item.file_name} className="border-t border-[var(--line)] align-top">
                  <td className="max-w-[240px] p-3 text-[var(--ink)]"><span className="break-all">{item.file_name}</span><span className="mt-1 block text-xs text-[var(--muted)]">{item.file_size.toLocaleString()} B</span></td>
                  <td className="whitespace-nowrap p-3 font-mono text-xs font-medium text-blue-700">{item.deal_id || "-"}</td>
                  <td className="whitespace-nowrap p-3 text-slate-700">{item.stage_label || "判定なし"}{item.suggested_stage && <span className="ml-1 text-xs text-[var(--muted)]">({item.suggested_stage})</span>}</td>
                  <td className="p-3"><StatusBadge value={item.status} /></td>
                  <td className={`max-w-[300px] p-3 text-xs ${item.error ? "text-red-700" : "text-[var(--muted)]"}`}>{item.error || (item.evidence_quote ? `「${item.evidence_quote}」` : "-")}</td>
                  <td className="whitespace-nowrap p-3 text-xs text-[var(--muted)]">{new Date(item.updated_at).toLocaleString("ja-JP")}</td>
                  <td className="p-3">{item.status === "review" && <button onClick={onOpenLedger} className="whitespace-nowrap text-xs font-medium text-amber-700 underline-offset-2 hover:underline">台帳で確認 →</button>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
      <p className="text-xs text-[var(--muted)]">「今すぐスキャン」では、失敗したファイルも再解析されます。</p>
    </div>
  );
}
