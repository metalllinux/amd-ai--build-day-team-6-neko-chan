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
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
        {/* Mode selector */}
        <div className="flex items-center gap-3 mb-4">
          <button onClick={() => setMode("upload")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${mode === "upload" ? "bg-blue-700 text-white" : "bg-gray-800 text-gray-400 hover:text-gray-200"}`}>
            <Upload className="w-3.5 h-3.5" /> ファイルアップロード
          </button>
          <button onClick={() => setMode("url")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${mode === "url" ? "bg-blue-700 text-white" : "bg-gray-800 text-gray-400 hover:text-gray-200"}`}>
            <Link2 className="w-3.5 h-3.5" /> リンクから取り込み
          </button>
          <button onClick={() => setMode("text")}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${mode === "text" ? "bg-blue-700 text-white" : "bg-gray-800 text-gray-400 hover:text-gray-200"}`}>
            <FileText className="w-3.5 h-3.5" /> テキスト入力
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Deal ID */}
          <div className="flex gap-4 flex-wrap">
            <div className="w-32">
              <label className="block text-xs text-gray-400 mb-1">商談ID</label>
              <select value={dealId} onChange={e => setDealId(e.target.value)} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-gray-200 text-sm focus:outline-none focus:border-blue-500">
                {Array.from({ length: 10 }, function(_, i) {
                  var id = "D-" + String(i + 1).padStart(3, "0");
                  return <option key={id} value={id}>{id}</option>;
                })}
              </select>
            </div>
            <div className="flex-1 min-w-[280px]">
              <label className="block text-xs text-gray-400 mb-1">種別</label>
              <div className="flex gap-1 flex-wrap">
                {ACTIVITY_TYPES.map(({ id, icon: Icon, label }) => (
                  <button key={id} type="button" onClick={() => setActivityType(id)}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition ${activityType === id ? "bg-blue-700 text-white" : "bg-gray-800 text-gray-400 hover:text-gray-200 hover:bg-gray-700"}`}>
                    <Icon className="w-3.5 h-3.5" />{label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {mode === "url" ? (
            <div>
              <label className="block text-xs text-gray-400 mb-1">URL — メール、Slack、Notion、Google Docs などのリンク</label>
              <div className="flex gap-2 mb-3">
                <input
                  type="url"
                  value={sourceUrl}
                  onChange={e => setSourceUrl(e.target.value)}
                  onKeyDown={e => e.key === "Enter" && (e.preventDefault(), handleFetchUrl())}
                  placeholder="https://..."
                  className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-blue-500 placeholder-gray-600"
                  disabled={fetching}
                />
                <button type="button" onClick={handleFetchUrl} disabled={fetching || !sourceUrl.trim()}
                  className="flex items-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded-lg text-sm font-medium transition">
                  {fetching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
                  {fetching ? "取得中..." : "取得"}
                </button>
              </div>
              {fetchError && <p className="text-xs text-red-400 mb-2">{fetchError}</p>}
              {content && (
                <div className="relative">
                  <label className="text-xs text-gray-400 mb-1 block">取得したテキスト（編集可能）</label>
                  <textarea value={content} onChange={e => setContent(e.target.value)} rows={6}
                    className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 text-gray-200 text-sm focus:outline-none focus:border-blue-500 resize-vertical" />
                </div>
              )}
            </div>
          ) : mode === "upload" ? (
            <div>
              <label className="block text-xs text-gray-400 mb-1">ファイル — 文字起こし(.txt)、チャットログ(.csv/.json)、レポート(.md)</label>
              <div
                className="border-2 border-dashed rounded-xl p-8 text-center transition cursor-pointer"
                style={{ borderColor: dragOver ? "var(--color-blue-500)" : "var(--color-gray-700)", backgroundColor: dragOver ? "rgba(59,130,246,0.1)" : undefined }}
                onClick={() => fileInputRef.current?.click()}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={e => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}
              >
                <Upload className="w-8 h-8 text-gray-500 mx-auto mb-2" />
                <p className="text-sm text-gray-400">ドラッグ&ドロップ、またはクリック</p>
                <p className="text-xs text-gray-600 mt-1">.txt / .csv / .json / .md に対応</p>
              </div>
              <input ref={fileInputRef} type="file" multiple accept=".txt,.csv,.json,.md" className="hidden" onChange={e => handleFiles(e.target.files)} />

              {files.length > 0 && (
                <div className="mt-3 space-y-2">
                  {files.map((f, i) => (
                    <div key={i} className="flex items-center gap-3 bg-gray-800 rounded-lg px-3 py-2 text-sm">
                      <FileText className="w-4 h-4 text-gray-400" />
                      <span className="text-gray-200 flex-1 truncate">{f.name}</span>
                      <span className="text-gray-500 text-xs">{f.size}B</span>
                      <button type="button" onClick={() => removeFile(i)} className="text-gray-500 hover:text-red-400"><X className="w-3.5 h-3.5" /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-gray-400">テキスト</label>
                <button type="button" onClick={() => setContent(SAMPLES[activityType] || "")} className="text-xs text-blue-400 hover:text-blue-300">サンプルを挿入</button>
              </div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-gray-400">テキスト</label>
                <button type="button" onClick={() => setContent(SAMPLES[activityType] || "")} className="text-xs text-blue-400 hover:text-blue-300">サンプルを挿入</button>
              </div>
              <textarea value={content} onChange={e => setContent(e.target.value)} rows={5}
                placeholder="お客様とのやり取りのテキストを入只..."
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 text-gray-200 text-sm focus:outline-none focus:border-blue-500 resize-vertical placeholder-gray-600" />
            </div>
          )}

          <button type="submit" disabled={submitting || (mode === "upload" && files.length === 0) || ((mode === "text" || mode === "url") && !content.trim())}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded-lg text-sm font-medium transition">
            {submitting ? <Loaders2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            {submitting ? "処理中..." : "追加して分析"}
          </button>
        </form>
      </div>

      {/* Result */}
      {result?.extraction && (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-6 space-y-4">
          <h3 className="text-md font-semibold text-gray-200">抽出結果 <span className={`ml-2 text-xs px-2 py-0.5 rounded-full ${result.extraction.confidence >= 0.7 ? "bg-green-900/60 text-green-300" : result.extraction.confidence >= 0.4 ? "bg-yellow-900/60 text-yellow-300" : "bg-red-900/60 text-red-300"}`}>自信: {Math.round(result.extraction.confidence * 100)}%</span></h3>
          <p className="text-sm text-gray-300">{result.extraction.summary}</p>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-gray-800/50 rounded-lg p-4">
              <p className="text-xs text-gray-500 mb-1">判定ステージ</p>
              <p className="text-lg font-bold text-blue-300">{result.extraction.suggested_stage || "判定できず"}{result.extraction.suggested_stage_num && <span className="text-sm font-normal text-gray-500 ml-1">(ステージ{result.extraction.suggested_stage_num})</span>}</p>
              {result.extraction.evidence_quote && <p className="text-xs text-gray-400 mt-2">根拠: 「{result.extraction.evidence_quote}」</p>}
            </div>
            <div className="bg-gray-800/50 rounded-lg p-4">
              <p className="text-xs text-gray-500 mb-2">抽出された約束</p>
              <div className="space-y-2">
                {result.extraction.customer_commitments.map((c, i) => (<div key={i} className="text-xs"><span className="text-blue-400 font-medium">お客様:</span><span className="text-gray-300 ml-1">{c.content}</span></div>))}
                {result.extraction.company_commitments.map((c, i) => (<div key={i} className="text-xs"><span className="text-green-400 font-medium">自社:</span><span className="text-gray-300 ml-1">{c.content}</span></div>))}
                {!result.extraction.customer_commitments.length && !result.extraction.company_commitments.length && <p className="text-xs text-gray-600">約束は見つかりませんでした</p>}
              </div>
            </div>
          </div>
          {result.updated_deal && (
            <div className="bg-gray-800/30 rounded-lg p-4 flex items-center justify-between">
              <div><p className="text-sm text-gray-300"><span className="text-gray-500">{result.updated_deal.deal_name}</span> 台帳を更新しました</p><p className="text-xs text-gray-500 mt-0.5">申告額: ¥{result.updated_deal.claimed_amount.toLocaleString()}万 → 根拠額: ¥{result.updated_deal.evidence_amount.toLocaleString()}万</p></div>
              <span className={`text-sm font-bold ${result.updated_deal.needs_review ? "text-yellow-400" : "text-green-400"}`}>{result.updated_deal.needs_review ? "確認待ち" : "更新済み"}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
