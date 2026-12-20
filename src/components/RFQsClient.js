
"use client";

import { useEffect, useState } from "react";
import {
    ArrowLeft,
    ArrowRight,
    Building2,
    CalendarDays,
    Clock,
    FileText,
    Loader2,
    Package,
    Plus,
    RefreshCw,
    Search,
    Ship,
    Users,
} from "lucide-react";

import Link from "next/link";

const RFQ_STATUSES = [
    { value: "DRAFT", label: "Draft" },
    { value: "SUBMITTED", label: "Submitted" },
    { value: "UNDER_REVIEW", label: "Under Review" },
    { value: "WAITING_FOR_CUSTOMER", label: "Waiting for Customer" },
    { value: "READY_FOR_QUOTATION", label: "Ready for Quotation" },
    { value: "QUOTED", label: "Quoted" },
    { value: "CLOSED", label: "Closed" },
    { value: "CANCELLED", label: "Cancelled" },
];

const STATUS_STYLES = {
    DRAFT: "bg-slate-100 text-slate-600",
    SUBMITTED: "bg-blue-50 text-blue-700",
    UNDER_REVIEW: "bg-indigo-50 text-indigo-700",
    WAITING_FOR_CUSTOMER: "bg-orange-50 text-orange-700",
    READY_FOR_QUOTATION: "bg-green-50 text-green-700",
    QUOTED: "bg-emerald-50 text-emerald-700",
    CLOSED: "bg-slate-200 text-slate-600",
    CANCELLED: "bg-red-50 text-red-700",
};

const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];

const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-700 outline-none transition focus:border-[#062F5B] focus:ring-2 focus:ring-blue-100";

function formatDate(value, includeTime = false) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        ...(includeTime
            ? { hour: "2-digit", minute: "2-digit" }
            : {}),
    });
}

function getStatusLabel(status) {
    return (
        RFQ_STATUSES.find((item) => item.value === status)?.label ||
        status?.replaceAll("_", " ") ||
        "Unknown"
    );
}

function getTransportModes(shipments = []) {
    const modes = [
        ...new Set(
            shipments
                .map((shipment) => shipment.transportMode)
                .filter(Boolean)
        ),
    ];

    return modes.length ? modes.join(", ") : "—";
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
            <p className="mt-4 text-2xl font-bold text-[#062F5B]">
                {value}
            </p>
        </div>
    );
}

