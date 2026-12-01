"use client";

import React, { useState, useRef } from "react";
import { Send, Loader2, Mic, FileText, Mail, Upload, X, Video, Phone, MessageSquare, Link2, Plus } from "lucide-react";

const ACTIVITY_TYPES = [
  { id: "オンライン商談", icon: Video, label: "オンライン商談" },
  { id: "音声レポート", icon: Mic, label: "音声レポート" },
  { id: "email", icon: Mail, label: "メール" },
  { id: "電話", icon: Phone, label: "電話" },
  { id: "ビジネスチャット", icon: MessageSquare, label: "ビジネスチャット" },
];

const SAMPLES = {
  "オンライン商談": "オンライン商談：D-005 製造実行システム更新。山田製薬の部長が「月末の集計に3日かかっていてミスも多い。今月の稟議に上げるので見積が欲しい」と述べた。",
  "音声レポート": "音声レポート：D-004 BIダッシュボード構築。データストリームのCIOが「来週金曜までに社内で試します。今月の稟議に上げるので見積書を送ってください」と明言。",
  "email": "メール：D-003 ロジネクスト社より「注文書を送ります。法務で契約書を確認中です」との連絡あり。",
  "電話": "電話：D-009 フューチャーエッジ社より「前向きに検討します」とのこと。",
  "ビジネスチャット": "Slack：D-008 セキュアネット社の担当より「課題は理解した。来月の委員会で協議する」とのこと。",
};

const LABEL_CLASS = "mb-1.5 block text-xs font-medium text-[var(--muted)]";
const FIELD_CLASS = "w-full rounded-md border border-[var(--line-strong)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-[var(--focus)] focus:outline-none disabled:bg-[var(--surface-subtle)] disabled:text-[var(--muted)]";
const CHIP_BASE = "flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition";
const CHIP_ACTIVE = "border-[var(--navy)] bg-[var(--navy)] text-white";
const CHIP_IDLE = "border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--line-strong)] hover:bg-[var(--accent-soft)] hover:text-[var(--ink)]";

function ConfidenceBadge({ confidence }) {
  const pct = Math.round(confidence * 100);
  const cls = confidence >= 0.7
    ? "border-emerald-200 bg-[var(--success-soft)] text-[var(--success)]"
    : confidence >= 0.4
      ? "border-amber-200 bg-[var(--warning-soft)] text-[var(--warning)]"
      : "border-red-200 bg-[var(--danger-soft)] text-[var(--danger)]";
  return <span className={`ml-2 rounded border px-2 py-0.5 text-xs font-medium tabular-nums ${cls}`}>自信: {pct}%</span>;
}

