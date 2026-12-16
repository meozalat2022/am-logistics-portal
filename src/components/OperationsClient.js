
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Search,
  RefreshCw,
  BriefcaseBusiness,
  Plus,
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

export default function OperationsClient() {
  const [operations, setOperations] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [serviceType, setServiceType] = useState("");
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

      const response = await fetch(
        `/api/operations?${params.toString()}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to load operations.");
      }

      setOperations(data.operations || []);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [search, status, serviceType]);

  useEffect(() => {
    const timer = setTimeout(fetchOperations, 300);
    return () => clearTimeout(timer);
  }, [fetchOperations]);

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

        <Link
          href="/operations/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#F97808] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#e66d05]"
        >
          <Plus size={18} />
          New Operation
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm md:grid-cols-3">
        <div className="relative">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search reference or customer..."
            className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-[#062F5B]"
          />
        </div>

        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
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
          onChange={(event) => setServiceType(event.target.value)}
          className="rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
        >
          {serviceOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <BriefcaseBusiness size={19} className="text-[#062F5B]" />
            <h2 className="font-semibold text-gray-800">
              All Operations
            </h2>
            <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-600">
              {operations.length}
            </span>
          </div>

          <button
            type="button"
            onClick={fetchOperations}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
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
              Operations will appear here once they are created.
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
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyles[operation.status] ||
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
      </div>
    </div>
  );
}
