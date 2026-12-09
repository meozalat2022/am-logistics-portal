
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  CalendarClock,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  RefreshCw,
  ArrowRight,
} from "lucide-react";

const activityLabels = {
  VISIT: "Customer Visit",
  CALL: "Phone Call",
  EMAIL: "Email",
  MEETING: "Meeting",
  FOLLOW_UP: "Follow-up",
};

function getDateRanges() {
  const now = new Date();
  const todayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );
  const tomorrow = new Date(todayStart);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const nextWeek = new Date(todayStart);
  nextWeek.setDate(nextWeek.getDate() + 7);

  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  return { now, todayStart, tomorrow, nextWeek, monthStart };
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function MetricCard({ title, value, description, icon: Icon, color }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${color}`}>
          <Icon size={20} />
        </div>
      </div>

      <h3 className="mt-4 text-3xl font-bold tracking-tight text-slate-800">
        {value}
      </h3>

      <p className="mt-2 text-xs text-slate-400">{description}</p>
    </div>
  );
}

export default function CRMDashboard({ userRole }) {
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadActivities = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/crm-activities");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load CRM activities");
      }

      setActivities(data.activities || []);
    } catch (err) {
      setError(err.message || "Unable to load CRM activities");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

const { now, todayStart, tomorrow, nextWeek, monthStart } = getDateRanges();
  const openActivities = activities.filter(
    (item) => item.status === "OPEN"
  );

const dueToday = openActivities.filter((item) => {
  if (!item.nextFollowUpAt) return false;

  const date = new Date(item.nextFollowUpAt);
  return date >= now && date < tomorrow;
});

const overdue = openActivities.filter((item) => {
  if (!item.nextFollowUpAt) return false;

  return new Date(item.nextFollowUpAt) < now;
});

  const upcoming = openActivities.filter((item) => {
    if (!item.nextFollowUpAt) return false;
    const date = new Date(item.nextFollowUpAt);
    return date >= tomorrow && date < nextWeek;
  });

  const completedThisMonth = activities.filter((item) => {
    return (
      item.status === "COMPLETED" &&
      new Date(item.activityDate) >= monthStart
    );
  });

  const recentActivities = [...activities]
    .sort(
      (a, b) =>
        new Date(b.activityDate) - new Date(a.activityDate)
    )
    .slice(0, 6);

  const employeeSummary = {};

  activities.forEach((item) => {
    const name =
      item.createdBy?.name ||
      item.createdBy?.email ||
      "Unknown Employee";

    if (!employeeSummary[name]) {
      employeeSummary[name] = {
        total: 0,
        open: 0,
        completed: 0,
      };
    }

    employeeSummary[name].total += 1;

    if (item.status === "OPEN") {
      employeeSummary[name].open += 1;
    }

    if (item.status === "COMPLETED") {
      employeeSummary[name].completed += 1;
    }
  });

  const isSuperAdmin = userRole === "SUPER_ADMIN";

  return (
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-lg font-bold text-[#062F5B]">
            CRM Performance
          </h3>
          <p className="mt-1 text-sm text-slate-500">
            Customer interactions and follow-up management
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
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
            className="inline-flex items-center gap-2 rounded-lg bg-[#062F5B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0a427b]"
          >
            CRM Workspace
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          title="Open Activities"
          value={loading ? "—" : openActivities.length}
          description="Activities requiring action"
          icon={Activity}
          color="bg-blue-50 text-blue-700"
        />

        <MetricCard
          title="Follow-ups Due Today"
          value={loading ? "—" : dueToday.length}
          description="Scheduled for today"
          icon={CalendarClock}
          color="bg-orange-50 text-orange-600"
        />

        <MetricCard
          title="Overdue Follow-ups"
          value={loading ? "—" : overdue.length}
          description="Past their scheduled date"
          icon={AlertTriangle}
          color="bg-red-50 text-red-600"
        />

        <MetricCard
          title="Upcoming Follow-ups"
          value={loading ? "—" : upcoming.length}
          description="Scheduled within the next 7 days"
          icon={Clock3}
          color="bg-violet-50 text-violet-700"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm xl:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-800">
                Recent Customer Activities
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Latest recorded interactions
              </p>
            </div>

            <Link
              href="/activities"
              className="text-xs font-semibold text-[#F97808] hover:underline"
            >
              View All
            </Link>
          </div>

          {loading ? (
            <p className="py-8 text-center text-sm text-slate-400">
              Loading activities...
            </p>
          ) : recentActivities.length === 0 ? (
            <div className="py-8 text-center">
              <Activity className="mx-auto mb-3 text-slate-300" size={30} />
              <p className="text-sm font-medium text-slate-600">
                No activities recorded yet
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Start logging customer interactions in your CRM workspace.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentActivities.map((item) => (
                <div key={item.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-col justify-between gap-2 sm:flex-row">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        {item.subject}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {item.customer?.companyName || "Customer"}
                        {" · "}
                        {activityLabels[item.activityType] || item.activityType}
                      </p>
                    </div>

                    <span className="text-xs text-slate-400">
                      {formatDate(item.activityDate)}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap justify-between gap-2">
                    <span className="text-xs text-slate-400">
                      {isSuperAdmin
                        ? item.createdBy?.name || item.createdBy?.email || "Employee"
                        : item.contact?.fullName || "No specific contact"}
                    </span>

                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                        item.status === "COMPLETED"
                          ? "bg-green-50 text-green-700"
                          : item.status === "CANCELLED"
                            ? "bg-slate-100 text-slate-500"
                            : "bg-blue-50 text-blue-700"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5">
            <h3 className="font-bold text-slate-800">
              Completed This Month
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Activities marked completed
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-50 text-green-600">
              <CheckCircle2 size={24} />
            </div>
            <div>
              <p className="text-3xl font-bold text-slate-800">
                {loading ? "—" : completedThisMonth.length}
              </p>
              <p className="text-xs text-slate-400">
                Completed activities
              </p>
            </div>
          </div>

          <div className="mt-6 border-t border-slate-100 pt-4">
            <p className="text-xs leading-5 text-slate-500">
              Keep customer interactions updated and record the outcome of
              each activity to maintain an accurate CRM history.
            </p>
          </div>
        </section>
      </div>

      {isSuperAdmin && (
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5">
            <h3 className="font-bold text-slate-800">
              Sales Team Activity Summary
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              CRM activities grouped by employee
            </p>
          </div>

          {loading ? (
            <p className="py-5 text-sm text-slate-400">
              Loading team summary...
            </p>
          ) : Object.keys(employeeSummary).length === 0 ? (
            <p className="py-5 text-sm text-slate-400">
              No employee activities recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[500px] text-left">
                <thead>
                  <tr className="border-b border-slate-100 text-xs text-slate-400">
                    <th className="pb-3 font-semibold">Employee</th>
                    <th className="pb-3 font-semibold">Total Activities</th>
                    <th className="pb-3 font-semibold">Open</th>
                    <th className="pb-3 font-semibold">Completed</th>
                  </tr>
                </thead>

                <tbody>
                  {Object.entries(employeeSummary).map(([name, stats]) => (
                    <tr key={name} className="border-b border-slate-50 last:border-0">
                      <td className="py-3 text-sm font-semibold text-slate-700">
                        {name}
                      </td>
                      <td className="py-3 text-sm text-slate-600">
                        {stats.total}
                      </td>
                      <td className="py-3 text-sm text-blue-700">
                        {stats.open}
                      </td>
                      <td className="py-3 text-sm text-green-700">
                        {stats.completed}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </section>
  );
}
