"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Sparkles,
  Target,
  Trash2,
  X,
} from "lucide-react";
import NekoMascot from "@/components/NekoMascot";
import {
  getHelperTasks,
  getKpiProgress,
  normalizeKpi,
  readKpi,
  writeKpi,
} from "@/lib/kpi.mjs";

const STARTERS = [
  "停滞している商談は？",
  "D-005を承認して",
  "D-004に音声レポートを追加して:\nデータストリーム社のCIOが「来週金曜に社内で試す」と約束。見積依頼あり。",
  "パイプラインの状況を教えて",
  "期限超過の商談は？",
];

const KPI_INVALID_MESSAGE = "1以上の整数で入力してください（空欄は未設定になります）。";

function currentLocalMonth(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function getStorage() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function taskAction(task) {
  if (task.id === "kpi") return { label: "目標を設定", icon: Target };
  if (String(task.id).startsWith("review-")) return { label: "台帳で確認", icon: AlertTriangle };
  return { label: "活動を記録", icon: RefreshCw };
}

function ProgressRow({ label, value, target, percent, unit }) {
  const width = percent == null ? 0 : Math.min(100, Math.max(0, percent));
  const shown = percent == null ? null : Math.round(percent);
  const readable = target == null
    ? "目標が未設定です"
    : `${Number(value).toLocaleString()}${unit} / ${Number(target).toLocaleString()}${unit}`;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-[var(--ink)]">{label}</span>
        <span className="font-mono text-[11px] tabular-nums text-[var(--muted)]">{readable}</span>
      </div>
      <div
        role="progressbar"
        aria-label={`${label}の達成率`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={shown ?? 0}
        aria-valuetext={shown == null ? "目標が未設定です" : `${shown}パーセント`}
        className="mt-1.5 h-1.5 w-full overflow-hidden rounded-sm bg-[var(--surface-subtle)] ring-1 ring-inset ring-[var(--line)]"
      >
        <div className="h-full bg-[var(--success)]" style={{ width: `${width}%` }} />
      </div>
      <p className="mt-1 text-[11px] text-[var(--muted)]">
        {shown == null ? "目標を設定すると達成率を表示します" : `達成率 ${shown}%（${shown >= 100 ? "目標達成" : "進行中"}）`}
      </p>
    </div>
  );
}

export default function ChatPanel({ expanded, onToggle, summary, onNavigate, locale = "ja" }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [kpi, setKpi] = useState({ revenueTarget: null, dealsTarget: null });
  const [formOpen, setFormOpen] = useState(false);
  const [revenueInput, setRevenueInput] = useState("");
  const [dealsInput, setDealsInput] = useState("");
  const [formError, setFormError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");
  const [deals, setDeals] = useState(null);
  const [dealsStatus, setDealsStatus] = useState("idle");
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const recRef = useRef(null);

  const month = useMemo(() => currentLocalMonth(), [expanded]);

  const loadDeals = useCallback(async (signal) => {
    setDealsStatus("loading");
    try {
      const res = await fetch("/api/deals", { cache: "no-store", signal });
      if (!res.ok) throw new Error("deals-unavailable");
      const data = await res.json();
      setDeals(Array.isArray(data) ? data : []);
      setDealsStatus("ready");
    } catch (error) {
      if (error?.name === "AbortError") return;
      setDeals(null);
      setDealsStatus("error");
    }
  }, []);

  useEffect(() => {
    if (!expanded) return undefined;
    setKpi(readKpi(getStorage()));
    const controller = new AbortController();
    loadDeals(controller.signal);
    return () => controller.abort();
  }, [expanded, loadDeals]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  useEffect(() => {
    if (expanded && inputRef.current) setTimeout(() => inputRef.current?.focus(), 100);
  }, [expanded]);

  const progress = useMemo(
    () => (dealsStatus === "ready" ? getKpiProgress(kpi, deals || [], month) : null),
    [dealsStatus, deals, kpi, month],
  );

  const tasks = useMemo(
    () => (dealsStatus === "ready" ? getHelperTasks({ kpi, summary, deals: deals || [] }) : []),
    [dealsStatus, deals, kpi, summary],
  );

  function openKpiForm() {
    setFormOpen(true);
    setRevenueInput(kpi.revenueTarget == null ? "" : String(kpi.revenueTarget));
    setDealsInput(kpi.dealsTarget == null ? "" : String(kpi.dealsTarget));
    setFormError("");
    setSavedMessage("");
  }

  function saveKpiTargets(event) {
    event.preventDefault();
    const normalized = normalizeKpi({ revenueTarget: revenueInput, dealsTarget: dealsInput });
    const revenueInvalid = revenueInput.trim() !== "" && normalized.revenueTarget == null;
    const dealsInvalid = dealsInput.trim() !== "" && normalized.dealsTarget == null;
    if (revenueInvalid || dealsInvalid) {
      setSavedMessage("");
      setFormError(KPI_INVALID_MESSAGE);
      return;
    }
    const saved = writeKpi(getStorage(), normalized);
    setKpi(saved);
    setRevenueInput(saved.revenueTarget == null ? "" : String(saved.revenueTarget));
    setDealsInput(saved.dealsTarget == null ? "" : String(saved.dealsTarget));
    setFormError("");
    setSavedMessage("目標を保存しました（このブラウザにのみ保存）。");
  }

  function handleTask(task) {
    if (task.id === "kpi") {
      openKpiForm();
      return;
    }
    if (String(task.id).startsWith("review-")) {
      onNavigate?.("ledger");
      return;
    }
    onNavigate?.("activity");
  }

  function toggleVoice() {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) return;
    if (listening) { recRef.current?.stop(); setListening(false); return; }
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new Recognition();
    rec.lang = locale === 'en' ? 'en-US' : 'ja-JP';
    rec.interimResults = true;
    rec.continuous = false;
    rec.onresult = (e) => {
      const t = Array.from(e.results).map(r => r[0].transcript).join('');
      setInput(t);
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    rec.start();
    recRef.current = rec;
    setListening(true);
  }

  async function sendMessage() {
    const text = input.trim();
    if (!text || loading) return;

    setMessages(prev => [...prev, { role: "user", content: text }]);
    setInput("");
    setLoading(true);

    try {
      const history = messages.map(m => ({ role: m.role, content: m.content }));
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      });
      const data = await res.json();
      setMessages(prev => [...prev, { role: "assistant", content: data.content, tool_calls: data.tool_calls }]);
    } catch (e) {
      setMessages(prev => [...prev, { role: "assistant", content: "エラー: " + e.message }]);
    } finally {
      setLoading(false);
    }
  }

  if (!expanded) return null;

  const targetsMissing = kpi.revenueTarget == null || kpi.dealsTarget == null;
  const gap = Number(summary?.total_gap);
  const gapRisk = Boolean(summary) && Number.isFinite(gap) && gap > 0;

  return (
    <aside
      role="dialog"
      aria-label="ねこちゃん アシスタント"
      className="fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-[var(--line)] bg-[var(--surface)] shadow-xl sm:w-[400px]"
    >
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <NekoMascot size={26} className="shrink-0 text-[var(--navy)]" />
          <span className="truncate text-sm font-semibold text-[var(--ink)]">ねこちゃん</span>
          <span className="shrink-0 rounded border border-[var(--line)] bg-[var(--surface-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted)]">アシスタント</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={openKpiForm}
            title="KPI目標を設定"
            aria-label="KPI目標を設定"
            aria-expanded={formOpen}
            className="rounded p-1.5 text-[var(--muted)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--ink)]"
          >
            <Target className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setMessages([])}
            title="履歴クリア"
            aria-label="チャット履歴をクリア"
            className="rounded p-1.5 text-[var(--muted)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--ink)]"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onToggle}
            title="閉じる"
            aria-label="ねこちゃんを閉じる"
            className="rounded p-1.5 text-[var(--muted)] transition hover:bg-[var(--accent-soft)] hover:text-[var(--ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3">
        <section className="rounded-md border border-[var(--line)] bg-[var(--surface)] p-3.5">
          <div className="flex items-start gap-3">
            <NekoMascot size={40} className="shrink-0 text-[var(--navy)]" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[var(--ink)]">こんにちは、ねこちゃんです。</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--muted)]">
                今月の目標と商談データを一緒に整えましょう。対応が必要な項目は下のボタンから進められます。
              </p>
            </div>
          </div>

          <div className="mt-3 border-t border-[var(--line)] pt-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-xs font-semibold text-[var(--ink)]">今月の進捗</h3>
              <span className="font-mono text-[11px] tabular-nums text-[var(--muted)]">{month}</span>
            </div>

            {dealsStatus === "loading" && (
              <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[var(--muted)]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                商談データを読み込み中…
              </p>
            )}

            {dealsStatus === "error" && (
              <div className="mt-2 rounded border border-[var(--line)] bg-[var(--surface-subtle)] p-2.5">
                <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-[var(--muted)]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--warning)]" aria-hidden="true" />
                  商談データを取得できませんでした。台帳の表示はそのまま利用できます。
                </p>
                <button
                  type="button"
                  onClick={() => loadDeals()}
                  className="mt-2 inline-flex items-center gap-1 rounded border border-[var(--line)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--navy)] transition hover:border-[var(--navy)] hover:bg-[var(--accent-soft)]"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  再読み込み
                </button>
              </div>
            )}

            {progress && (
              <div className="mt-2 space-y-2.5">
                <ProgressRow
                  label="売上（根拠あり）"
                  value={progress.wonRevenue}
                  target={kpi.revenueTarget}
                  percent={progress.revenuePercent}
                  unit="万円"
                />
                <ProgressRow
                  label="受注件数"
                  value={progress.wonCount}
                  target={kpi.dealsTarget}
                  percent={progress.dealsPercent}
                  unit="件"
                />
                <p className="text-[10px] leading-relaxed text-[var(--muted)]">
                  お客様の根拠がステージ6（受注）に達した商談のみを集計しています。
                </p>
                {targetsMissing && !formOpen && (
                  <button
                    type="button"
                    onClick={openKpiForm}
                    className="inline-flex items-center gap-1 rounded border border-[var(--navy)] bg-[var(--navy)] px-2.5 py-1.5 text-[11px] font-medium text-white transition hover:opacity-90"
                  >
                    <Target className="h-3 w-3" aria-hidden="true" />
                    目標を設定する
                  </button>
                )}
              </div>
            )}

            {!summary && dealsStatus === "ready" && (
              <p className="mt-2 text-[11px] text-[var(--muted)]">サマリーを読み込み中…</p>
            )}
          </div>

          {gapRisk && (
            <div className="mt-3 flex items-start gap-2 rounded border border-[var(--line)] bg-[var(--danger-soft)] p-2.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--danger)]" aria-hidden="true" />
              <p className="min-w-0 text-[11px] leading-relaxed text-[var(--ink)]">
                申告額が根拠額を ¥{gap.toLocaleString()}万 上回っています。
                <button
                  type="button"
                  onClick={() => onNavigate?.("ledger")}
                  className="ml-1 font-medium text-[var(--danger)] underline underline-offset-2"
                >
                  台帳で確認
                </button>
              </p>
            </div>
          )}

          {formOpen && (
            <form onSubmit={saveKpiTargets} className="mt-3 rounded border border-[var(--line)] bg-[var(--surface-subtle)] p-3">
              <p className="text-xs font-semibold text-[var(--ink)]">今月の目標</p>
              <p className="mt-0.5 text-[10px] leading-relaxed text-[var(--muted)]">このブラウザにのみ保存されます。</p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <label className="block min-w-0 text-[11px] font-medium text-[var(--muted)]">
                  月間売上目標（万円）
                  <input
                    type="text"
                    inputMode="numeric"
                    value={revenueInput}
                    onChange={(e) => setRevenueInput(e.target.value)}
                    placeholder="例: 3000"
                    aria-invalid={Boolean(formError) && revenueInput.trim() !== "" && normalizeKpi({ revenueTarget: revenueInput }).revenueTarget == null}
                    className="mt-1 w-full rounded border border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-sm text-[var(--ink)] placeholder-[var(--line-strong)] focus:border-[var(--navy)]"
                  />
                </label>
                <label className="block min-w-0 text-[11px] font-medium text-[var(--muted)]">
                  受注件数目標（件）
                  <input
                    type="text"
                    inputMode="numeric"
                    value={dealsInput}
                    onChange={(e) => setDealsInput(e.target.value)}
                    placeholder="例: 3"
                    aria-invalid={Boolean(formError) && dealsInput.trim() !== "" && normalizeKpi({ dealsTarget: dealsInput }).dealsTarget == null}
                    className="mt-1 w-full rounded border border-[var(--line)] bg-[var(--surface)] px-2 py-1.5 text-sm text-[var(--ink)] placeholder-[var(--line-strong)] focus:border-[var(--navy)]"
                  />
                </label>
              </div>
              {formError && <p role="alert" className="mt-2 text-[11px] text-[var(--danger)]">{formError}</p>}
              {savedMessage && <p role="status" className="mt-2 text-[11px] text-[var(--success)]">{savedMessage}</p>}
              <div className="mt-2 flex items-center gap-2">
                <button type="submit" className="rounded bg-[var(--navy)] px-3 py-1.5 text-[11px] font-medium text-white transition hover:opacity-90">
                  保存
                </button>
                <button
                  type="button"
                  onClick={() => { setFormOpen(false); setFormError(""); }}
                  className="rounded border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-[11px] font-medium text-[var(--muted)] transition hover:border-[var(--line-strong)] hover:text-[var(--ink)]"
                >
                  閉じる
                </button>
              </div>
            </form>
          )}
        </section>

        {dealsStatus === "ready" && tasks.length > 0 && (
          <section aria-label="次にやること">
            <h3 className="mb-2 px-0.5 text-xs font-semibold text-[var(--ink)]">次にやること（{tasks.length}件）</h3>
            <ul className="space-y-2">
              {tasks.map((task) => {
                const action = taskAction(task);
                const Icon = action.icon;
                return (
                  <li key={task.id}>
                    <button
                      type="button"
                      onClick={() => handleTask(task)}
                      className="flex w-full items-start gap-2 rounded-md border border-[var(--line)] bg-[var(--surface)] p-2.5 text-left transition hover:border-[var(--navy)] hover:bg-[var(--accent-soft)]"
                    >
                      <Icon
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${task.id.startsWith("review-") ? "text-[var(--warning)]" : "text-[var(--navy)]"}`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold leading-snug text-[var(--ink)]">{task.title}</span>
                        <span className="mt-0.5 block text-[11px] leading-relaxed text-[var(--muted)]">{task.description}</span>
                      </span>
                      <span className="mt-0.5 flex shrink-0 items-center gap-0.5 text-[10px] font-medium text-[var(--navy)]">
                        {action.label}
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {dealsStatus === "ready" && tasks.length === 0 && (
          <p className="flex items-start gap-1.5 rounded-md border border-[var(--line)] bg-[var(--success-soft)] p-2.5 text-[11px] leading-relaxed text-[var(--ink)]">
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--success)]" aria-hidden="true" />
            対応が必要な項目はありません。商談データは最新です。
          </p>
        )}

        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[85%] rounded-md px-3.5 py-2.5 text-sm leading-relaxed ${msg.role === "user" ? "bg-[var(--navy)] text-white" : "border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]"}`}>
              {msg.tool_calls?.length > 0 && (
                <div className={`mb-1.5 flex items-center gap-1 text-[11px] ${msg.role === "user" ? "text-white/70" : "text-[var(--muted)]"}`}>
                  <Sparkles className="h-3 w-3" aria-hidden="true" />{msg.tool_calls.length}ツールを実行しました
                </div>
              )}
              <div className="whitespace-pre-wrap">{msg.content}</div>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-4 py-3">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--muted)]" aria-hidden="true" />
            </div>
          </div>
        )}

        {messages.length === 0 && (
          <section aria-label="質問例" className="space-y-2">
            <p className="px-0.5 text-[11px] text-[var(--muted)]">チャットで聞くこともできます 👇</p>
            {STARTERS.map((s, i) => (
              <button
                key={i}
                type="button"
                onClick={() => { setInput(s); setTimeout(() => inputRef.current?.focus(), 50); }}
                className="group w-full rounded-md border border-[var(--line)] bg-[var(--surface)] px-3 py-2.5 text-left text-xs text-[var(--muted)] transition hover:border-[var(--navy)] hover:bg-[var(--accent-soft)] hover:text-[var(--ink)]"
              >
                <span className="flex items-start gap-2">
                  <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--line-strong)] group-hover:text-[var(--navy)]" aria-hidden="true" />
                  <span className="min-w-0 whitespace-pre-wrap">{s}</span>
                </span>
              </button>
            ))}
          </section>
        )}
      </div>

      <div className="shrink-0 border-t border-[var(--line)] p-3">
        <div className="flex gap-2">
          <input
            ref={inputRef}
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === "Enter" && !e.shiftKey && (e.preventDefault(), sendMessage())}
            placeholder="質問、またはテキストを貼り付け..."
            aria-label="ねこちゃんへのメッセージ"
            className="min-w-0 flex-1 rounded border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--ink)] placeholder-[var(--line-strong)] focus:border-[var(--navy)]"
            disabled={loading}
          />
          <button
            type="button"
            onClick={toggleVoice}
            title={listening ? "停止" : "音声入力"}
            aria-label={listening ? "音声入力を停止" : "音声入力"}
            aria-pressed={listening}
            className={`rounded p-2 transition ${listening ? "bg-[var(--danger)] text-white" : "border border-[var(--line)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--navy)] hover:text-[var(--ink)]"}`}
          >
            {listening ? <MicOff className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={sendMessage}
            disabled={loading || !input.trim()}
            title="送信"
            aria-label="メッセージを送信"
            className="rounded bg-[var(--navy)] p-2 text-white transition hover:opacity-90 disabled:bg-[var(--line)] disabled:text-[var(--muted)]"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
}
