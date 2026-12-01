import React, { useState } from "react";
import { Send, Loader2, Mic, Mail, Video, Phone, MessageSquare } from "lucide-react";
import { apiPost } from "../hooks/useAPI";

const ACTIVITY_TYPES = [
  { id: "オンライン商談", icon: Video, label: "オンライン商談" },
  { id: "音声レポート", icon: Mic, label: "音声レポート" },
  { id: "email", icon: Mail, label: "メール" },
  { id: "電話", icon: Phone, label: "電話" },
  { id: "ビジネスチャット", icon: MessageSquare, label: "ビジネスチャット" },
];

const SAMPLE_INPUTS = {
  "音声レポート": "音声レポート：D-004のお客様、山田製薬の情報システム部長から「来週の金曜日までに社内で試します。4月導入に向けて部長も次回同席します」とのこと。提案書は明日送付予定。",
  "オンライン商談": "オンライン商談：D-005 BIダッシュボード構築。データストリーム社のCIOが「月末の集計に3日かかっていてミスも多い。今月の稟議に上げるので見積が欲しい」と述べた。",
  "メール": "メール：D-003 ロジネクスト社より「注文書を送ります。法務で契約書を確認中です」との連絡あり。",
  "ビジネスチャット": "Slack：D-008 セキュアネット社のセキュリティ担当より「課題は理解した。来月のセキュリティ委員会で協議する」とのこと。",
  "電話": "電話：D-009 フューチャーエッジ社より「前向きに検討します」とのこと。具体的な期限はまだ。",
};

export default function ActivityInput({ onActivityAdded }) {
  const [dealId, setDealId] = useState("D-001");
  const [activityType, setActivityType] = useState("音声レポート");
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!content.trim()) return;

    setSubmitting(true);
    setResult(null);

    try {
      const data = await apiPost("/api/activities/add", {
        deal_id: dealId,
        activity_type: activityType,
        content: content.trim(),
      });
      setResult(data);
      onActivityAdded?.();
    } catch (e) {
      console.error("Failed to add activity:", e);
    } finally {
      setSubmitting(false);
    }
  }

  function fillSample() {
    setContent(SAMPLE_INPUTS[activityType] || "");
  }

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-6">
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
        <h2 className="text-lg font-semibold text-gray-200 mb-4">活動を追加</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Deal selector */}
          <div className="flex gap-4">
            <div className="flex-1">
              <label className="block text-xs text-gray-400 mb-1">商談ID</label>
              <select
                value={dealId}
                onChange={(e) => setDealId(e.target.value)}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-gray-200 text-sm focus:outline-none focus:border-blue-500"
              >
                {Array.from({ length: 10 }, (_, i) => (
                  <option key={i} value={`D-${String(i + 1).padStart(3, "0")}`}>
                    D-{String(i + 1).padStart(3, "0")}
                  </option>
                ))}
              </select>
            </div>

            {/* Activity type */}
            <div className="flex-1">
              <label className="block text-xs text-gray-400 mb-1">種別</label>
              <div className="flex gap-1 flex-wrap">
                {ACTIVITY_TYPES.map(({ id, icon: Icon, label }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActivityType(id)}
                    className={`
                      flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition
                      ${activityType === id
                        ? "bg-blue-700 text-white"
                        : "bg-gray-800 text-gray-400 hover:text-gray-200 hover:bg-gray-700"
                      }
                    `}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Content */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs text-gray-400">テキスト</label>
              <button
                type="button"
                onClick={fillSample}
                className="text-xs text-blue-400 hover:text-blue-300"
              >
                サンプルを挿入
              </button>
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={5}
              placeholder="お客様とのやり取りのテキストを入只してください..."
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-3 text-gray-200 text-sm focus:outline-none focus:border-blue-500 resize-vertical placeholder-gray-600"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !content.trim()}
            className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded-lg text-sm font-medium transition"
          >
            {submitting ? (
              <Loaders2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            {submitting ? "処理中..." : "追加して分析"}
          </button>
        </form>
      </div>

      {/* Result */}
      {result?.extraction && (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-6 space-y-4">
          <h3 className="text-md font-semibold text-gray-200">
            抽出結果
            <span className={`ml-2 text-xs px-2 py-0.5 rounded-full ${
              result.extraction.confidence >= 0.7 ? "bg-green-900/60 text-green-300" :
              result.extraction.confidence >= 0.4 ? "bg-yellow-900/60 text-yellow-300" :
              "bg-red-900/60 text-red-300"
            }`}>
              自信: {Math.round(result.extraction.confidence * 100)}%
            </span>
          </h3>

          <p className="text-sm text-gray-300">{result.extraction.summary}</p>

          <div className="grid grid-cols-2 gap-4">
            {/* Stage */}
            <div className="bg-gray-800/50 rounded-lg p-4">
              <p className="text-xs text-gray-500 mb-1">判定ステージ</p>
              <p className="text-lg font-bold text-blue-300">
                {result.extraction.suggested_stage || "判定できず"}
                {result.extraction.suggested_stage_num && (
                  <span className="text-sm font-normal text-gray-500 ml-1">
                    (ステージ{result.extraction.suggested_stage_num})
                  </span>
                )}
              </p>
              {result.extraction.evidence_quote && (
                <p className="text-xs text-gray-400 mt-2">
                  根拠: 「{result.extraction.evidence_quote}」
                </p>
              )}
            </div>

            {/* Commitments */}
            <div className="bg-gray-800/50 rounded-lg p-4">
              <p className="text-xs text-gray-500 mb-2">抽出された約束</p>
              <div className="space-y-2">
                {result.extraction.customer_commitments.map((c, i) => (
                  <div key={i} className="text-xs">
                    <span className="text-blue-400 font-medium">お客様:</span>
                    <span className="text-gray-300 ml-1">{c.content}</span>
                    {c.deadline && <span className="text-gray-500 ml-1">({c.deadline})</span>}
                  </div>
                ))}
                {result.extraction.company_commitments.map((c, i) => (
                  <div key={i} className="text-xs">
                    <span className="text-green-400 font-medium">自社:</span>
                    <span className="text-gray-300 ml-1">{c.content}</span>
                    {c.deadline && <span className="text-gray-500 ml-1">({c.deadline})</span>}
                  </div>
                ))}
                {result.extraction.customer_commitments.length === 0 &&
                  result.extraction.company_commitments.length === 0 && (
                  <p className="text-xs text-gray-600">約束は見つかりませんでした</p>
                )}
              </div>
            </div>
          </div>

          {/* Updated deal */}
          {result.updated_deal && (
            <div className="bg-gray-800/30 rounded-lg p-4 flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-300">
                  <span className="text-gray-500">{result.updated_deal.deal_name}</span>
                  {" "}
                  台帳を更新しました
                </p>
                <p className="text-xs text-gray-500 mt-0.5">
                  申告額: ¥{result.updated_deal.claimed_amount.toLocaleString()}万
                  → 根拠額: ¥{result.updated_deal.evidence_amount.toLocaleString()}万
                </p>
              </div>
              <span className={`text-sm font-bold ${
                result.updated_deal.needs_review ? "text-yellow-400" : "text-green-400"
              }`}>
                {result.updated_deal.needs_review ? "確認待ち" : "更新済み"}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