export default function ActivityInput({ onActivityAdded }) {
  const [mode, setMode] = useState("upload"); // upload | text | url
  const [dealId, setDealId] = useState("D-001");
  const [activityType, setActivityType] = useState("音声レポート");
  const [content, setContent] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [files, setFiles] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const fileInputRef = useRef(null);

  function handleFiles(newFiles) {
    const accepted = Array.from(newFiles).filter(f =>
      [".txt", ".csv", ".json", ".md"].includes(f.name.slice(f.name.lastIndexOf(".")).toLowerCase())
    );
    for (const file of accepted) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setFiles(prev => [...prev, { name: file.name, content: e.target.result, size: file.size }]);
      };
      reader.readAsText(file);
    }
  }

  function removeFile(idx) {
    setFiles(prev => prev.filter((_, i) => i !== idx));
  }

  async function handleFetchUrl() {
    if (!sourceUrl.trim()) return;
    setFetching(true); setFetchError(null);
    try {
      const res = await fetch("/api/fetch-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: sourceUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Fetch failed");
      setContent(data.text);
    } catch (e) {
      setFetchError(e.message);
    } finally {
      setFetching(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (mode === "upload" && files.length === 0) return;
    if (mode === "text" && !content.trim()) return;
    if (mode === "url" && !content.trim()) return;

    setSubmitting(true); setResult(null);

    try {
      const textContent = mode === "upload"
        ? files.map(f => f.content).join("\n\n---\n\n")
        : content.trim();

      const res = await fetch("/api/activities/add", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deal_id: dealId, activity_type: activityType, content: textContent }),
      });
      setResult((await res.json()));
      onActivityAdded?.();
      if (mode === "upload") setFiles([]);
      if (mode === "url") setSourceUrl("");
    } catch (e) { console.error(e); } finally { setSubmitting(false); }
  }

  return (
    <div className="mx-auto max-w-4xl p-4 sm:p-6 lg:p-8">
      <div className="mb-5">
        <h2 className="text-xl font-semibold tracking-tight text-[var(--ink)]">活動追加</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">商談の記録を取り込み、申告ステージと根拠を抽出します。</p>
      </div>

      <div className="rounded-md border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-6">
        {/* Mode selector */}
        <div role="group" aria-label="取り込み方法" className="mb-5 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setMode("upload")} aria-pressed={mode === "upload"}
            className={`${CHIP_BASE} ${mode === "upload" ? CHIP_ACTIVE : CHIP_IDLE}`}>
            <Upload className="h-3.5 w-3.5" aria-hidden="true" /> ファイルアップロード
          </button>
          <button type="button" onClick={() => setMode("url")} aria-pressed={mode === "url"}
            className={`${CHIP_BASE} ${mode === "url" ? CHIP_ACTIVE : CHIP_IDLE}`}>
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" /> リンクから取り込み
          </button>
          <button type="button" onClick={() => setMode("text")} aria-pressed={mode === "text"}
            className={`${CHIP_BASE} ${mode === "text" ? CHIP_ACTIVE : CHIP_IDLE}`}>
            <FileText className="h-3.5 w-3.5" aria-hidden="true" /> テキスト入力
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Deal ID */}
          <div className="flex flex-wrap gap-4">
            <div className="w-32">
              <label htmlFor="activity-deal-id" className={LABEL_CLASS}>商談ID</label>
              <select id="activity-deal-id" value={dealId} onChange={e => setDealId(e.target.value)} className={`${FIELD_CLASS} font-mono`}>
                {Array.from({ length: 10 }, function (_, i) {
                  var id = "D-" + String(i + 1).padStart(3, "0");
                  return <option key={id} value={id}>{id}</option>;
                })}
              </select>
            </div>
            <div className="min-w-[280px] flex-1">
              <span className={LABEL_CLASS}>種別</span>
              <div role="group" aria-label="活動の種別" className="flex flex-wrap gap-1.5">
                {ACTIVITY_TYPES.map(({ id, icon: Icon, label }) => (
                  <button key={id} type="button" onClick={() => setActivityType(id)} aria-pressed={activityType === id}
                    className={`${CHIP_BASE} ${activityType === id ? CHIP_ACTIVE : CHIP_IDLE}`}>
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />{label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {mode === "url" ? (
            <div>
              <label htmlFor="activity-source-url" className={LABEL_CLASS}>URL — メール、Slack、Notion、Google Docs などのリンク</label>
              <div className="mb-3 flex flex-col gap-2 sm:flex-row">
                <input
                  id="activity-source-url"
                  type="url"
                  value={sourceUrl}
                  onChange={e => setSourceUrl(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && (e.preventDefault(), handleFetchUrl())}
                  placeholder="https://..."
                  className={FIELD_CLASS}
                  disabled={fetching}
                />
                <button type="button" onClick={handleFetchUrl} disabled={fetching || !sourceUrl.trim()}
                  className="flex shrink-0 items-center justify-center gap-1.5 rounded-md bg-[var(--navy)] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#12293f] disabled:bg-[var(--line)] disabled:text-[var(--muted)]">
                  {fetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" aria-hidden="true" />}
                  {fetching ? "取得中..." : "取得"}
                </button>
              </div>
              {fetchError && <p role="alert" className="mb-2 text-xs text-[var(--danger)]">{fetchError}</p>}
              {content && (
                <div>
                  <label htmlFor="activity-fetched-text" className={LABEL_CLASS}>取得したテキスト（編集可能）</label>
                  <textarea id="activity-fetched-text" value={content} onChange={e => setContent(e.target.value)} rows={6}
                    className={`${FIELD_CLASS} resize-vertical leading-relaxed`} />
                </div>
              )}
            </div>
          ) : mode === "upload" ? (
            <div>
              <span className={LABEL_CLASS}>ファイル — 文字起こし(.txt)、チャットログ(.csv/.json)、レポート(.md)</span>
              <div
                role="button"
                tabIndex={0}
                aria-label="ファイルを選択、またはここにドロップ"
                className={`cursor-pointer rounded-md border-2 border-dashed p-8 text-center transition ${dragOver ? "border-[var(--focus)] bg-[var(--accent-soft)]" : "border-[var(--line-strong)] bg-[var(--surface-subtle)] hover:border-[var(--focus)]"}`}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fileInputRef.current?.click(); } }}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={e => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}
              >
                <Upload className="mx-auto mb-2 h-7 w-7 text-[var(--muted)]" aria-hidden="true" />
                <p className="text-sm text-[var(--ink)]">ドラッグ&ドロップ、またはクリック</p>
                <p className="mt-1 text-xs text-[var(--muted)]">.txt / .csv / .json / .md に対応</p>
              </div>
              <input ref={fileInputRef} type="file" multiple accept=".txt,.csv,.json,.md" className="hidden" onChange={e => handleFiles(e.target.files)} />

              {files.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {files.map((f, i) => (
                    <li key={i} className="flex items-center gap-3 rounded-md border border-[var(--line)] bg-[var(--surface-subtle)] px-3 py-2 text-sm">
                      <FileText className="h-4 w-4 shrink-0 text-[var(--muted)]" aria-hidden="true" />
                      <span className="flex-1 truncate text-[var(--ink)]">{f.name}</span>
                      <span className="font-mono text-xs tabular-nums text-[var(--muted)]">{f.size}B</span>
                      <button type="button" onClick={() => removeFile(i)} aria-label={`${f.name}を削除`} className="rounded-sm p-0.5 text-[var(--muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"><X className="h-3.5 w-3.5" /></button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <label htmlFor="activity-text" className="block text-xs font-medium text-[var(--muted)]">テキスト</label>
                <button type="button" onClick={() => setContent(SAMPLES[activityType] || "")} className="rounded-sm text-xs text-[var(--focus)] underline-offset-2 hover:underline">サンプルを挿入</button>
              </div>
              <textarea id="activity-text" value={content} onChange={e => setContent(e.target.value)} rows={5}
                placeholder="お客様とのやり取りのテキストを入力..."
                className={`${FIELD_CLASS} resize-vertical leading-relaxed`} />
            </div>
          )}

          <div className="flex items-center gap-3 border-t border-[var(--line)] pt-4">
            <button type="submit" disabled={submitting || (mode === "upload" && files.length === 0) || ((mode === "text" || mode === "url") && !content.trim())}
              className="flex items-center gap-2 rounded-md bg-[var(--navy)] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#12293f] disabled:bg-[var(--line)] disabled:text-[var(--muted)]">
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" aria-hidden="true" />}
              {submitting ? "処理中..." : "追加して分析"}
            </button>
            <span className="text-xs text-[var(--muted)]">抽出結果は台帳と約束一覧に反映されます。</span>
          </div>
        </form>
      </div>

      {/* Result */}
      {result?.extraction && (
        <div className="mt-5 rounded-md border border-[var(--line)] bg-[var(--surface)] p-4 sm:p-6">
          <h3 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--ink)]">抽出結果 <ConfidenceBadge confidence={result.extraction.confidence} /></h3>
          <p className="mt-3 text-sm leading-relaxed text-[var(--ink)]">{result.extraction.summary}</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border border-[var(--line)] bg-[var(--surface-subtle)] p-4">
              <p className="mb-1 text-xs font-medium text-[var(--muted)]">判定ステージ</p>
              <p className="text-base font-semibold text-[var(--navy)]">{result.extraction.suggested_stage || "判定できず"}{result.extraction.suggested_stage_num && <span className="ml-1 text-sm font-normal text-[var(--muted)]">(ステージ{result.extraction.suggested_stage_num})</span>}</p>
              {result.extraction.evidence_quote && <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">根拠: 「{result.extraction.evidence_quote}」</p>}
            </div>
            <div className="rounded-md border border-[var(--line)] bg-[var(--surface-subtle)] p-4">
              <p className="mb-2 text-xs font-medium text-[var(--muted)]">抽出された約束</p>
              <div className="space-y-2">
                {result.extraction.customer_commitments.map((c, i) => (<div key={i} className="text-xs leading-relaxed"><span className="font-medium text-[var(--navy)]">お客様:</span><span className="ml-1 text-[var(--ink)]">{c.content}</span></div>))}
                {result.extraction.company_commitments.map((c, i) => (<div key={i} className="text-xs leading-relaxed"><span className="font-medium text-[var(--navy)]">自社:</span><span className="ml-1 text-[var(--ink)]">{c.content}</span></div>))}
                {!result.extraction.customer_commitments.length && !result.extraction.company_commitments.length && <p className="text-xs text-[var(--muted)]">約束は見つかりませんでした</p>}
              </div>
            </div>
          </div>
          {result.updated_deal && (
            <div className="mt-3 flex flex-col gap-2 rounded-md border border-[var(--line)] bg-[var(--accent-soft)] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm text-[var(--ink)]"><span className="text-[var(--muted)]">{result.updated_deal.deal_name}</span> 台帳を更新しました</p>
                <p className="mt-0.5 text-xs tabular-nums text-[var(--muted)]">申告額: ¥{result.updated_deal.claimed_amount.toLocaleString()}万 → 根拠額: ¥{result.updated_deal.evidence_amount.toLocaleString()}万</p>
              </div>
              <span className={`text-sm font-semibold ${result.updated_deal.needs_review ? "text-[var(--warning)]" : "text-[var(--success)]"}`}>{result.updated_deal.needs_review ? "確認待ち" : "更新済み"}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
