
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Search,
  RefreshCw,
  BriefcaseBusiness,
  Plus,
  ChevronLeft,
  ChevronRight,
   Home
} from "lucide-react";
import Link from "next/link";

const statusOptions = [
  { value: "", label: "All statuses" },
  { value: "OPEN", label: "Open" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "COMPLETED", label: "Completed" },
  { value: "ON_HOLD", label: "On Hold" },
  { value: "CANCELLED", label: "Cancelled" },
];

const serviceOptions = [
  { value: "", label: "All services" },
  { value: "FCL", label: "FCL" },
  { value: "LCL", label: "LCL" },
  { value: "AIR_FREIGHT", label: "Air Freight" },
  { value: "LAND_TRANSPORTATION", label: "Land Transportation" },
  { value: "CUSTOMS_CLEARANCE", label: "Customs Clearance" },
  { value: "IOR", label: "IOR" },
];

const pageSizeOptions = [25, 50, 100];

const statusStyles = {
  OPEN: "bg-blue-50 text-blue-700",
  IN_PROGRESS: "bg-amber-50 text-amber-700",
  COMPLETED: "bg-green-50 text-green-700",
  ON_HOLD: "bg-orange-50 text-orange-700",
  CANCELLED: "bg-red-50 text-red-700",
};

const serviceLabels = {
  FCL: "FCL",
  LCL: "LCL",
  AIR_FREIGHT: "Air Freight",
  LAND_TRANSPORTATION: "Land Transportation",
  CUSTOMS_CLEARANCE: "Customs Clearance",
  IOR: "IOR",
};

const statusLabels = {
  OPEN: "Open",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  ON_HOLD: "On Hold",
  CANCELLED: "Cancelled",
};

function formatDate(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}