export default function RFQsClient({ userRole }) {
    const isSalesExecutive = userRole === "SALES_EXECUTIVE";
    const canCreateRFQ = [
        "SUPER_ADMIN",
        "SALES_EXECUTIVE",
    ].includes(userRole);
    const canSeeTeamInformation = [
        "SUPER_ADMIN",
        "OPERATIONS_SPECIALIST",
    ].includes(userRole);

    const [rfqs, setRfqs] = useState([]);
    const [summary, setSummary] = useState({
    total: 0,
    submitted: 0,
    underReview: 0,
    waiting: 0,
    ready: 0,
});
    const [pagination, setPagination] = useState({
        page: 1,
        pageSize: 20,
        total: 0,
        totalPages: 0,
    });

    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("");
    const [pageSize, setPageSize] = useState(20);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [refreshKey, setRefreshKey] = useState(0);


    useEffect(() => {
        const controller = new AbortController();

        async function fetchRFQs() {
            try {
                const params = new URLSearchParams();

                params.set("page", String(pagination.page));
                params.set("pageSize", String(pageSize));

                if (search.trim()) {
                    params.set("search", search.trim());
                }

                if (statusFilter) {
                    params.set("status", statusFilter);
                }

                const response = await fetch(
                    `/api/rfqs?${params.toString()}`,
                    { signal: controller.signal }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message || "Unable to load RFQs."
                    );
                }

                if (controller.signal.aborted) return;

                setRfqs(data.rfqs || []);
                setSummary(data.summary || {
    total: 0,
    submitted: 0,
    underReview: 0,
    waiting: 0,
    ready: 0,
});

                setPagination((current) => ({
                    ...current,
                    ...(data.pagination || {}),
                }));

                setError("");
            } catch (err) {
                if (
                    err.name === "AbortError" ||
                    controller.signal.aborted
                ) {
                    return;
                }

                setError(err.message || "Unable to load RFQs.");
                setRfqs([]);
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        fetchRFQs();

        return () => controller.abort();
    }, [
        pagination.page,
        pageSize,
        search,
        statusFilter,
        refreshKey,
    ]);


    function handleSearchChange(value) {
        setSearch(value);
        setPagination((current) => ({
            ...current,
            page: 1,
        }));
    }

    function handleStatusChange(value) {
        setStatusFilter(value);
        setPagination((current) => ({
            ...current,
            page: 1,
        }));
    }

    function handlePageSizeChange(value) {
        setPageSize(Number(value));
        setPagination((current) => ({
            ...current,
            page: 1,
        }));
    }

    function changePage(nextPage) {
        if (
            nextPage < 1 ||
            nextPage > pagination.totalPages ||
            nextPage === pagination.page
        ) {
            return;
        }

        setPagination((current) => ({
            ...current,
            page: nextPage,
        }));
    }

    function resetFilters() {
        setSearch("");
        setStatusFilter("");
        setPageSize(20);
        setPagination((current) => ({
            ...current,
            page: 1,
        }));
    }

 

    const firstRecord =
        pagination.total === 0
            ? 0
            : (pagination.page - 1) * pagination.pageSize + 1;

    const lastRecord = Math.min(
        pagination.page * pagination.pageSize,
        pagination.total
    );

    return (
        <main className="min-h-screen bg-[#f5f7fa]">
            <div className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
                {/* Page Header */}
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                        <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                            Operations Workspace
                        </p>

                        <h1 className="text-2xl font-bold text-[#062F5B] md:text-3xl">
                            Requests for Quotation
                        </h1>

                        <p className="mt-2 text-sm text-slate-500">
                            Manage customer shipment requirements and track RFQ progress.
                        </p>

                        {isSalesExecutive && (
                            <p className="mt-1 text-xs text-slate-400">
                                Showing RFQs created by your account.
                            </p>
                        )}

                        {canSeeTeamInformation && (
                            <p className="mt-1 text-xs text-slate-400">
                                Team view — RFQs across the organization.
                            </p>
                        )}
                    </div>

                    <div className="flex items-center gap-3">
                        {canCreateRFQ && (
                            <Link
                                href="/rfqs/new"
                                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#062F5B] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0a427b]"
                            >
                                <Plus size={17} />
                                New RFQ
                            </Link>
                        )}

                        <button
                            type="button"
                            onClick={() => setRefreshKey((value) => value + 1)}
                            disabled={loading}
                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 disabled:opacity-60"
                        >
                            <RefreshCw
                                size={16}
                                className={loading ? "animate-spin" : ""}
                            />
                            Refresh
                        </button>
                    </div>
                </div>

                {/* Error Message */}
                {error && (
                    <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm text-red-700">{error}</p>

                        <button
                            type="button"
                            onClick={() => setRefreshKey((value) => value + 1)}
                            className="text-sm font-semibold text-red-700 underline"
                        >
                            Try again
                        </button>
                    </div>
                )}

                {/* Summary Cards */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
                    <SummaryCard
                        title="Total RFQs"
                        value={summary.total}
                        icon={<FileText size={19} />}
                    />

                    <SummaryCard
                        title="Submitted"
                        value={summary.submitted}
                        icon={<Package size={19} />}
                    />

                    <SummaryCard
                        title="Under Review"
                        value={summary.underReview}
                        icon={<Clock size={19} />}
                    />

                    <SummaryCard
                        title="Waiting for Customer"
                        value={summary.waiting}
                        icon={<Users size={19} />}
                    />

                    <SummaryCard
                        title="Ready for Quotation"
                        value={summary.ready}
                        icon={<Ship size={19} />}
                    />
                </div>

                {/* RFQ List */}
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    {/* Filters */}
                    <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center">
                        <div className="relative min-w-0 flex-1">
                            <Search
                                size={17}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                            />

                            <input
                                type="search"
                                value={search}
                                onChange={(event) =>
                                    handleSearchChange(event.target.value)
                                }
                                placeholder="Search RFQ reference, subject or customer..."
                                className={`${inputClass} pl-10`}
                            />
                        </div>

                        <div className="flex flex-col gap-3 sm:flex-row">
                            <select
                                value={statusFilter}
                                onChange={(event) =>
                                    handleStatusChange(event.target.value)
                                }
                                className={inputClass}
                            >
                                <option value="">All statuses</option>

                                {RFQ_STATUSES.map((status) => (
                                    <option
                                        key={status.value}
                                        value={status.value}
                                    >
                                        {status.label}
                                    </option>
                                ))}
                            </select>

                            <button
                                type="button"
                                onClick={resetFilters}
                                className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
                            >
                                Clear Filters
                            </button>
                        </div>
                    </div>

                    {/* Loading State */}
                    {loading ? (
                        <div className="flex min-h-72 items-center justify-center gap-3 text-sm text-slate-400">
                            <Loader2 size={21} className="animate-spin" />
                            Loading RFQs...
                        </div>
                    ) : rfqs.length === 0 ? (
                        /* Empty State */
                        <div className="flex min-h-72 flex-col items-center justify-center px-5 text-center">
                            <div className="mb-4 rounded-2xl bg-blue-50 p-4 text-[#062F5B]">
                                <FileText size={29} />
                            </div>

                            <h3 className="font-semibold text-slate-700">
                                No RFQs found
                            </h3>

                            <p className="mt-2 max-w-md text-sm leading-6 text-slate-400">
                                There are no RFQs matching your current search criteria.
                                Try changing your filters or search terms.
                            </p>

                            {(search || statusFilter) && (
                                <button
                                    type="button"
                                    onClick={resetFilters}
                                    className="mt-5 rounded-lg bg-[#062F5B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0a427b]"
                                >
                                    Clear Filters
                                </button>
                            )}
                        </div>
                    ) : (
                        /* RFQ Table */
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[1150px] text-left">
                                <thead className="bg-slate-50 text-[10px] uppercase tracking-wider text-slate-400">
                                    <tr>
                                        <th className="px-5 py-4 font-semibold">
                                            RFQ Reference
                                        </th>

                                        <th className="px-5 py-4 font-semibold">
                                            Customer
                                        </th>

                                        <th className="px-5 py-4 font-semibold">
                                            Shipment Details
                                        </th>

                                        <th className="px-5 py-4 font-semibold">
                                            Submission Date
                                        </th>

                                        {canSeeTeamInformation && (
                                            <th className="px-5 py-4 font-semibold">
                                                Created By
                                            </th>
                                        )}

                                        <th className="px-5 py-4 font-semibold">
                                            Status
                                        </th>
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-slate-100">
                                    {rfqs.map((rfq) => {
                                        const shipmentCount =
                                            rfq._count?.shipments ??
                                            rfq.shipments?.length ??
                                            0;

                                        return (
                                            <tr
                                                key={rfq.id}
                                                className={`align-top border-l-4 transition ${rfq.status === "SUBMITTED"
                                                    ? "border-l-blue-500 bg-blue-50/60 hover:bg-blue-50"
                                                    : "border-l-transparent hover:bg-slate-50/70"
                                                    }`}
                                            >
                                                {/* RFQ Reference */}
                                                <td className="px-5 py-4">
                                                    <Link
                                                        href={`/rfqs/${rfq.id}`}
                                                        className="inline-block text-sm font-bold text-[#062F5B] transition hover:text-blue-700 hover:underline"
                                                    >
                                                        {rfq.reference || "—"}
                                                    </Link>

                                                    <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">
                                                        {rfq.subject || "No subject"}
                                                    </p>

                                                    {rfq.customerReference && (
                                                        <p className="mt-1 text-[11px] text-slate-400">
                                                            Customer Ref: {rfq.customerReference}
                                                        </p>
                                                    )}
                                                </td>

                                                {/* Customer */}
                                                <td className="px-5 py-4">
                                                    <div className="flex items-start gap-2">
                                                        <Building2
                                                            size={15}
                                                            className="mt-0.5 shrink-0 text-slate-400"
                                                        />

                                                        <div>
                                                            <p className="text-sm font-semibold text-slate-700">
                                                                {rfq.company?.companyName || "—"}
                                                            </p>

                                                            {rfq.company?.companyCode && (
                                                                <p className="mt-1 text-xs text-slate-400">
                                                                    {rfq.company.companyCode}
                                                                </p>
                                                            )}

                                                            <p className="mt-2 text-xs text-slate-500">
                                                                {rfq.contact?.fullName ||
                                                                    "No contact selected"}
                                                            </p>

                                                            {rfq.contact?.email && (
                                                                <p className="mt-1 text-xs text-slate-400">
                                                                    {rfq.contact.email}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Shipment Details */}
                                                <td className="px-5 py-4">
                                                    <div className="flex items-start gap-2">
                                                        <Ship
                                                            size={15}
                                                            className="mt-0.5 shrink-0 text-slate-400"
                                                        />

                                                        <div>
                                                            <p className="text-sm font-medium text-slate-700">
                                                                {shipmentCount}{" "}
                                                                {shipmentCount === 1
                                                                    ? "Shipment"
                                                                    : "Shipments"}
                                                            </p>

                                                            {rfq.shipments?.length > 0 && (
                                                                <>
                                                                    <p className="mt-1 max-w-xs text-xs text-slate-500">
                                                                        {rfq.shipments
                                                                            .map(
                                                                                (shipment) =>
                                                                                    `${shipment.origin || "—"} → ${shipment.destination || "—"
                                                                                    }`
                                                                            )
                                                                            .join(" | ")}
                                                                    </p>

                                                                    <p className="mt-1 text-xs text-slate-400">
                                                                        {getTransportModes(rfq.shipments)}
                                                                    </p>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Submission Date */}
                                                <td className="px-5 py-4">
                                                    <div className="flex items-start gap-2">
                                                        <CalendarDays
                                                            size={15}
                                                            className="mt-0.5 shrink-0 text-slate-400"
                                                        />

                                                        <div>
                                                            <p className="text-xs font-medium text-slate-600">
                                                                {formatDate(
                                                                    rfq.submittedAt || rfq.createdAt
                                                                )}
                                                            </p>

                                                            <p className="mt-1 text-[11px] text-slate-400">
                                                                {rfq.submittedAt
                                                                    ? "Submitted"
                                                                    : "Created"}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Creator */}
                                                {canSeeTeamInformation && (
                                                    <td className="px-5 py-4">
                                                        <p className="text-xs font-medium text-slate-600">
                                                            {rfq.createdBy?.name ||
                                                                rfq.createdBy?.email ||
                                                                "—"}
                                                        </p>

                                                        {rfq.assignedTo && (
                                                            <p className="mt-2 text-[11px] text-slate-400">
                                                                Assigned:{" "}
                                                                {rfq.assignedTo.name ||
                                                                    rfq.assignedTo.email ||
                                                                    "—"}
                                                            </p>
                                                        )}
                                                    </td>
                                                )}

                                                {/* Status */}
                                                <td className="px-5 py-4">
                                                    <span
                                                        className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-bold ${STATUS_STYLES[rfq.status] ||
                                                            "bg-slate-100 text-slate-600"
                                                            }`}
                                                    >
                                                        {getStatusLabel(rfq.status)}
                                                    </span>

                                                    {rfq.status === "SUBMITTED" && (
                                                        <div className="mt-2">
                                                            <span className="inline-flex whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700">
                                                                Not Ready for Quotation
                                                            </span>
                                                        </div>
                                                    )}

                                                    {rfq._count?.informationRequests > 0 && (
                                                        <p className="mt-2 text-[11px] text-slate-400">
                                                            {rfq._count.informationRequests}{" "}
                                                            information{" "}
                                                            {rfq._count.informationRequests === 1
                                                                ? "request"
                                                                : "requests"}
                                                        </p>
                                                    )}

                                                    {rfq._count?.quotations > 0 && (
                                                        <p className="mt-1 text-[11px] text-slate-400">
                                                            {rfq._count.quotations}{" "}
                                                            {rfq._count.quotations === 1
                                                                ? "quotation"
                                                                : "quotations"}
                                                        </p>
                                                    )}
                                                </td>

                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {/* Pagination */}
                    {!loading && pagination.total > 0 && (
                        <div className="flex flex-col gap-4 border-t border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
                            <div className="flex flex-col gap-2 text-xs text-slate-500 sm:flex-row sm:items-center sm:gap-4">
                                <span>
                                    Showing{" "}
                                    <strong className="text-slate-700">
                                        {firstRecord}–{lastRecord}
                                    </strong>{" "}
                                    of{" "}
                                    <strong className="text-slate-700">
                                        {pagination.total}
                                    </strong>{" "}
                                    RFQs
                                </span>

                                <div className="flex items-center gap-2">
                                    <span>Rows per page:</span>

                                    <select
                                        value={pageSize}
                                        onChange={(event) =>
                                            handlePageSizeChange(event.target.value)
                                        }
                                        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-600 outline-none focus:border-[#062F5B]"
                                    >
                                        {PAGE_SIZE_OPTIONS.map((size) => (
                                            <option key={size} value={size}>
                                                {size}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div className="flex items-center justify-between gap-3 sm:justify-end">
                                <span className="text-xs text-slate-500">
                                    Page {pagination.page} of{" "}
                                    {pagination.totalPages}
                                </span>

                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            changePage(pagination.page - 1)
                                        }
                                        disabled={
                                            pagination.page <= 1 || loading
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                        <ArrowLeft size={14} />
                                        Previous
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() =>
                                            changePage(pagination.page + 1)
                                        }
                                        disabled={
                                            pagination.page >= pagination.totalPages ||
                                            loading
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                        Next
                                        <ArrowRight size={14} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </section>

                <p className="text-xs text-slate-400">
                    RFQ visibility and access are enforced by the server-side API.
                </p>
            </div>
        </main>
    );
}
