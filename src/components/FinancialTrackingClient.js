
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Home } from "lucide-react";

const OPERATION_STATUSES = [
  "OPEN",
  "IN_PROGRESS",
  "COMPLETED",
  "ON_HOLD",
  "CANCELLED",
];

const COLLECTION_STATUSES = [
  "NOT_SET_UP",
  "UNPAID",
  "PARTIALLY_PAID",
  "FULLY_PAID",
  "OVERDUE",
];

const SORT_OPTIONS = [
  { value: "createdAt", label: "Date created" },
  { value: "reference", label: "Operation reference" },
  { value: "totalAmountDue", label: "Amount due" },
  { value: "totalCollected", label: "Total collected" },
  { value: "remainingBalance", label: "Remaining balance" },
  { value: "collectionPercentage", label: "Collection percentage" },
  { value: "overdueBalance", label: "Overdue balance" },
];

function formatAmount(amount, currency = "USD") {
  const value = Number(amount ?? 0);

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

function formatStatus(status) {
  return String(status || "")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getCollectionStatusStyle(status) {
  const styles = {
    NOT_SET_UP: "bg-gray-100 text-gray-700",
    UNPAID: "bg-red-100 text-red-700",
    PARTIALLY_PAID: "bg-amber-100 text-amber-700",
    FULLY_PAID: "bg-green-100 text-green-700",
    OVERDUE: "bg-red-100 text-red-700",
  };

  return styles[status] || "bg-gray-100 text-gray-700";
}

function getOperationStatusStyle(status) {
  const styles = {
    OPEN: "bg-blue-100 text-blue-700",
    IN_PROGRESS: "bg-indigo-100 text-indigo-700",
    COMPLETED: "bg-green-100 text-green-700",
    ON_HOLD: "bg-amber-100 text-amber-700",
    CANCELLED: "bg-gray-100 text-gray-700",
  };

  return styles[status] || "bg-gray-100 text-gray-700";
}

export default function FinancialTrackingClient() {
  const [operations, setOperations] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 25,
    total: 0,
    totalPages: 0,
  });

  const [search, setSearch] = useState("");
  const [operationStatus, setOperationStatus] = useState("");
  const [collectionStatus, setCollectionStatus] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortOrder, setSortOrder] = useState("desc");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchOperations = useCallback(async (page = 1) => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pagination.pageSize),
        sortBy,
        sortOrder,
      });

      if (search.trim()) {
        params.set("search", search.trim());
      }

      if (operationStatus) {
        params.set("operationStatus", operationStatus);
      }

      if (collectionStatus) {
        params.set("collectionStatus", collectionStatus);
      }

      const response = await fetch(
        `/api/financial-tracking?${params.toString()}`,
        { cache: "no-store" }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to load financial tracking records."
        );
      }

      setOperations(Array.isArray(data.operations) ? data.operations : []);
      setPagination(
        data.pagination || {
          page,
          pageSize: 25,
          total: 0,
          totalPages: 0,
        }
      );
    } catch (err) {
      setError(err.message || "An unexpected error occurred.");
      setOperations([]);
    } finally {
      setLoading(false);
    }
  }, [
    pagination.pageSize,
    search,
    operationStatus,
    collectionStatus,
    sortBy,
    sortOrder,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchOperations(1);
    }, 300);

    return () => clearTimeout(timer);
  }, [fetchOperations]);

  function handlePageChange(nextPage) {
    if (
      nextPage < 1 ||
      nextPage > pagination.totalPages ||
      loading
    ) {
      return;
    }

    fetchOperations(nextPage);
  }

  function handleSortChange(value) {
    setSortBy(value);
  }

  function handleSortOrderChange() {
    setSortOrder((current) => (current === "asc" ? "desc" : "asc"));
  }

  return (
   <div className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Page Header */}
     {/* Page Header */}
<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
  <div>
    <h1 className="text-2xl font-bold text-gray-900">
      Financial Tracking
    </h1>
    <p className="mt-1 text-sm text-gray-500">
      Monitor customer receivables, collections, and overdue balances
      across operations.
    </p>
  </div>

  <div className="flex flex-wrap items-center gap-3">
    <Link
      href="/"
      className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
    >
      <Home size={17} />
      Home
    </Link>

    <button
      type="button"
      onClick={() => fetchOperations(pagination.page)}
      disabled={loading}
      className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
    >
      Refresh
    </button>
  </div>
