
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  Clock,
  Edit,
  Filter,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Home,
  Search,
  X,
} from "lucide-react";
import Link from "next/link";

const ACTIVITY_TYPES = [
  { value: "VISIT", label: "Customer Visit" },
  { value: "CALL", label: "Phone Call" },
  { value: "EMAIL", label: "Email" },
  { value: "MEETING", label: "Meeting" },
  { value: "FOLLOW_UP", label: "Follow-up" },
];

const ACTIVITY_STATUSES = [
  { value: "OPEN", label: "Open" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];

const emptyForm = {
  customerId: "",
  contactId: "",
  activityType: "CALL",
  subject: "",
  activityDate: new Date().toISOString().slice(0, 16),
  notes: "",
  outcome: "",
  nextFollowUpAt: "",
  status: "OPEN",
};

const statusStyles = {
  OPEN: "bg-blue-50 text-blue-700",
  COMPLETED: "bg-green-50 text-green-700",
  CANCELLED: "bg-slate-100 text-slate-500",
};

function formatDate(value, includeTime = false) {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    ...(includeTime
      ? { hour: "2-digit", minute: "2-digit" }
      : {}),
  });
}

function getTypeLabel(value) {
  return ACTIVITY_TYPES.find((item) => item.value === value)?.label || value;
}


function getFollowUpStatus(value, now = new Date()) {
  if (!value) return "NONE";

  const followUpDate = new Date(value);

  if (followUpDate < now) {
    return "OVERDUE";
  }

  const todayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );

  const tomorrow = new Date(todayStart);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (followUpDate < tomorrow) {
    return "DUE_TODAY";
  }

  const nextWeek = new Date(todayStart);
  nextWeek.setDate(nextWeek.getDate() + 7);

  if (followUpDate < nextWeek) {
    return "UPCOMING";
  }

  return "FUTURE";
}

const followUpStyles = {
  OVERDUE: "bg-red-50 text-red-700 border-red-200",
  DUE_TODAY: "bg-orange-50 text-orange-700 border-orange-200",
  UPCOMING: "bg-blue-50 text-blue-700 border-blue-200",
  FUTURE: "bg-slate-50 text-slate-600 border-slate-200",
};

