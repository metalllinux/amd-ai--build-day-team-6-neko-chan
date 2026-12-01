// KPI and proactive-helper logic for Neko-chan.
//
// Pure module: no React, DOM, or Node-specific dependencies beyond JSON parsing.
// Targets are browser-local (localStorage) only.

export const KPI_STORAGE_KEY = "neko-chan:kpi";

// A KPI is { revenueTarget: number|null, dealsTarget: number|null }.
// revenueTarget is a monthly revenue target in 万円 (10,000 JPY);
// dealsTarget is a monthly won-deal count target. `null` means "not set".
export const EMPTY_KPI = Object.freeze({ revenueTarget: null, dealsTarget: null });

// A deal is considered stale when its last activity is this many days old or more.
const STALE_ACTIVITY_DAYS = 14;

function toIntegerTarget(value) {
  if (value == null) return null;
  const n = typeof value === "number" ? value : Number(String(value).trim());
  if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0) return null;
  return n;
}

// Normalize a raw (typically form-submitted) KPI object.
// Valid numeric-string targets become positive integers; zero, negative,
// fractional, blank, and non-numeric targets become `null`.
export function normalizeKpi(input) {
  const src = input && typeof input === "object" ? input : {};
  return {
    revenueTarget: toIntegerTarget(src.revenueTarget),
    dealsTarget: toIntegerTarget(src.dealsTarget),
  };
}

// Read a KPI from a localStorage-like object. Absent, malformed, or
// inaccessible storage falls back to EMPTY_KPI rather than throwing.
export function readKpi(storage) {
  try {
    if (!storage || typeof storage.getItem !== "function") {
      return { ...EMPTY_KPI };
    }
    const raw = storage.getItem(KPI_STORAGE_KEY);
    if (raw == null || raw === "") return { ...EMPTY_KPI };
    return normalizeKpi(JSON.parse(raw));
  } catch {
    return { ...EMPTY_KPI };
  }
}

// Persist a normalized KPI to a localStorage-like object and return the
// normalized value. Storage failures fall back safely (no throw).
export function writeKpi(storage, input) {
  const normalized = normalizeKpi(input);
  try {
    if (storage && typeof storage.setItem === "function") {
      storage.setItem(KPI_STORAGE_KEY, JSON.stringify(normalized));
    }
  } catch {
    // storage write failure: keep the in-memory value, do not throw
  }
  return normalized;
}

// Compute verified progress for a single "YYYY-MM" month.
// A verified win requires the requested month and customer-evidence stage 6;
// the deal's full `amount` (万円) supplies won revenue. Zero or null targets
// yield `null` percentages rather than Infinity/NaN; percentages are not capped.
export function getKpiProgress(kpi, deals, month) {
  const target = kpi && typeof kpi === "object" ? kpi : EMPTY_KPI;
  const list = Array.isArray(deals) ? deals : [];

  let wonRevenue = 0;
  let wonCount = 0;
  for (const d of list) {
    if (d.expected_close_month === month && d.evidence_stage === 6) {
      wonRevenue += Number(d.amount) || 0;
      wonCount += 1;
    }
  }

  const revenueTarget = target.revenueTarget;
  const dealsTarget = target.dealsTarget;
  const revenuePercent = revenueTarget && revenueTarget > 0 ? (wonRevenue / revenueTarget) * 100 : null;
  const dealsPercent = dealsTarget && dealsTarget > 0 ? (wonCount / dealsTarget) * 100 : null;

  return { wonRevenue, wonCount, revenuePercent, dealsPercent };
}

function toDate(value) {
  if (value instanceof Date) return value;
  if (value == null) return null;
  const s = String(value);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const t = new Date(s);
  return Number.isNaN(t.getTime()) ? null : t;
}

function daysBetween(from, to) {
  const a = toDate(from);
  const b = toDate(to);
  if (!a || !b) return null;
  return Math.round((b - a) / 86400000);
}

// Build the prioritized list of actionable helper tasks.
// Tasks are limited to three categories, encoded in their ids:
//   "kpi"            -> KPI setup (always first, when a target is missing)
//   "review-<id>"    -> deal needs_review
//   "activity-<id>"  -> deal's last_activity_date is stale
export function getHelperTasks({ kpi, summary, deals, today } = {}) {
  const tasks = [];
  const target = kpi && typeof kpi === "object" ? kpi : EMPTY_KPI;
  const list = Array.isArray(deals) ? deals : [];
  const now = today == null ? new Date() : today;

  if (target.revenueTarget == null || target.dealsTarget == null) {
    const s = summary && typeof summary === "object" ? summary : null;
    let context = "";
    if (s && Number.isFinite(s.total_claimed_amount) && Number.isFinite(s.total_evidence_amount)) {
      context = `（現在の申告額 ${s.total_claimed_amount} 万円 / エビデンス額 ${s.total_evidence_amount} 万円）`;
    }
    tasks.push({
      id: "kpi",
      title: "今月のKPI目標を設定しましょう",
      description: `月間売上目標（万円）と受注件数目標を入力すると、進捗と次のアクションを表示できます。${context}`,
    });
  }

  if (list.length === 0) {
    tasks.push({
      id: "activity",
      title: "最新の商談データを追加しましょう",
      description: "商談や活動がまだありません。最新の活動を追加すると、進捗確認と次のアクション提案ができます。",
    });
  }

  for (const d of list) {
    if (d.needs_review) {
      tasks.push({
        id: `review-${d.deal_id}`,
        title: "レビューが必要な商談があります",
        description: `${d.customer_name ?? "お客様"}「${d.deal_name ?? ""}」の申告とエビデンスの差を確認してください。`,
        dealId: d.deal_id,
      });
    }
  }

  for (const d of list) {
    const age = d.last_activity_date == null ? null : daysBetween(d.last_activity_date, now);
    if (age != null && age >= STALE_ACTIVITY_DAYS) {
      tasks.push({
        id: `activity-${d.deal_id}`,
        title: "商談の活動を更新してください",
        description: `「${d.deal_name ?? d.customer_name ?? "商談"}」は最終活動から${age}日経過しています。最新の進捗を記録してください。`,
        dealId: d.deal_id,
      });
    }
  }

  return tasks;
}
