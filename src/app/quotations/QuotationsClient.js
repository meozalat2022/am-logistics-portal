
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Search,
  Plus,
  FileText,
  RefreshCw,
  Loader2,
  Eye,
  Building2,
  Home
} from "lucide-react";

export default function QuotationsClient() {
  const [quotations, setQuotations] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 20,
    total: 0,
    totalPages: 0,
  });

  async function fetchQuotations(page = 1) {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pagination.pageSize),
      });

      if (search.trim()) params.set("search", search.trim());
      if (status !== "all") params.set("status", status);

      const response = await fetch(`/api/quotations?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load quotations.");
      }

      setQuotations(data.quotations || []);
      setPagination(data.pagination || pagination);
    } catch (err) {
      setError(err.message || "Something went wrong.");
      setQuotations([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchQuotations(1);
  }, [search, status]);

  function formatCurrency(amount, currency = "USD") {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(Number(amount || 0));
  }

  function formatDate(date) {
    if (!date) return "—";

    return new Date(date).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  function statusStyle(value) {
    const styles = {
      DRAFT: "bg-slate-100 text-slate-600",
      PENDING_APPROVAL: "bg-amber-50 text-amber-700",
      APPROVED: "bg-blue-50 text-blue-700",
      ISSUED: "bg-indigo-50 text-indigo-700",
      ACCEPTED: "bg-green-50 text-green-700",
      REJECTED: "bg-red-50 text-red-700",
      EXPIRED: "bg-orange-50 text-orange-700",
      SUPERSEDED: "bg-purple-50 text-purple-700",
      CANCELLED: "bg-slate-100 text-slate-500",
    };

    return styles[value] || "bg-slate-100 text-slate-600";
  }

  const draftCount = quotations.filter(
    (quotation) => quotation.status === "DRAFT"
  ).length;

  const issuedCount = quotations.filter(
    (quotation) => quotation.status === "ISSUED"
  ).length;

  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <main className="mx-auto max-w-[1500px] p-5 md:p-8">
       <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
  <div>
    <p className="mb-1 text-sm font-medium text-slate-400">
      Commercial / Quotations
    </p>

    <h1 className="text-2xl font-bold text-[#062F5B] md:text-3xl">
      Quotations
    </h1>

    <p className="mt-2 text-sm text-slate-500">
      Create, manage, and track customer quotations.
    </p>
  </div>

  <div className="flex flex-wrap items-center gap-3">
    <Link
      href="/"
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-[#062F5B] transition hover:bg-slate-50"
    >
      <Home size={18} />
      Home
    </Link>

    <Link
      href="/quotations/new"
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#062F5B] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0a427b]"
    >
      <Plus size={18} />
      New Quotation
    </Link>
  </div>
</div>

        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <SummaryCard
            title="Total Quotations"
            value={pagination.total}
            icon={<FileText size={20} />}
          />

          <SummaryCard
            title="Drafts"
            value={draftCount}
            icon={<FileText size={20} />}
          />

          <SummaryCard
            title="Issued Quotations"
            value={issuedCount}
            icon={<FileText size={20} />}
          />
        </div>

        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 md:flex-row md:items-center">
            <div>
              <h2 className="font-bold text-slate-800">
                All Quotations
              </h2>

              <p className="mt-1 text-xs text-slate-400">
                Quotation records and commercial details
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  type="text"
                  placeholder="Search reference or customer..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-[#062F5B] sm:w-72"
                />
              </div>

              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-[#062F5B]"
              >
                <option value="all">All Statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="PENDING_APPROVAL">Pending Approval</option>
                <option value="APPROVED">Approved</option>
                <option value="ISSUED">Issued</option>
                <option value="ACCEPTED">Accepted</option>
                <option value="REJECTED">Rejected</option>
                <option value="EXPIRED">Expired</option>
                <option value="SUPERSEDED">Superseded</option>
                <option value="CANCELLED">Cancelled</option>
              </select>

              <button
                type="button"
                onClick={() => fetchQuotations(pagination.page)}
                disabled={loading}
                title="Refresh quotations"
                className="flex items-center justify-center rounded-lg border border-slate-200 px-3 py-2.5 text-slate-500 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw
                  size={17}
                  className={loading ? "animate-spin" : ""}
                />
              </button>
            </div>
          </div>

          {error && (
            <div className="m-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-400">
              <Loader2 size={20} className="animate-spin" />
              Loading quotations...
            </div>
          ) : quotations.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
                <FileText size={26} />
              </div>

              <h3 className="font-semibold text-slate-700">
                No quotations found
              </h3>

              <p className="mt-2 max-w-sm text-sm text-slate-400">
                {search || status !== "all"
                  ? "Try changing your search or filters."
                  : "Create your first quotation to get started."}
              </p>

              {!search && status === "all" && (
                <Link
                  href="/quotations/new"
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#062F5B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0a427b]"
                >
                  <Plus size={16} />
                  Create Quotation
                </Link>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-4 font-semibold">Reference</th>
                    <th className="px-5 py-4 font-semibold">Customer</th>
                    <th className="px-5 py-4 font-semibold">Created</th>
                    <th className="px-5 py-4 font-semibold">Total Amount</th>
                    <th className="px-5 py-4 font-semibold">Gross Profit</th>
                    <th className="px-5 py-4 font-semibold">GP Margin</th>
                    <th className="px-5 py-4 font-semibold">Status</th>
                    <th className="px-5 py-4 font-semibold">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {quotations.map((quotation) => (
                    <tr
                      key={quotation.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-5 py-4">
                        <span className="font-mono text-xs font-semibold text-[#062F5B]">
                          {quotation.reference}
                        </span>
                        {quotation.revisionNumber > 1 && (
                          <span className="ml-2 text-xs text-slate-400">
                            Rev. {quotation.revisionNumber}
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <Building2 size={16} className="text-slate-400" />
                          <div>
                            <p className="text-sm font-semibold text-slate-700">
                              {quotation.company?.companyName ||
                                quotation.customerNameSnapshot ||
                                "Unknown customer"}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {quotation.company?.companyCode || "—"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-500">
                        {formatDate(quotation.createdAt)}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-sm font-semibold text-slate-700">
                        {formatCurrency(
                          quotation.totalAmount,
                          quotation.calculationCurrency
                        )}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                        {formatCurrency(
                          quotation.grossProfitBase,
                          quotation.calculationCurrency
                        )}
                      </td>

                      <td className="whitespace-nowrap px-5 py-4 text-sm font-semibold text-slate-700">
                        {Number(quotation.grossProfitMargin || 0).toFixed(2)}%
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold ${statusStyle(
                            quotation.status
                          )}`}
                        >
                          {quotation.status.replaceAll("_", " ")}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-5 py-4">
                        <Link
                          href={`/quotations/${quotation.id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#062F5B] hover:text-[#F97808]"
                        >
                          <Eye size={15} />
                          View Details
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex flex-col justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
            <p className="text-xs text-slate-400">
              Showing {quotations.length} of {pagination.total} quotations
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.page <= 1 || loading}
                onClick={() => fetchQuotations(pagination.page - 1)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              <span className="text-xs text-slate-500">
                Page {pagination.page} of {Math.max(pagination.totalPages, 1)}
              </span>

              <button
                type="button"
                disabled={
                  pagination.page >= pagination.totalPages || loading
                }
                onClick={() => fetchQuotations(pagination.page + 1)}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

function SummaryCard({ title, value, icon }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-slate-500">{title}</p>
        <div className="rounded-xl bg-blue-50 p-2.5 text-[#062F5B]">
          {icon}
        </div>
      </div>

      <p className="text-2xl font-bold text-[#062F5B]">{value}</p>
    </div>
  );
}