function Field({ label, children, required = false }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-semibold text-slate-600">
        {label} {required && <span className="text-red-500">*</span>}
      </span>
      {children}
    </label>
  );
}

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-700 outline-none transition focus:border-[#062F5B] focus:ring-2 focus:ring-blue-100";

export default function CRMActivitiesClient({ userRole }) {
  const isAdmin = userRole === "SUPER_ADMIN";

  const [activities, setActivities] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [contacts, setContacts] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [followUpFilter, setFollowUpFilter] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingActivity, setEditingActivity] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const loadActivities = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();

      if (search.trim()) params.set("search", search.trim());
      if (typeFilter) params.set("activityType", typeFilter);
      if (statusFilter) params.set("status", statusFilter);

      const response = await fetch(
        `/api/crm-activities?${params.toString()}`
      );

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
  }, [search, typeFilter, statusFilter]);

  async function loadCustomers() {
    try {
      const response = await fetch("/api/customers?status=active");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load customers");
      }

      setCustomers(data.customers || []);
    } catch (err) {
      setError(err.message || "Unable to load customers");
    }
  }

  async function loadContacts(customerId) {
    if (!customerId) {
      setContacts([]);
      return;
    }

    try {
      const response = await fetch(`/api/customers/${customerId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load customer contacts");
      }

      setContacts(
        (data.customer?.contacts || []).filter((contact) => contact.isActive)
      );
    } catch (err) {
      setError(err.message || "Unable to load customer contacts");
      setContacts([]);
    }
  }

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  useEffect(() => {
    loadCustomers();
  }, []);

  function openCreateForm() {
    setEditingActivity(null);
    setForm({ ...emptyForm, activityDate: new Date().toISOString().slice(0, 16) });
    setContacts([]);
    setError("");
    setMessage("");
    setShowForm(true);
  }

  async function openEditForm(activity) {
    setEditingActivity(activity);
    setError("");
    setMessage("");

    const nextForm = {
      customerId: activity.customerId,
      contactId: activity.contactId || "",
      activityType: activity.activityType,
      subject: activity.subject || "",
      activityDate: activity.activityDate
        ? new Date(activity.activityDate).toISOString().slice(0, 16)
        : "",
      notes: activity.notes || "",
      outcome: activity.outcome || "",
      nextFollowUpAt: activity.nextFollowUpAt
        ? new Date(activity.nextFollowUpAt).toISOString().slice(0, 16)
        : "",
      status: activity.status,
    };

    setForm(nextForm);
    setShowForm(true);
    await loadContacts(activity.customerId);
  }

  function updateField(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleCustomerChange(customerId) {
    setForm((current) => ({
      ...current,
      customerId,
      contactId: "",
    }));

    await loadContacts(customerId);
  }

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setMessage("");

      const payload = {
        ...form,
        contactId: form.contactId || null,
        nextFollowUpAt: form.nextFollowUpAt || null,
      };

      const response = await fetch(
        editingActivity
          ? `/api/crm-activities/${editingActivity.id}`
          : "/api/crm-activities",
        {
          method: editingActivity ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save activity");
      }

      setMessage(
        editingActivity
          ? "Activity updated successfully."
          : "Activity created successfully."
      );

      setShowForm(false);
      setEditingActivity(null);
      setForm(emptyForm);

      await loadActivities();
    } catch (err) {
      setError(err.message || "Unable to save activity");
    } finally {
      setSaving(false);
    }
  }

  const summary = useMemo(() => {
    const now = new Date();

    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );

    const tomorrow = new Date(todayStart);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const openActivities = activities.filter(
      (item) => item.status === "OPEN"
    );

    const overdue = openActivities.filter(
      (item) =>
        item.nextFollowUpAt &&
        new Date(item.nextFollowUpAt) < now
    );

    const dueToday = openActivities.filter((item) => {
      if (!item.nextFollowUpAt) return false;

      const date = new Date(item.nextFollowUpAt);
      return date >= now && date < tomorrow;
    });

    return {
      total: activities.length,
      open: openActivities.length,
      completed: activities.filter(
        (item) => item.status === "COMPLETED"
      ).length,
      overdue: overdue.length,
      dueToday: dueToday.length,
    };
  }, [activities]);

  const displayedActivities = activities.filter((activity) => {
    if (!followUpFilter) return true;

    const followUpStatus =
      activity.status === "OPEN"
        ? getFollowUpStatus(activity.nextFollowUpAt)
        : activity.nextFollowUpAt
          ? "FUTURE"
          : "NONE";

    return followUpStatus === followUpFilter;
  });

  return (
    <main className="min-h-screen bg-[#f5f7fa]">
      <div className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
              CRM Workspace
            </p>
            <h1 className="text-2xl font-bold text-[#062F5B] md:text-3xl">
              CRM Activities
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Record customer visits, calls, emails, meetings and follow-ups.
            </p>
            {isAdmin && (
              <p className="mt-1 text-xs text-slate-400">
                Super Admin view — activities across all Sales Executives.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-[#062F5B] transition hover:bg-slate-50"
            >
              <Home size={17} />
              Home
            </Link>

            <button
              onClick={openCreateForm}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#062F5B] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0a427b]"
            >
              <Plus size={17} />
              Log Activity
            </button>
          </div>
        </div>

        {message && (
          <div className="rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {message}
          </div>
        )}

        {error && !showForm && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard title="Activities Shown" value={summary.total} icon={<Activity size={19} />} />
          <SummaryCard title="Open Activities" value={summary.open} icon={<Clock size={19} />} />
          <SummaryCard title="Completed" value={summary.completed} icon={<CheckCircle2 size={19} />} />
          <SummaryCard
            title="Overdue Follow-ups"
            value={summary.overdue}
            icon={<CalendarDays size={19} />}
          />

          <SummaryCard
            title="Due Today"
            value={summary.dueToday}
            icon={<Clock size={19} />}
          />
        </div>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
            <div className="relative min-w-0 flex-1">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search subject, customer, contact or notes..."
                className={`${inputClass} pl-10`}
              />
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <select
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value)}
                className={inputClass}
              >
                <option value="">All activity types</option>
                {ACTIVITY_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className={inputClass}
              >
                <option value="">All statuses</option>
                {ACTIVITY_STATUSES.map((status) => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
                ))}
              </select>

              <select
                value={followUpFilter}
                onChange={(event) => setFollowUpFilter(event.target.value)}
                className={inputClass}
              >
                <option value="">All follow-ups</option>
                <option value="OVERDUE">Overdue</option>
                <option value="DUE_TODAY">Due Today</option>
                <option value="UPCOMING">Upcoming (7 days)</option>
                <option value="FUTURE">Later</option>
                <option value="NONE">No Follow-up</option>
              </select>

              <button
                onClick={loadActivities}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                <RefreshCw size={16} />
                Refresh
              </button>
            </div>
          </div>

          {loading ? (
            <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-400">
              <Loader2 size={20} className="animate-spin" />
              Loading activities...
            </div>
          ) : displayedActivities.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
              <div className="mb-4 rounded-2xl bg-blue-50 p-4 text-[#062F5B]">
                <MessageSquare size={27} />
              </div>
              <h3 className="font-semibold text-slate-700">
                No activities found
              </h3>
              <p className="mt-2 max-w-md text-sm text-slate-400">
                Log your first customer interaction or adjust the search filters.
              </p>
              <button
                onClick={openCreateForm}
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#062F5B] px-4 py-2.5 text-sm font-semibold text-white"
              >
                <Plus size={16} />
                Log Activity
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-4 font-semibold">Activity</th>
                    <th className="px-5 py-4 font-semibold">Customer / Contact</th>
                    {isAdmin && <th className="px-5 py-4 font-semibold">Created By</th>}
                    <th className="px-5 py-4 font-semibold">Activity Date</th>
                    <th className="px-5 py-4 font-semibold">Next Follow-up</th>
                    <th className="px-5 py-4 font-semibold">Status</th>
                    <th className="px-5 py-4 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {displayedActivities.map((activity) => (
                    <tr key={activity.id} className="align-top hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <p className="text-sm font-semibold text-slate-800">
                          {activity.subject}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {getTypeLabel(activity.activityType)}
                        </p>
                        {activity.outcome && (
                          <p className="mt-2 max-w-xs text-xs leading-5 text-slate-500">
                            Outcome: {activity.outcome}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-sm font-medium text-[#062F5B]">
                          {activity.customer?.companyName || "—"}
                        </p>
                        <p className="mt-1 text-xs text-slate-400">
                          {activity.contact?.fullName || "No contact selected"}
                        </p>
                      </td>
                      {isAdmin && (
                        <td className="px-5 py-4 text-xs text-slate-600">
                          {activity.createdBy?.name || activity.createdBy?.email || "—"}
                        </td>
                      )}
                      <td className="px-5 py-4 text-xs text-slate-600">
                        {formatDate(activity.activityDate, true)}
                      </td>


                      <td className="px-5 py-4">
                        {activity.nextFollowUpAt ? (
                          <div className="space-y-2">
                            <p className="text-xs text-slate-600">
                              {formatDate(activity.nextFollowUpAt, true)}
                            </p>

                            {activity.status === "OPEN" && (() => {
                              const followUpStatus = getFollowUpStatus(
                                activity.nextFollowUpAt
                              );

                              const labels = {
                                OVERDUE: "OVERDUE",
                                DUE_TODAY: "DUE TODAY",
                                UPCOMING: "UPCOMING",
                                FUTURE: "SCHEDULED",
                              };

                              return (
                                <span
                                  className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-bold ${followUpStyles[followUpStatus]
                                    }`}
                                >
                                  {labels[followUpStatus]}
                                </span>
                              );
                            })()}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">
                            No follow-up
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyles[activity.status] || statusStyles.OPEN}`}>
                          {activity.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() => openEditForm(activity)}
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-[#062F5B] hover:text-[#062F5B]"
                        >
                          <Edit size={14} />
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
            <div className="my-auto w-full max-w-3xl rounded-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
                <div>
                  <h2 className="text-lg font-bold text-[#062F5B]">
                    {editingActivity ? "Edit CRM Activity" : "Log Customer Activity"}
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Record the interaction and any agreed next action.
                  </p>
                </div>
                <button
                  onClick={() => setShowForm(false)}
                  disabled={saving}
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5 p-6">
                {error && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <Field label="Customer" required>
                    <select
                      required
                      value={form.customerId}
                      onChange={(event) => handleCustomerChange(event.target.value)}
                      className={inputClass}
                    >
                      <option value="">Select customer</option>
                      {customers.map((customer) => (
                        <option key={customer.id} value={customer.id}>
                          {customer.companyName}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Contact Person">
                    <select
                      value={form.contactId}
                      onChange={(event) => updateField("contactId", event.target.value)}
                      disabled={!form.customerId}
                      className={inputClass}
                    >
                      <option value="">No specific contact</option>
                      {contacts.map((contact) => (
                        <option key={contact.id} value={contact.id}>
                          {contact.fullName}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Activity Type" required>
                    <select
                      required
                      value={form.activityType}
                      onChange={(event) => updateField("activityType", event.target.value)}
                      className={inputClass}
                    >
                      {ACTIVITY_TYPES.map((type) => (
                        <option key={type.value} value={type.value}>
                          {type.label}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Activity Date & Time" required>
                    <input
                      required
                      type="datetime-local"
                      value={form.activityDate}
                      onChange={(event) => updateField("activityDate", event.target.value)}
                      className={inputClass}
                    />
                  </Field>

                  <div className="md:col-span-2">
                    <Field label="Subject / Purpose" required>
                      <input
                        required
                        maxLength={180}
                        value={form.subject}
                        onChange={(event) => updateField("subject", event.target.value)}
                        placeholder="e.g. Discussed upcoming import requirements"
                        className={inputClass}
                      />
                    </Field>
                  </div>

                  <div className="md:col-span-2">
                    <Field label="Notes">
                      <textarea
                        rows={3}
                        value={form.notes}
                        onChange={(event) => updateField("notes", event.target.value)}
                        placeholder="What was discussed?"
                        className={inputClass}
                      />
                    </Field>
                  </div>

                  <div className="md:col-span-2">
                    <Field label="Outcome">
                      <textarea
                        rows={2}
                        value={form.outcome}
                        onChange={(event) => updateField("outcome", event.target.value)}
                        placeholder="What was agreed or achieved?"
                        className={inputClass}
                      />
                    </Field>
                  </div>

                  <Field label="Next Follow-up Date">
                    <input
                      type="datetime-local"
                      value={form.nextFollowUpAt}
                      onChange={(event) => updateField("nextFollowUpAt", event.target.value)}
                      className={inputClass}
                    />
                  </Field>

                  <Field label="Activity Status">
                    <select
                      value={form.status}
                      onChange={(event) => updateField("status", event.target.value)}
                      className={inputClass}
                    >
                      {ACTIVITY_STATUSES.map((status) => (
                        <option key={status.value} value={status.value}>
                          {status.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-5 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    disabled={saving}
                    className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#062F5B] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0a427b] disabled:opacity-60"
                  >
                    {saving && <Loader2 size={16} className="animate-spin" />}
                    {saving ? "Saving..." : editingActivity ? "Save Changes" : "Save Activity"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

function SummaryCard({ title, value, icon }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{title}</p>
        <div className="rounded-xl bg-blue-50 p-2.5 text-[#062F5B]">
          {icon}
        </div>
      </div>
      <p className="mt-4 text-2xl font-bold text-[#062F5B]">{value}</p>
    </div>
  );
}
