
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Package,
  Plus,
  Search,
  RefreshCw,
  Loader2,
  Ship,
  Plane,
  Truck,
  ArrowUpRight,
  MapPin,
  CalendarDays,
  Filter,
} from "lucide-react";

const statusStyles = {
  DRAFT: "bg-slate-100 text-slate-600",
  BOOKED: "bg-blue-50 text-blue-700",
  IN_TRANSIT: "bg-indigo-50 text-indigo-700",
  ARRIVED: "bg-cyan-50 text-cyan-700",
  CUSTOMS_CLEARANCE: "bg-amber-50 text-amber-700",
  OUT_FOR_DELIVERY: "bg-orange-50 text-orange-700",
  DELIVERED: "bg-green-50 text-green-700",
  ON_HOLD: "bg-red-50 text-red-700",
  CANCELLED: "bg-slate-200 text-slate-600",
};

const statusLabels = {
  DRAFT: "Draft",
  BOOKED: "Booked",
  IN_TRANSIT: "In Transit",
  ARRIVED: "Arrived",
  CUSTOMS_CLEARANCE: "Customs Clearance",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED: "Delivered",
  ON_HOLD: "On Hold",
  CANCELLED: "Cancelled",
};

const modeLabels = {
  SEA: "Sea Freight",
  AIR: "Air Freight",
  LAND: "Land Freight",
};

const modeIcons = {
  SEA: Ship,
  AIR: Plane,
  LAND: Truck,
};

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function ShipmentsPage() {
  const [shipments, setShipments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [mode, setMode] = useState("");

  async function fetchShipments() {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();

      if (search.trim()) params.set("search", search.trim());
      if (status) params.set("status", status);
      if (mode) params.set("mode", mode);

      const response = await fetch(`/api/shipments?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load shipments");
      }

      setShipments(data.shipments || []);
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchShipments();
    }, 300);

    return () => clearTimeout(timer);
  }, [search, status, mode]);

  const totalShipments = shipments.length;
  const inTransit = shipments.filter(
    (item) => item.status === "IN_TRANSIT"
  ).length;
  const arrived = shipments.filter(
    (item) => item.status === "ARRIVED"
  ).length;
  const delivered = shipments.filter(
    (item) => item.status === "DELIVERED"
  ).length;

  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <main className="mx-auto max-w-[1500px] p-5 md:p-8">
        {/* Page Header */}
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="mb-2 text-sm text-slate-400">
              Operations / Shipments
            </p>
            <h1 className="text-3xl font-bold text-[#062F5B]">
              Shipments
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Manage and monitor all freight shipments.
            </p>
          </div>

          <Link
            href="/shipments/new"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F97808] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600"
          >
            <Plus size={18} />
            Create Shipment
          </Link>
        </div>

        {/* Summary Cards */}
        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            title="Total Shipments"
            value={totalShipments}
            icon={<Package size={21} />}
          />
          <SummaryCard
            title="In Transit"
            value={inTransit}
            icon={<Truck size={21} />}
          />
          <SummaryCard
            title="Arrived"
            value={arrived}
            icon={<MapPin size={21} />}
          />
          <SummaryCard
            title="Delivered"
            value={delivered}
            icon={<ArrowUpRight size={21} />}
          />
        </div>

        {/* Shipments Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-5">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <h2 className="font-bold text-slate-800">
                  All Shipments
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  {totalShipments} shipment(s) found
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
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search shipments..."
                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-[#062F5B] sm:w-64"
                  />
                </div>

                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-[#062F5B]"
                >
                  <option value="">All Statuses</option>
                  {Object.entries(statusLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>

                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-[#062F5B]"
                >
                  <option value="">All Modes</option>
                  <option value="SEA">Sea Freight</option>
                  <option value="AIR">Air Freight</option>
                  <option value="LAND">Land Freight</option>
                </select>

                <button
                  onClick={fetchShipments}
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw
                    size={16}
                    className={loading ? "animate-spin" : ""}
                  />
                  Refresh
                </button>
              </div>
            </div>
          </div>

          {error && (
            <div className="m-5 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-400">
              <Loader2 size={20} className="animate-spin" />
              Loading shipments...
            </div>
          ) : shipments.length === 0 ? (
            <div className="flex min-h-72 flex-col items-center justify-center px-5 text-center">
              <div className="mb-4 rounded-2xl bg-blue-50 p-5 text-[#062F5B]">
                <Package size={32} />
              </div>
              <h3 className="text-lg font-bold text-slate-800">
                No shipments found
              </h3>
              <p className="mt-2 max-w-sm text-sm text-slate-400">
                Create your first shipment to start tracking your freight
                operations.
              </p>
              <Link
                href="/shipments/new"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#062F5B] px-5 py-3 text-sm font-semibold text-white hover:bg-[#0a427b]"
              >
                <Plus size={17} />
                Create First Shipment
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-5 py-4 font-semibold">Reference</th>
                    <th className="px-5 py-4 font-semibold">Customer</th>
                    <th className="px-5 py-4 font-semibold">Mode</th>
                    <th className="px-5 py-4 font-semibold">Route</th>
                    <th className="px-5 py-4 font-semibold">ETD</th>
                    <th className="px-5 py-4 font-semibold">ETA</th>
                    <th className="px-5 py-4 font-semibold">Status</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {shipments.map((shipment) => {
                    const ModeIcon = modeIcons[shipment.mode] || Package;

                    return (
                      <tr
                        key={shipment.id}
                        className="transition hover:bg-slate-50"
                      >
                        <td className="px-5 py-4">
                          <p className="text-sm font-bold text-[#062F5B]">
                            {shipment.reference}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-400">
                            Created {formatDate(shipment.createdAt)}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <p className="text-sm font-semibold text-slate-700">
                            {shipment.customer?.companyName || "—"}
                          </p>
                        </td>

                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2 text-xs text-slate-600">
                            <ModeIcon size={16} className="text-slate-400" />
                            {modeLabels[shipment.mode] || shipment.mode}
                          </div>
                        </td>

                        <td className="px-5 py-4">
                          <div className="text-xs text-slate-600">
                            <p>{shipment.origin}</p>
                            <p className="mt-1 text-slate-400">
                              ↓ {shipment.destination}
                            </p>
                          </div>
                        </td>

                        <td className="px-5 py-4 text-xs text-slate-500">
                          {formatDate(shipment.etd)}
                        </td>

                        <td className="px-5 py-4 text-xs text-slate-500">
                          {formatDate(shipment.eta)}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                              statusStyles[shipment.status] ||
                              "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {statusLabels[shipment.status] || shipment.status}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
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
