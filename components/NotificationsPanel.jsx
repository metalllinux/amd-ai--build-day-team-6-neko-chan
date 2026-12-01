"use client";

import React, { useState, useEffect } from "react";
import { Bell, Clock, AlertTriangle, Calendar, Archive } from "lucide-react";

function NotifIcon({ type }) {
  const cls = "h-4 w-4";
  switch (type) {
    case "company_deadline_tomorrow": return <Calendar className={`${cls} text-[var(--navy)]`} aria-hidden="true" />;
    case "customer_deadline_overdue": return <AlertTriangle className={`${cls} text-[var(--danger)]`} aria-hidden="true" />;
    case "no_commitments": return <Bell className={`${cls} text-[var(--warning)]`} aria-hidden="true" />;
    case "stagnant": return <Clock className={`${cls} text-[var(--danger)]`} aria-hidden="true" />;
    case "lost_candidate": return <Archive className={`${cls} text-[var(--danger)]`} aria-hidden="true" />;
    default: return <Bell className={`${cls} text-[var(--muted)]`} aria-hidden="true" />;
  }
}

function NotifLabel({ type }) {
  const labels = { company_deadline_tomorrow: "自社約束 期限明日", customer_deadline_overdue: "お客様約束 期限超過", no_commitments: "約束なし", stagnant: "停滞", lost_candidate: "失注候補" };
  return labels[type] || type;
}

export default function NotificationsPanel({ summary }) {
  const notifications = summary?.notifications || [];

  return (
    <div className="mx-auto max-w-4xl p-4 sm:p-6 lg:p-8">
      <div className="mb-5">
        <h2 className="text-xl font-semibold tracking-tight text-[var(--ink)]">
          通知{notifications.length > 0 && <span className="ml-2 text-sm font-normal tabular-nums text-[var(--muted)]">({notifications.length}件)</span>}
        </h2>
        <p className="mt-1 text-sm text-[var(--muted)]">期限超過、停滞、失注候補などの対応が必要な商談です。</p>
      </div>
      {notifications.length === 0 ? (
        <div className="rounded-md border border-[var(--line)] bg-[var(--surface)] p-8 text-center">
          <Bell className="mx-auto mb-3 h-7 w-7 text-[var(--line-strong)]" aria-hidden="true" />
          <p className="text-sm text-[var(--muted)]">通知はありません</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {notifications.map((n, i) => (
            <li key={i} className="flex items-start gap-3 rounded-md border border-[var(--line)] bg-[var(--surface)] p-4 transition-colors hover:border-[var(--line-strong)]">
              <NotifIcon type={n.type} />
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className="rounded border border-[var(--line)] bg-[var(--surface-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--muted)]"><NotifLabel type={n.type} /></span>
                  <span className="truncate text-sm font-medium text-[var(--ink)]">{n.deal_name}</span>
                  <span className="font-mono text-xs text-[var(--muted)]">{n.deal_id}</span>
                </div>
                <p className="text-sm leading-relaxed text-[var(--muted)]">{n.message}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