function getLocalDateString() {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function OperationsClient() {
  const [operations, setOperations] = useState([]);
  const [employees, setEmployees] = useState([]);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [serviceType, setServiceType] = useState("");
  const [assignedToId, setAssignedToId] = useState("");
  const [etdFrom, setEtdFrom] = useState("");
const [etdTo, setEtdTo] = useState("");
const [etaFrom, setEtaFrom] = useState("");
const [etaTo, setEtaTo] = useState("");

const [page, setPage] = useState(1);
const [pageSize, setPageSize] = useState(25);

const [sortBy, setSortBy] = useState("createdAt");
const [sortOrder, setSortOrder] = useState("desc");

  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 25,
    total: 0,
    totalPages: 0,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchOperations = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();

      if (search.trim()) params.set("search", search.trim());
      if (status) params.set("status", status);
      if (serviceType) params.set("serviceType", serviceType);
      if (assignedToId) params.set("assignedToId", assignedToId);



if (etdFrom) params.set("etdFrom", etdFrom);
if (etdTo) params.set("etdTo", etdTo);
if (etaFrom) params.set("etaFrom", etaFrom);
if (etaTo) params.set("etaTo", etaTo);

     params.set("page", String(page));
params.set("pageSize", String(pageSize));
params.set("sortBy", sortBy);
params.set("sortOrder", sortOrder);

      const response = await fetch(
        `/api/operations?${params.toString()}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to load operations.");
      }

      setOperations(data.operations || []);
      setEmployees(data.employees || []);

      const paginationData = data.pagination || {
        page,
        pageSize,
        total: (data.operations || []).length,
        totalPages: 1,
      };

      setPagination(paginationData);

      if (paginationData.page !== page) {
        setPage(paginationData.page);
      }
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
}, [
    search,
    status,
    serviceType,
    assignedToId,
    etdFrom,
    etdTo,
    etaFrom,
    etaTo,
    page,
    pageSize,
    sortBy,
    sortOrder,
]);
  useEffect(() => {
    const timer = setTimeout(fetchOperations, 300);

    return () => clearTimeout(timer);
  }, [fetchOperations]);

  const handleSearchChange = (event) => {
    setSearch(event.target.value);
    setPage(1);
  };

  const handleStatusChange = (event) => {
    setStatus(event.target.value);
    setPage(1);
  };

  const handleServiceChange = (event) => {
    setServiceType(event.target.value);
    setPage(1);
  };

  const handleEmployeeChange = (event) => {
    setAssignedToId(event.target.value);
    setPage(1);
  };

const handleDateFilterChange = (setter) => (event) => {
    setter(event.target.value);
    setPage(1);
};



const handleUpcomingDepartures = () => {
    const today = getLocalDateString();

    const isActive = etdFrom === today && !etdTo;

    setEtdFrom(isActive ? "" : today);
    setEtdTo("");
    setEtaFrom("");
    setEtaTo("");
    setPage(1);
};

const handleUpcomingArrivals = () => {
    const today = getLocalDateString();

    const isActive = etaFrom === today && !etaTo;

    setEtaFrom("");
    setEtaTo("");
    setEtdFrom("");
    setEtdTo("");
    setEtaFrom(isActive ? "" : today);
    setPage(1);
};



const handleSortByChange = (event) => {
    setSortBy(event.target.value);
    setPage(1);
};

const handleSortOrderChange = () => {
    setSortOrder((current) =>
        current === "asc" ? "desc" : "asc"
    );
    setPage(1);
};

  const handlePageSizeChange = (event) => {
    setPageSize(Number(event.target.value));
    setPage(1);
  };

  const handlePreviousPage = () => {
    setPage((current) => Math.max(1, current - 1));
  };

  const handleNextPage = () => {
    setPage((current) =>
      Math.min(pagination.totalPages, current + 1)
    );
  };

  const total = pagination.total;
  const totalPages = pagination.totalPages;

  const firstRecord =
    total === 0 ? 0 : (pagination.page - 1) * pageSize + 1;

  const lastRecord = Math.min(pagination.page * pageSize, total);

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
     <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
  <div>
    <h1 className="text-2xl font-bold text-[#062F5B]">
      Operations
    </h1>

    <p className="mt-1 text-sm text-gray-500">
      Manage customer jobs and the services included in each operation.
    </p>
  </div>

  <div className="flex flex-wrap items-center gap-2">
    <Link
      href="/"
      className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#062F5B] transition hover:bg-gray-50"
    >
      <Home size={17} />
      Home
    </Link>

    <Link
      href="/operations/new"
      className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#F97808] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#e66d05]"
    >
      <Plus size={18} />
      New Operation
    </Link>
  </div>
</div>

      {/* Search and filters */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm md:grid-cols-2 xl:grid-cols-4">
        <div className="relative">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            value={search}
            onChange={handleSearchChange}
            placeholder="Search reference or customer..."
            className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#062F5B]"
          />
        </div>

        <select
          value={status}
          onChange={handleStatusChange}
          className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
        >
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <select
          value={serviceType}
          onChange={handleServiceChange}
          className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
        >
          {serviceOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <select
          value={assignedToId}
          onChange={handleEmployeeChange}
          className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
        >
          <option value="">All employees</option>

          {employees.map((employee) => (
            <option key={employee.id} value={employee.id}>
              {employee.name || "Unnamed employee"}
            </option>
          ))}
        </select>
      </div>

      {/* ETD and ETA date filters */}
<div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm space-y-4">
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="text-sm font-semibold text-gray-700">
            Schedule Filters
        </h3>

        <button
            type="button"
            onClick={() => {
                setEtdFrom("");
                setEtdTo("");
                setEtaFrom("");
                setEtaTo("");
                setPage(1);
            }}
            className="text-sm font-medium text-[#062F5B] hover:text-[#F97808]"
        >
            Clear date filters
        </button>
    </div>




    <div className="flex flex-wrap gap-2">
    <button
        type="button"
        onClick={handleUpcomingDepartures}
        className={`rounded-lg border px-3 py-2 text-sm font-medium ${
            etdFrom === getLocalDateString() && !etdTo
                ? "border-[#062F5B] bg-blue-50 text-[#062F5B]"
                : "border-gray-200 text-gray-600 hover:bg-gray-50"
        }`}
    >
        Upcoming Departures
    </button>

    <button
        type="button"
        onClick={handleUpcomingArrivals}
        className={`rounded-lg border px-3 py-2 text-sm font-medium ${
            etaFrom === getLocalDateString() && !etaTo
                ? "border-[#062F5B] bg-blue-50 text-[#062F5B]"
                : "border-gray-200 text-gray-600 hover:bg-gray-50"
        }`}
    >
        Upcoming Arrivals
    </button>
</div>

    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                ETD — Departure Date
            </p>

            <div className="grid grid-cols-2 gap-3">
                <div>
                    <label className="mb-1 block text-xs text-gray-500">
                        From
                    </label>
                    <input
                        type="date"
                        value={etdFrom}
                        max={etdTo || undefined}
                        onChange={handleDateFilterChange(setEtdFrom)}
                        className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                    />
                </div>

                <div>
                    <label className="mb-1 block text-xs text-gray-500">
                        To
                    </label>
                    <input
                        type="date"
                        value={etdTo}
                        min={etdFrom || undefined}
                        onChange={handleDateFilterChange(setEtdTo)}
                        className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                    />
                </div>
            </div>
        </div>

        <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                ETA — Arrival Date
            </p>

            <div className="grid grid-cols-2 gap-3">
                <div>
                    <label className="mb-1 block text-xs text-gray-500">
                        From
                    </label>
                    <input
                        type="date"
                        value={etaFrom}
                        max={etaTo || undefined}
                        onChange={handleDateFilterChange(setEtaFrom)}
                        className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                    />
                </div>

                <div>
                    <label className="mb-1 block text-xs text-gray-500">
                        To
                    </label>
                    <input
                        type="date"
                        value={etaTo}
                        min={etaFrom || undefined}
                        onChange={handleDateFilterChange(setEtaTo)}
                        className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                    />
                </div>
            </div>
        </div>
    </div>
</div>

      {/* Operations table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <BriefcaseBusiness size={19} className="text-[#062F5B]" />

            <h2 className="font-semibold text-gray-800">
              All Operations
            </h2>

            <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
              {total.toLocaleString("en-US")}
            </span>
          </div>

         <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
    <select
        value={sortBy}
        onChange={handleSortByChange}
        disabled={loading}
        aria-label="Sort operations by"
        className="rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-[#062F5B] disabled:opacity-50"
    >
        <option value="reference">Reference</option>
        <option value="createdAt">Created Date</option>
        <option value="etd">ETD</option>
        <option value="eta">ETA</option>
    </select>

    <button
        type="button"
        onClick={handleSortOrderChange}
        disabled={loading}
        className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-50"
    >
        {sortOrder === "asc" ? "↑ Ascending" : "↓ Descending"}
    </button>

    <button
        type="button"
        onClick={fetchOperations}
        disabled={loading}
        className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-50"
    >
        <RefreshCw
            size={15}
            className={loading ? "animate-spin" : ""}
        />
        Refresh
    </button>
</div>
        </div>

        {error && (
          <div className="m-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="p-12 text-center text-sm text-gray-500">
            Loading operations...
          </div>
        ) : operations.length === 0 ? (
          <div className="p-12 text-center">
            <BriefcaseBusiness
              size={36}
              className="mx-auto mb-3 text-gray-300"
            />

            <p className="font-medium text-gray-700">
              No operations found
            </p>

            <p className="mt-1 text-sm text-gray-500">
              Try changing your search or filters, or create a new operation.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-5 py-3 font-semibold">Reference</th>
                  <th className="px-5 py-3 font-semibold">Customer</th>
                  <th className="px-5 py-3 font-semibold">Services</th>
                  <th className="px-5 py-3 font-semibold">Status</th>
                  <th className="px-5 py-3 font-semibold">Created</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-100">
                {operations.map((operation) => (
                  <tr key={operation.id} className="hover:bg-gray-50">
                    <td className="whitespace-nowrap px-5 py-4">
                      <Link
                        href={`/operations/${operation.id}`}
                        className="font-semibold text-[#062F5B] hover:text-[#F97808] hover:underline"
                      >
                        {operation.reference}
                      </Link>
                    </td>

                    <td className="px-5 py-4 text-gray-700">
                      {operation.customer?.companyName || "—"}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex max-w-xs flex-wrap gap-1.5">
                        {(operation.services || []).map((service) => (
                          <span
                            key={service.id}
                            className="rounded-md bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700"
                          >
                            {serviceLabels[service.serviceType] ||
                              service.serviceType}
                          </span>
                        ))}
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                          statusStyles[operation.status] ||
                          "bg-gray-100 text-gray-600"
                        }`}
                      >
                        {statusLabels[operation.status] ||
                          operation.status}
                      </span>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-gray-500">
                      {formatDate(operation.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination controls */}
        <div className="flex flex-col gap-4 border-t border-gray-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2 text-sm text-gray-500 sm:flex-row sm:items-center sm:gap-4">
            <span>
              Showing{" "}
              <strong className="font-semibold text-gray-700">
                {firstRecord.toLocaleString("en-US")}
              </strong>{" "}
              to{" "}
              <strong className="font-semibold text-gray-700">
                {lastRecord.toLocaleString("en-US")}
              </strong>{" "}
              of{" "}
              <strong className="font-semibold text-gray-700">
                {total.toLocaleString("en-US")}
              </strong>{" "}
              operations
            </span>

            <div className="flex items-center gap-2">
              <label htmlFor="pageSize" className="whitespace-nowrap">
                Rows per page:
              </label>

              <select
                id="pageSize"
                value={pageSize}
                onChange={handlePageSizeChange}
                className="rounded-md border border-gray-200 px-2 py-1.5 text-sm outline-none focus:border-[#062F5B]"
              >
                {pageSizeOptions.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <span className="whitespace-nowrap text-sm text-gray-600">
              Page {pagination.page} of {Math.max(totalPages, 1)}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePreviousPage}
                disabled={loading || pagination.page <= 1}
                className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft size={16} />
                Previous
              </button>

              <button
                type="button"
                onClick={handleNextPage}
                disabled={
                  loading ||
                  totalPages === 0 ||
                  pagination.page >= totalPages
                }
                className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