</div>

      {/* Summary */}
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <div className="text-sm text-gray-500">Operations found</div>
        <div className="mt-1 text-2xl font-bold text-gray-900">
          {pagination.total}
        </div>
        <p className="mt-1 text-xs text-gray-500">
          Based on the current filters
        </p>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-gray-200 bg-white p-4">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-gray-900">
            Search and Filters
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Search
            </label>
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Reference, customer, or title..."
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Operation Status
            </label>
            <select
              value={operationStatus}
              onChange={(event) => setOperationStatus(event.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
            >
              <option value="">All active statuses</option>
              {OPERATION_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {formatStatus(status)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Collection Status
            </label>
            <select
              value={collectionStatus}
              onChange={(event) => setCollectionStatus(event.target.value)}
              className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
            >
              <option value="">All collection statuses</option>
              {COLLECTION_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {formatStatus(status)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Sort By
            </label>
            <div className="flex gap-2">
              <select
                value={sortBy}
                onChange={(event) => handleSortChange(event.target.value)}
                className="min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleSortOrderChange}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                title="Change sort direction"
              >
                {sortOrder === "asc" ? "↑" : "↓"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Operations Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-4 py-4">
          <h2 className="font-semibold text-gray-900">
            Operation Financial Records
          </h2>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-gray-500">
            Loading financial records...
          </div>
        ) : operations.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-medium text-gray-700">
              No operations found
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Try changing your search criteria or filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[1100px] w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3">Operation</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Operation Status</th>
                  <th className="px-4 py-3 text-right">Amount Due</th>
                  <th className="px-4 py-3 text-right">Collected</th>
                  <th className="px-4 py-3 text-right">Remaining</th>
                  <th className="px-4 py-3">Collection Progress</th>
                  <th className="px-4 py-3 text-right">Overdue</th>
                  <th className="px-4 py-3">Collection Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {operations.map((operation) => {
                  const financial = operation.financialSummary;
                  const isSetUp = Boolean(operation.financialRecord);
                  const currency = financial?.currency || "USD";
                  const percentage = Math.min(
                    100,
                    Math.max(0, Number(financial?.collectionPercentage || 0))
                  );

                  return (
                    <tr
                      key={operation.id}
                      className="hover:bg-gray-50"
                    >
                      <td className="px-4 py-4">
                        <div className="font-semibold text-gray-900">
                          {operation.reference}
                        </div>
                        <div className="mt-1 max-w-[180px] truncate text-xs text-gray-500">
                          {operation.title || "No title"}
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="font-medium text-gray-800">
                          {operation.company?.companyName || "—"}
                        </div>
                        <div className="mt-1 text-xs text-gray-500">
                          {operation.company?.companyCode || ""}
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${getOperationStatusStyle(operation.status)}`}
                        >
                          {formatStatus(operation.status)}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-right font-medium text-gray-800">
                        {isSetUp
                          ? formatAmount(financial?.totalAmountDue, currency)
                          : "—"}
                      </td>

                      <td className="px-4 py-4 text-right text-green-700">
                        {isSetUp
                          ? formatAmount(financial?.totalCollected, currency)
                          : "—"}
                      </td>

                      <td className="px-4 py-4 text-right font-medium text-gray-800">
                        {isSetUp
                          ? formatAmount(financial?.remainingBalance, currency)
                          : "—"}
                      </td>

                      <td className="px-4 py-4">
                        {isSetUp ? (
                          <div className="min-w-[130px]">
                            <div className="mb-1 flex justify-between text-xs">
                              <span className="font-medium text-gray-700">
                                {percentage.toFixed(1)}%
                              </span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-gray-200">
                              <div
                                className="h-full rounded-full bg-blue-600"
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>

                      <td className="px-4 py-4 text-right font-medium text-red-700">
                        {isSetUp
                          ? formatAmount(financial?.overdueBalance, currency)
                          : "—"}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${getCollectionStatusStyle(financial?.collectionStatus || "NOT_SET_UP")}`}
                        >
                          {formatStatus(financial?.collectionStatus || "NOT_SET_UP")}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <Link
                          href={`/financial-tracking/${operation.id}`}
                          className="whitespace-nowrap font-medium text-blue-600 hover:text-blue-800"
                        >
                          View Details →
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!loading && pagination.totalPages > 0 && (
          <div className="flex flex-col gap-3 border-t border-gray-200 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-gray-500">
              Showing page {pagination.page} of {pagination.totalPages}
              {" "}({pagination.total} operations)
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handlePageChange(pagination.page - 1)}
                disabled={pagination.page <= 1}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>

              <button
                type="button"
                onClick={() => handlePageChange(pagination.page + 1)}
                disabled={pagination.page >= pagination.totalPages}
                className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
