import React from "react";
import { Bell, Clock, AlertTriangle, Calendar, User, Building } from "lucide-react";

function NotificationIcon({ type }) {
  const cls = "w-4 h-4";
  switch (type) {
    case "company_deadline_tomorrow": return <Calendar className={`${cls} text-blue-400`} />;
    case "customer_deadline_overdue": return <AlertTriangle className={`${cls} text-red-400`} />;
    case "no_commitments": return <Bell className={`${cls} text-yellow-400`} />;
    case "stagnant": return <Clock className={`${cls} text-orange-400`} />;
    case "lost_candidate": return <Archive className={`${cls} text-red-500`} />;
    default: return <Bell className={`${cls} text-gray-400`} />;
  }
}

function NotificationLabel({ type }) {
  switch (type) {
    case "company_deadline_tomorrow": return "自社約束 期限明日";
    case "customer_deadline_overdue": return "お客様約束 期限超過";
    case "no_commitments": return "約束なし";
    case "stagnant": return "停滞";
    case "lost_candidate": return "失注候補";
    default: return type;
  }
}

export default function NotificationsPanel({ summary }) {
  const notifications = summary?.notifications || [];

  return (
    <div className="max-w-3xl mx-auto p-6 space-y-4">
      <h2 className="text-lg font-semibold text-gray-200">
        通知
        {notifications.length > 0 && (
          <span className="ml-2 text-sm font-normal text-gray-500">
            ({notifications.length}件)
          </span>
        )}
      </h2>

      {notifications.length === 0 ? (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-8 text-center">
          <Bell className="w-8 h-8 text-gray-700 mx-auto mb-3" />
          <p className="text-gray-500">通知はありません</p>
          <p className="text-xs text-gray-600 mt-1">すべての商談が順調です</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((n, i) => (
            <div
              key={i}
              className="bg-gray-900 rounded-xl border border-gray-800 p-4 flex items-start gap-4 hover:bg-gray-800/50 transition"
            >
              <NotificationIcon type={n.notification_type} />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs px-2 py-0.5 rounded-full bg-gray-800 text-gray-400 font-medium">
                    <NotificationLabel type={n.notification_type} />
                  </span>
                  <span className="text-sm font-medium text-gray-300 truncate">{n.deal_name}</span>
                  <span className="text-xs text-gray-600 font-mono">{n.deal_id}</span>
                </div>
                <p className="text-sm text-gray-400">{n.message}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
