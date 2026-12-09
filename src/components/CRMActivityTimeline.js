
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  CalendarDays,
  Clock,
  Loader2,
  MessageSquare,
  RefreshCw,
  User,
} from "lucide-react";

const typeLabels = {
  VISIT: "Customer Visit",
  CALL: "Phone Call",
  EMAIL: "Email",
  MEETING: "Meeting",
  FOLLOW_UP: "Follow-up",
};

const statusStyles = {
  OPEN: "bg-blue-50 text-blue-700",
  COMPLETED: "bg-green-50 text-green-700",
  CANCELLED: "bg-slate-100 text-slate-500",
};

function formatDate(value, includeTime = true) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

export default function CRMActivityTimeline({ customerId }) {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadActivities = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(
        `/api/crm-activities?customerId=${encodeURIComponent(customerId)}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load customer activities");
      }

      setActivities(data.activities || []);
    } catch (err) {
      setError(err.message || "Unable to load customer activities");
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  return (
    <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-blue-50 p-2.5 text-[#062F5B]">
            <Activity size={20} />
          </div>
          <div>
            <h2 className="font-bold text-slate-800">CRM Activity Timeline</h2>
            <p className="mt-1 text-xs text-slate-400">
              Customer interactions and follow-up history
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadActivities}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw size={14} />
            Refresh
          </button>

          <Link
            href="/activities"
            className="inline-flex items-center gap-2 rounded-lg bg-[#062F5B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0a427b]"
          >
            <Activity size={14} />
            CRM Workspace
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-36 items-center justify-center gap-3 text-sm text-slate-400">
          <Loader2 size={19} className="animate-spin" />
          Loading activity history...
        </div>
      ) : error ? (
        <div className="p-6">
          <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </p>
        </div>
      ) : activities.length === 0 ? (
        <div className="flex min-h-44 flex-col items-center justify-center px-5 text-center">
          <MessageSquare size={28} className="mb-3 text-slate-300" />
          <h3 className="font-semibold text-slate-700">
            No CRM activities recorded
          </h3>
          <p className="mt-2 max-w-md text-sm text-slate-400">
            Customer visits, calls, emails, meetings and follow-ups will appear here.
          </p>
          <Link
            href="/activities"
            className="mt-4 text-sm font-semibold text-[#062F5B] hover:underline"
          >
            Open CRM Activities
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {activities.map((item) => (
            <div key={item.id} className="flex gap-4 p-5">
              <div className="mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#062F5B]">
                <Activity size={17} />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-800">
                        {item.subject}
                      </h3>
                      <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600">
                        {typeLabels[item.activityType] || item.activityType}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-slate-400">
                      {item.contact?.fullName || "No specific contact"}
                    </p>
                  </div>

                  <span
                    className={`w-fit rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                      statusStyles[item.status] || statusStyles.OPEN
                    }`}
                  >
                    {item.status}
                  </span>
                </div>

                {item.notes && (
                  <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                    {item.notes}
                  </p>
                )}

                {item.outcome && (
                  <div className="mt-3 rounded-lg bg-slate-50 p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Outcome
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-600">
                      {item.outcome}
                    </p>
                  </div>
                )}

                <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <CalendarDays size={13} />
                    {formatDate(item.activityDate)}
                  </span>

                  {item.nextFollowUpAt && (
                    <span className="inline-flex items-center gap-1.5 text-orange-600">
                      <Clock size={13} />
                      Follow-up: {formatDate(item.nextFollowUpAt)}
                    </span>
                  )}

                  {item.createdBy && (
                    <span className="inline-flex items-center gap-1.5">
                      <User size={13} />
                      {item.createdBy.name || item.createdBy.email || "Employee"}
                    </span>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
