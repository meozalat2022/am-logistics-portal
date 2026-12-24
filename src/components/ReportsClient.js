
"use client";

import { useEffect, useState } from "react";


const REPORT_SECTIONS = {
    SUPER_ADMIN: [
        {
            id: "overview",
            title: "Management Overview",
            description: "Company-wide performance and business trends.",
        },
        {
            id: "sales",
            title: "Sales Performance",
            description: "Sales KPIs, gross profit, customer acquisition and retention.",
        },
        {
            id: "operations",
            title: "Operations Reports",
            description: "Operation volumes, service distribution and operational status.",
        },
        {
            id: "financial",
            title: "Financial Reports",
            description: "Customer receivables, collections and outstanding balances.",
        },
    ],
    SALES_EXECUTIVE: [
        {
            id: "sales",
            title: "My Sales Performance",
            description: "Your individual sales KPIs and performance.",
        },
    ],
    OPERATIONS_SPECIALIST: [
        {
            id: "operations",
            title: "Operations Reports",
            description: "Operation volumes, service distribution and operational status.",
        },
        {
            id: "financial",
            title: "Financial Reports",
            description: "Customer receivables, collections and outstanding balances.",
        },
    ],
    FINANCE: [
        {
            id: "financial",
            title: "Financial Reports",
            description: "Customer receivables, collections and outstanding balances.",
        },
    ],
};

const formatUSD = (value) =>
    new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(Number(value || 0));

const formatDate = (value) => {
    if (!value) return "—";

    return new Date(value).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

function SummaryCard({ title, value, description }) {
    return (
        <div className="rounded-xl border border-gray-200 bg-white p-5">
            <p className="text-sm font-medium text-gray-500">{title}</p>
            <p className="mt-2 text-2xl font-bold text-[#062F5B]">
                {value}
            </p>
            <p className="mt-1 text-xs text-gray-500">{description}</p>
        </div>
    );
}

function EmptyState({ message }) {
    return (
        <div className="rounded-lg border border-dashed border-gray-300 px-6 py-10 text-center">
            <p className="text-sm text-gray-500">{message}</p>
        </div>
    );
}

function ActualGrossProfitReport({ userRole }) {
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [appliedFilters, setAppliedFilters] = useState({
        from: "",
        to: "",
    });

    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function loadReport() {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams();

                if (appliedFilters.from) {
                    params.set("from", appliedFilters.from);
                }

                if (appliedFilters.to) {
                    params.set("to", appliedFilters.to);
                }

                const queryString = params.toString();
                const url = queryString
                    ? `/api/reports/gross-profit?${queryString}`
                    : "/api/reports/gross-profit";

                const response = await fetch(url, {
                    method: "GET",
                    cache: "no-store",
                    signal: controller.signal,
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.error || "Unable to load the Actual Gross Profit report."
                    );
                }

                setReport(data);
            } catch (err) {
                if (err.name !== "AbortError") {
                    setError(err.message || "An unexpected error occurred.");
                    setReport(null);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        loadReport();

        return () => controller.abort();
    }, [appliedFilters]);

    const handleApplyFilters = () => {
        if (fromDate && toDate && fromDate > toDate) {
            setError("The start date cannot be later than the end date.");
            return;
        }

        setAppliedFilters({
            from: fromDate,
            to: toDate,
        });
    };

    const handleResetFilters = () => {
        setFromDate("");
        setToDate("");
        setAppliedFilters({
            from: "",
            to: "",
        });
    };

    const summary = report?.summary;
    const monthly = report?.monthly || [];
    const incompleteServices = report?.incompleteServices || [];
    const services = report?.services || [];

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                        Actual Gross Profit
                    </h3>
                    <p className="mt-1 text-sm text-gray-500">
                        Actual revenue and cost recorded for completed financial
                        data, converted into USD using saved exchange-rate snapshots.
                    </p>
                </div>

                <span className="inline-flex w-fit rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#062F5B]">
                    Reporting currency: USD
                </span>
            </div>

            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto] lg:items-end">
                    <div>
                        <label
                            htmlFor="gross-profit-from"
                            className="mb-1.5 block text-sm font-medium text-gray-700"
                        >
                            From
                        </label>
                        <input
                            id="gross-profit-from"
                            type="date"
                            value={fromDate}
                            onChange={(e) => setFromDate(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#062F5B] focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="gross-profit-to"
                            className="mb-1.5 block text-sm font-medium text-gray-700"
                        >
                            To
                        </label>
                        <input
                            id="gross-profit-to"
                            type="date"
                            value={toDate}
                            onChange={(e) => setToDate(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#062F5B] focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <button
                        type="button"
                        onClick={handleApplyFilters}
                        disabled={loading}
                        className="rounded-lg bg-[#062F5B] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#084078] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Apply Filters
                    </button>

                    <button
                        type="button"
                        onClick={handleResetFilters}
                        disabled={loading}
                        className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Reset
                    </button>
                </div>
            </div>

            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="flex min-h-[220px] items-center justify-center">
                    <div className="text-center">
                        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-[#062F5B]" />
                        <p className="mt-3 text-sm text-gray-500">
                            Loading Actual Gross Profit report...
                        </p>
                    </div>
                </div>
            ) : report ? (
                <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <SummaryCard
                            title="Total Revenue"
                            value={formatUSD(summary?.totalRevenueUSD)}
                            description="Recognized revenue in selected period"
                        />

                        <SummaryCard
                            title="Total Cost"
                            value={formatUSD(summary?.totalCostUSD)}
                            description="Recognized cost in selected period"
                        />

                        <SummaryCard
                            title="Actual Gross Profit"
                            value={formatUSD(summary?.actualGrossProfitUSD)}
                            description="Revenue minus cost"
                        />

                        <SummaryCard
                            title="Complete Services"
                            value={summary?.completeServiceCount ?? 0}
                            description={`${summary?.incompleteServiceCount ?? 0} incomplete services excluded`}
                        />
                    </div>

                    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                        <div className="border-b border-gray-200 px-5 py-4">
                            <h4 className="font-semibold text-gray-900">
                                Monthly Gross Profit
                            </h4>
                            <p className="mt-1 text-sm text-gray-500">
                                Revenue and cost are recognized independently using
                                their respective recording dates.
                            </p>
                        </div>

                        {monthly.length === 0 ? (
                            <div className="p-5">
                                <EmptyState message="No gross profit data is available for this period." />
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[700px] text-left text-sm">
                                    <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                        <tr>
                                            <th className="px-5 py-3 font-semibold">Month</th>
                                            <th className="px-5 py-3 text-right font-semibold">
                                                Revenue
                                            </th>
                                            <th className="px-5 py-3 text-right font-semibold">
                                                Cost
                                            </th>
                                            <th className="px-5 py-3 text-right font-semibold">
                                                Gross Profit
                                            </th>
                                            <th className="px-5 py-3 text-right font-semibold">
                                                Revenue Services
                                            </th>
                                            <th className="px-5 py-3 text-right font-semibold">
                                                Cost Services
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-gray-100">
                                        {monthly.map((item) => (
                                            <tr key={item.month} className="hover:bg-gray-50">
                                                <td className="whitespace-nowrap px-5 py-3 font-medium text-gray-900">
                                                    {item.month}
                                                </td>
                                                <td className="whitespace-nowrap px-5 py-3 text-right text-gray-700">
                                                    {formatUSD(item.revenueUSD)}
                                                </td>
                                                <td className="whitespace-nowrap px-5 py-3 text-right text-gray-700">
                                                    {formatUSD(item.costUSD)}
                                                </td>
                                                <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-[#062F5B]">
                                                    {formatUSD(item.grossProfitUSD)}
                                                </td>
                                                <td className="px-5 py-3 text-right text-gray-700">
                                                    {item.revenueServiceCount}
                                                </td>
                                                <td className="px-5 py-3 text-right text-gray-700">
                                                    {item.costServiceCount}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                        <div className="border-b border-gray-200 px-5 py-4">
                            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <h4 className="font-semibold text-gray-900">
                                        Service Financial Details
                                    </h4>
                                    <p className="mt-1 text-sm text-gray-500">
                                        Financial results for services included in the report query.
                                    </p>
                                </div>

                                <span className="text-sm text-gray-500">
                                    {services.length} services
                                </span>
                            </div>
                        </div>

                        {services.length === 0 ? (
                            <div className="p-5">
                                <EmptyState message="No services found for the selected period." />
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[1100px] text-left text-sm">
                                    <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                        <tr>
                                            <th className="px-4 py-3 font-semibold">Operation</th>
                                            <th className="px-4 py-3 font-semibold">Service</th>
                                            <th className="px-4 py-3 font-semibold">Customer</th>
                                            <th className="px-4 py-3 font-semibold">Sales Executive</th>
                                            <th className="px-4 py-3 text-right font-semibold">
                                                Revenue USD
                                            </th>
                                            <th className="px-4 py-3 text-right font-semibold">
                                                Cost USD
                                            </th>
                                            <th className="px-4 py-3 text-right font-semibold">
                                                Actual GP
                                            </th>
                                            <th className="px-4 py-3 font-semibold">Data Status</th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-gray-100">
                                        {services.map((service) => {
                                            const isComplete = service.dataStatus === "COMPLETE";

                                            return (
                                                <tr key={service.serviceId} className="hover:bg-gray-50">
                                                    <td className="whitespace-nowrap px-4 py-3 font-medium text-[#062F5B]">
                                                        {service.operationReference}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                        {service.serviceType?.replaceAll("_", " ") || "—"}
                                                    </td>
                                                    <td className="px-4 py-3 text-gray-700">
                                                        {service.customer?.name || "—"}
                                                    </td>
                                                    <td className="px-4 py-3 text-gray-700">
                                                        {service.salesExecutive?.name || "Unassigned"}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-right text-gray-700">
                                                        {service.revenueInUSD !== null
                                                            ? formatUSD(service.revenueInUSD)
                                                            : "—"}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-right text-gray-700">
                                                        {service.costInUSD !== null
                                                            ? formatUSD(service.costInUSD)
                                                            : "—"}
                                                    </td>
                                                    <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-gray-900">
                                                        {service.actualGrossProfitUSD !== null
                                                            ? formatUSD(service.actualGrossProfitUSD)
                                                            : "—"}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span
                                                            className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${isComplete
                                                                ? "bg-green-50 text-green-700"
                                                                : "bg-amber-50 text-amber-700"
                                                                }`}
                                                        >
                                                            {isComplete ? "Complete" : "Incomplete"}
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

                    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                        <div className="border-b border-gray-200 px-5 py-4">
                            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <h4 className="font-semibold text-gray-900">
                                        Incomplete Financial Data
                                    </h4>
                                    <p className="mt-1 text-sm text-gray-500">
                                        These services are excluded from Actual Gross Profit calculations.
                                    </p>
                                </div>

                                <span className="text-sm font-medium text-amber-700">
                                    {incompleteServices.length} incomplete
                                </span>
                            </div>
                        </div>

                        {incompleteServices.length === 0 ? (
                            <div className="p-5">
                                <EmptyState message="No incomplete financial records found for this period." />
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[750px] text-left text-sm">
                                    <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                        <tr>
                                            <th className="px-5 py-3 font-semibold">Operation</th>
                                            <th className="px-5 py-3 font-semibold">Service</th>
                                            <th className="px-5 py-3 font-semibold">Customer</th>
                                            <th className="px-5 py-3 font-semibold">Sales Executive</th>
                                            <th className="px-5 py-3 font-semibold">Missing Data</th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-gray-100">
                                        {incompleteServices.map((service) => (
                                            <tr key={service.serviceId} className="hover:bg-gray-50">
                                                <td className="whitespace-nowrap px-5 py-3 font-medium text-[#062F5B]">
                                                    {service.operationReference}
                                                </td>
                                                <td className="whitespace-nowrap px-5 py-3 text-gray-700">
                                                    {service.serviceType?.replaceAll("_", " ") || "—"}
                                                </td>
                                                <td className="px-5 py-3 text-gray-700">
                                                    {service.customerName || "—"}
                                                </td>
                                                <td className="px-5 py-3 text-gray-700">
                                                    {service.salesExecutive || "Unassigned"}
                                                </td>
                                                <td className="px-5 py-3 text-amber-700">
                                                    {service.reason || "Incomplete financial data"}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    <p className="text-xs leading-5 text-gray-500">
                        Actual Gross Profit includes only non-archived services with
                        revenue, cost, recording dates and saved USD conversion snapshots.
                        Revenue and cost are recognized independently in their respective
                        recording months. Incomplete services are excluded entirely.
                    </p>
                </>
            ) : null}
        </div>
    );
}


function NewActiveCustomersReport({ userRole }) {
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");

    const [appliedFilters, setAppliedFilters] = useState({
        from: "",
        to: "",
    });

    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function loadReport() {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams();

                if (appliedFilters.from) {
                    params.set("from", appliedFilters.from);
                }

                if (appliedFilters.to) {
                    params.set("to", appliedFilters.to);
                }

                const queryString = params.toString();

                const url = queryString
                    ? `/api/reports/new-active-customers?${queryString}`
                    : "/api/reports/new-active-customers";

                const response = await fetch(url, {
                    method: "GET",
                    cache: "no-store",
                    signal: controller.signal,
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message ||
                        data.error ||
                        "Unable to load the New Active Customers report."
                    );
                }

                setReport(data);
            } catch (err) {
                if (err.name !== "AbortError") {
                    setError(
                        err.message || "An unexpected error occurred."
                    );
                    setReport(null);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        loadReport();

        return () => controller.abort();
    }, [appliedFilters]);

    const handleApplyFilters = () => {
        if (fromDate && toDate && fromDate > toDate) {
            setError(
                "The start date cannot be later than the end date."
            );
            return;
        }

        setAppliedFilters({
            from: fromDate,
            to: toDate,
        });
    };

    const handleResetFilters = () => {
        setFromDate("");
        setToDate("");

        setAppliedFilters({
            from: "",
            to: "",
        });
    };

    const summary = report?.summary;
    const monthly = report?.monthly || [];
    const customers = report?.customers || [];
    const salesExecutiveSummary =
        report?.salesExecutiveSummary || [];

    const formatMonth = (value) => {
        if (!value) return "—";

        const [year, month] = value.split("-");

        return new Date(
            Date.UTC(Number(year), Number(month) - 1, 1)
        ).toLocaleDateString("en-GB", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
        });
    };

    const formatPercentage = (value) => {
        if (value === null || value === undefined) {
            return "—";
        }

        return `${Number(value).toFixed(2)}%`;
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                        New Active Customers
                    </h3>

                    <p className="mt-1 text-sm text-gray-500">
                        Measures newly acquired customers based on their first
                        completed revenue-generating service.
                    </p>
                </div>

                <span className="inline-flex w-fit rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#062F5B]">
                    Monthly target: 5 customers
                </span>
            </div>

            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto] lg:items-end">
                    <div>
                        <label
                            htmlFor="new-customers-from"
                            className="mb-1.5 block text-sm font-medium text-gray-700"
                        >
                            From
                        </label>

                        <input
                            id="new-customers-from"
                            type="date"
                            value={fromDate}
                            onChange={(e) => setFromDate(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#062F5B] focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="new-customers-to"
                            className="mb-1.5 block text-sm font-medium text-gray-700"
                        >
                            To
                        </label>

                        <input
                            id="new-customers-to"
                            type="date"
                            value={toDate}
                            onChange={(e) => setToDate(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#062F5B] focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <button
                        type="button"
                        onClick={handleApplyFilters}
                        disabled={loading}
                        className="rounded-lg bg-[#062F5B] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#084078] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Apply Filters
                    </button>

                    <button
                        type="button"
                        onClick={handleResetFilters}
                        disabled={loading}
                        className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Reset
                    </button>
                </div>
            </div>

            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="flex min-h-[180px] items-center justify-center">
                    <div className="text-center">
                        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-[#062F5B]" />

                        <p className="mt-3 text-sm text-gray-500">
                            Loading New Active Customers report...
                        </p>
                    </div>
                </div>
            ) : report ? (
                <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        <SummaryCard
                            title="New Active Customers"
                            value={summary?.newActiveCustomerCount ?? 0}
                            description="Unique newly acquired customers in selected period"
                        />

                        <SummaryCard
                            title="Monthly Target"
                            value={
                                summary?.targetApplicable
                                    ? summary.monthlyTarget
                                    : "Not applicable"
                            }
                            description="Target applies from January 2027"
                        />

                        <SummaryCard
                            title="Monthly Acquisition Target"
                            value="5"
                            description="Per Sales Executive, per month"
                        />
                    </div>

                    {userRole === "SUPER_ADMIN" && (
                        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                            <div className="border-b border-gray-200 px-5 py-4">
                                <h4 className="font-semibold text-gray-900">
                                    Sales Executive Acquisition Summary
                                </h4>

                                <p className="mt-1 text-sm text-gray-500">
                                    New customers attributed to each Sales Executive
                                    based on historical operation ownership.
                                </p>
                            </div>

                            {salesExecutiveSummary.length === 0 ? (
                                <div className="p-5">
                                    <EmptyState message="No qualifying customer acquisitions found for this period." />
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[550px] text-left text-sm">
                                        <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                            <tr>
                                                <th className="px-5 py-3 font-semibold">
                                                    Sales Executive
                                                </th>

                                                <th className="px-5 py-3 text-right font-semibold">
                                                    New Active Customers
                                                </th>
                                            </tr>
                                        </thead>

                                        <tbody className="divide-y divide-gray-100">
                                            {salesExecutiveSummary.map((item) => (
                                                <tr
                                                    key={
                                                        item.salesExecutiveId || "unassigned"
                                                    }
                                                    className="hover:bg-gray-50"
                                                >
                                                    <td className="px-5 py-3 font-medium text-gray-900">
                                                        {item.salesExecutiveName}
                                                    </td>

                                                    <td className="px-5 py-3 text-right font-semibold text-[#062F5B]">
                                                        {item.newActiveCustomerCount}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}

                    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                        <div className="border-b border-gray-200 px-5 py-4">
                            <h4 className="font-semibold text-gray-900">
                                Monthly Acquisition Performance
                            </h4>

                            <p className="mt-1 text-sm text-gray-500">
                                Actual new active customers compared with the monthly target.
                            </p>
                        </div>

                        {monthly.length === 0 ? (
                            <div className="p-5">
                                <EmptyState message="No acquisition data is available for this period." />
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[650px] text-left text-sm">
                                    <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                        <tr>
                                            <th className="px-5 py-3 font-semibold">
                                                Month
                                            </th>

                                            <th className="px-5 py-3 text-right font-semibold">
                                                Actual
                                            </th>

                                            <th className="px-5 py-3 text-right font-semibold">
                                                Target
                                            </th>

                                            <th className="px-5 py-3 text-right font-semibold">
                                                Achievement
                                            </th>

                                            <th className="px-5 py-3 text-right font-semibold">
                                                Variance
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-gray-100">
                                        {monthly.map((item) => {
                                            const variance =
                                                item.monthlyTarget !== null
                                                    ? item.newActiveCustomerCount -
                                                    item.monthlyTarget
                                                    : null;

                                            return (
                                                <tr
                                                    key={item.month}
                                                    className="hover:bg-gray-50"
                                                >
                                                    <td className="whitespace-nowrap px-5 py-3 font-medium text-gray-900">
                                                        {formatMonth(item.month)}
                                                    </td>

                                                    <td className="px-5 py-3 text-right font-semibold text-[#062F5B]">
                                                        {item.newActiveCustomerCount}
                                                    </td>

                                                    <td className="px-5 py-3 text-right text-gray-700">
                                                        {item.monthlyTarget ?? "—"}
                                                    </td>

                                                    <td className="px-5 py-3 text-right text-gray-700">
                                                        {formatPercentage(
                                                            item.achievementPercentage
                                                        )}
                                                    </td>

                                                    <td
                                                        className={`px-5 py-3 text-right font-medium ${variance === null
                                                            ? "text-gray-500"
                                                            : variance >= 0
                                                                ? "text-green-700"
                                                                : "text-red-700"
                                                            }`}
                                                    >
                                                        {variance === null
                                                            ? "—"
                                                            : variance > 0
                                                                ? `+${variance}`
                                                                : variance}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                        <div className="border-b border-gray-200 px-5 py-4">
                            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <h4 className="font-semibold text-gray-900">
                                        New Active Customer Details
                                    </h4>

                                    <p className="mt-1 text-sm text-gray-500">
                                        Each customer appears only once, based on their first
                                        qualifying service.
                                    </p>
                                </div>

                                <span className="text-sm text-gray-500">
                                    {customers.length} customers
                                </span>
                            </div>
                        </div>

                        {customers.length === 0 ? (
                            <div className="p-5">
                                <EmptyState message="No new active customers qualify for the selected period." />
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[900px] text-left text-sm">
                                    <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                        <tr>
                                            <th className="px-4 py-3 font-semibold">
                                                Company ID
                                            </th>

                                            <th className="px-4 py-3 font-semibold">
                                                Customer
                                            </th>

                                            <th className="px-4 py-3 font-semibold">
                                                Qualification Date
                                            </th>

                                            <th className="px-4 py-3 font-semibold">
                                                Operation
                                            </th>

                                            <th className="px-4 py-3 font-semibold">
                                                Qualifying Service
                                            </th>

                                            <th className="px-4 py-3 font-semibold">
                                                Sales Executive
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-gray-100">
                                        {customers.map((customer) => (
                                            <tr
                                                key={customer.company.id}
                                                className="hover:bg-gray-50"
                                            >
                                                <td className="whitespace-nowrap px-4 py-3 font-medium text-[#062F5B]">
                                                    {customer.company.code || "—"}
                                                </td>

                                                <td className="px-4 py-3 font-medium text-gray-900">
                                                    {customer.company.name || "—"}
                                                </td>

                                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                    {formatDate(
                                                        customer.qualificationDate
                                                    )}
                                                </td>

                                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                    {customer.operation.reference || "—"}
                                                </td>

                                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                    {customer.qualifyingService.serviceType
                                                        ?.replaceAll("_", " ") || "—"}
                                                </td>

                                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                    {customer.salesExecutive?.name ||
                                                        "Unassigned"}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    <p className="text-xs leading-5 text-gray-500">
                        A customer qualifies after their first non-archived service
                        has a completed status history event and positive revenue.
                        The qualification date is the original completion timestamp.
                        Customer acquisition is attributed to the Sales Executive
                        recorded on that operation.
                    </p>
                </>
            ) : null}
        </div>
    );
}



function ExistingCustomerRetentionReport({ userRole }) {
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");

    const [appliedFilters, setAppliedFilters] = useState({
        from: "",
        to: "",
    });

    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function loadReport() {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams();

                if (appliedFilters.from) {
                    params.set("from", appliedFilters.from);
                }

                if (appliedFilters.to) {
                    params.set("to", appliedFilters.to);
                }

                const queryString = params.toString();

                const url = queryString
                    ? `/api/reports/customer-retention?${queryString}`
                    : "/api/reports/customer-retention";

                const response = await fetch(url, {
                    method: "GET",
                    cache: "no-store",
                    signal: controller.signal,
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message ||
                        data.error ||
                        "Unable to load the Customer Retention report."
                    );
                }

                setReport(data);
            } catch (err) {
                if (err.name !== "AbortError") {
                    setError(
                        err.message || "An unexpected error occurred."
                    );
                    setReport(null);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        loadReport();

        return () => controller.abort();
    }, [appliedFilters]);

    const handleApplyFilters = () => {
        if (fromDate && toDate && fromDate > toDate) {
            setError(
                "The start date cannot be later than the end date."
            );
            return;
        }

        setAppliedFilters({
            from: fromDate,
            to: toDate,
        });
    };

    const handleResetFilters = () => {
        setFromDate("");
        setToDate("");

        setAppliedFilters({
            from: "",
            to: "",
        });
    };

    const summary = report?.summary;
    const monthly = report?.monthly || [];
    const customers = report?.customers || [];
    const salesExecutiveSummary =
        report?.salesExecutiveSummary || [];

    const formatMonth = (value) => {
        if (!value) return "—";

        const [year, month] = value.split("-");

        return new Date(
            Date.UTC(Number(year), Number(month) - 1, 1)
        ).toLocaleDateString("en-GB", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
        });
    };

    const formatPercentage = (value) => {
        if (value === null || value === undefined) {
            return "—";
        }

        return `${Number(value).toFixed(2)}%`;
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                        Existing Customer Retention
                    </h3>

                    <p className="mt-1 text-sm text-gray-500">
                        Measures the percentage of eligible existing customers
                        who generated another completed, revenue-generating
                        service during the reporting month.
                    </p>
                </div>

                <span className="inline-flex w-fit rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#062F5B]">
                    Monthly target: 90%
                </span>
            </div>

            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto] lg:items-end">
                    <div>
                        <label
                            htmlFor="retention-from"
                            className="mb-1.5 block text-sm font-medium text-gray-700"
                        >
                            From
                        </label>

                        <input
                            id="retention-from"
                            type="date"
                            value={fromDate}
                            onChange={(e) => setFromDate(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#062F5B] focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="retention-to"
                            className="mb-1.5 block text-sm font-medium text-gray-700"
                        >
                            To
                        </label>

                        <input
                            id="retention-to"
                            type="date"
                            value={toDate}
                            onChange={(e) => setToDate(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#062F5B] focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <button
                        type="button"
                        onClick={handleApplyFilters}
                        disabled={loading}
                        className="rounded-lg bg-[#062F5B] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#084078] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Apply Filters
                    </button>

                    <button
                        type="button"
                        onClick={handleResetFilters}
                        disabled={loading}
                        className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Reset
                    </button>
                </div>
            </div>

            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="flex min-h-[180px] items-center justify-center">
                    <div className="text-center">
                        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-[#062F5B]" />

                        <p className="mt-3 text-sm text-gray-500">
                            Loading Customer Retention report...
                        </p>
                    </div>
                </div>
            ) : report ? (
                <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <SummaryCard
                            title="Eligible Customers"
                            value={summary?.eligibleCustomerCount ?? 0}
                            description="Existing customers in the monthly reporting periods"
                        />

                        <SummaryCard
                            title="Retained Customers"
                            value={summary?.retainedCustomerCount ?? 0}
                            description="Eligible customers with qualifying activity"
                        />

                        <SummaryCard
                            title="Retention Rate"
                            value={formatPercentage(summary?.retentionRate)}
                            description="Monthly-period aggregate"
                        />

                        <SummaryCard
                            title="Retention Target"
                            value="90%"
                            description="Required monthly retention rate"
                        />
                    </div>

                    {userRole === "SUPER_ADMIN" && (
                        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                            <div className="border-b border-gray-200 px-5 py-4">
                                <h4 className="font-semibold text-gray-900">
                                    Sales Executive Retention Summary
                                </h4>

                                <p className="mt-1 text-sm text-gray-500">
                                    Eligible and retained customers attributed to each
                                    Sales Executive through historical operation ownership.
                                </p>
                            </div>

                            {salesExecutiveSummary.length === 0 ? (
                                <div className="p-5">
                                    <EmptyState message="No eligible existing customers found for this period." />
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[750px] text-left text-sm">
                                        <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                            <tr>
                                                <th className="px-5 py-3 font-semibold">
                                                    Sales Executive
                                                </th>

                                                <th className="px-5 py-3 text-right font-semibold">
                                                    Eligible
                                                </th>

                                                <th className="px-5 py-3 text-right font-semibold">
                                                    Retained
                                                </th>

                                                <th className="px-5 py-3 text-right font-semibold">
                                                    Retention Rate
                                                </th>
                                            </tr>
                                        </thead>

                                        <tbody className="divide-y divide-gray-100">
                                            {salesExecutiveSummary.map((item) => (
                                                <tr
                                                    key={
                                                        item.salesExecutiveId || "unassigned"
                                                    }
                                                    className="hover:bg-gray-50"
                                                >
                                                    <td className="px-5 py-3 font-medium text-gray-900">
                                                        {item.salesExecutiveName}
                                                    </td>

                                                    <td className="px-5 py-3 text-right text-gray-700">
                                                        {item.eligibleCustomerCount}
                                                    </td>

                                                    <td className="px-5 py-3 text-right text-gray-700">
                                                        {item.retainedCustomerCount}
                                                    </td>

                                                    <td className="px-5 py-3 text-right font-semibold text-[#062F5B]">
                                                        {formatPercentage(item.retentionRate)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}

                    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                        <div className="border-b border-gray-200 px-5 py-4">
                            <h4 className="font-semibold text-gray-900">
                                Monthly Retention Performance
                            </h4>

                            <p className="mt-1 text-sm text-gray-500">
                                Each month's eligible customer base is determined
                                independently using the preceding 12 months.
                            </p>
                        </div>

                        {monthly.length === 0 ? (
                            <div className="p-5">
                                <EmptyState message="No retention data is available for this period." />
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[700px] text-left text-sm">
                                    <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                        <tr>
                                            <th className="px-5 py-3 font-semibold">
                                                Month
                                            </th>

                                            <th className="px-5 py-3 text-right font-semibold">
                                                Eligible Customers
                                            </th>

                                            <th className="px-5 py-3 text-right font-semibold">
                                                Retained Customers
                                            </th>

                                            <th className="px-5 py-3 text-right font-semibold">
                                                Actual Retention
                                            </th>

                                            <th className="px-5 py-3 text-right font-semibold">
                                                Target
                                            </th>

                                            <th className="px-5 py-3 text-right font-semibold">
                                                Variance
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-gray-100">
                                        {monthly.map((item) => {
                                            const variance = item.variance;

                                            return (
                                                <tr
                                                    key={item.month}
                                                    className="hover:bg-gray-50"
                                                >
                                                    <td className="whitespace-nowrap px-5 py-3 font-medium text-gray-900">
                                                        {formatMonth(item.month)}
                                                    </td>

                                                    <td className="px-5 py-3 text-right text-gray-700">
                                                        {item.eligibleCustomerCount}
                                                    </td>

                                                    <td className="px-5 py-3 text-right text-gray-700">
                                                        {item.retainedCustomerCount}
                                                    </td>

                                                    <td className="px-5 py-3 text-right font-semibold text-[#062F5B]">
                                                        {formatPercentage(item.retentionRate)}
                                                    </td>

                                                    <td className="px-5 py-3 text-right text-gray-700">
                                                        {item.target}%
                                                    </td>

                                                    <td
                                                        className={`px-5 py-3 text-right font-medium ${variance === null
                                                            ? "text-gray-500"
                                                            : variance >= 0
                                                                ? "text-green-700"
                                                                : "text-red-700"
                                                            }`}
                                                    >
                                                        {variance === null
                                                            ? "—"
                                                            : `${variance > 0 ? "+" : ""}${variance.toFixed(2)}%`}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                        <div className="border-b border-gray-200 px-5 py-4">
                            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <h4 className="font-semibold text-gray-900">
                                        Retained Customer Details
                                    </h4>

                                    <p className="mt-1 text-sm text-gray-500">
                                        Customers with at least one qualifying completed
                                        service during the reporting month.
                                    </p>
                                </div>

                                <span className="text-sm text-gray-500">
                                    {customers.length} records
                                </span>
                            </div>
                        </div>

                        {customers.length === 0 ? (
                            <div className="p-5">
                                <EmptyState message="No retained customers found for the selected period." />
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[1000px] text-left text-sm">
                                    <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                        <tr>
                                            <th className="px-4 py-3 font-semibold">
                                                Month
                                            </th>

                                            <th className="px-4 py-3 font-semibold">
                                                Company ID
                                            </th>

                                            <th className="px-4 py-3 font-semibold">
                                                Customer
                                            </th>

                                            <th className="px-4 py-3 font-semibold">
                                                Retention Date
                                            </th>

                                            <th className="px-4 py-3 font-semibold">
                                                Operation
                                            </th>

                                            <th className="px-4 py-3 font-semibold">
                                                Qualifying Service
                                            </th>

                                            <th className="px-4 py-3 font-semibold">
                                                Sales Executive
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-gray-100">
                                        {customers.map((customer, index) => (
                                            <tr
                                                key={`${customer.month}-${customer.company.id}-${index}`}
                                                className="hover:bg-gray-50"
                                            >
                                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                    {formatMonth(customer.month)}
                                                </td>

                                                <td className="whitespace-nowrap px-4 py-3 font-medium text-[#062F5B]">
                                                    {customer.company.code || "—"}
                                                </td>

                                                <td className="px-4 py-3 font-medium text-gray-900">
                                                    {customer.company.name || "—"}
                                                </td>

                                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                    {formatDate(customer.retentionDate)}
                                                </td>

                                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                    {customer.operation.reference || "—"}
                                                </td>

                                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                    {customer.qualifyingService.serviceType
                                                        ?.replaceAll("_", " ") || "—"}
                                                </td>

                                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                    {customer.salesExecutive?.name ||
                                                        "Unassigned"}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    <p className="text-xs leading-5 text-gray-500">
                        Retention target: 90%. Eligible customers must have
                        generated at least one qualifying completed service
                        during the preceding 12 months. A customer is retained
                        when they generate another qualifying completed service
                        during the reporting month. Each customer is counted
                        once per Sales Executive. Attribution uses historical
                        operation ownership.
                    </p>
                </>
            ) : null}
        </div>
    );
}




function RfqConversionReport({ userRole }) {
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");

    const [appliedFilters, setAppliedFilters] = useState({
        from: "",
        to: "",
    });

    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function loadReport() {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams();

                if (appliedFilters.from) {
                    params.set("from", appliedFilters.from);
                }

                if (appliedFilters.to) {
                    params.set("to", appliedFilters.to);
                }

                const queryString = params.toString();

                const url = queryString
                    ? `/api/reports/rfq-conversion?${queryString}`
                    : "/api/reports/rfq-conversion";

                const response = await fetch(url, {
                    method: "GET",
                    cache: "no-store",
                    signal: controller.signal,
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message ||
                        data.error ||
                        "Unable to load the RFQ Conversion report."
                    );
                }

                setReport(data);
            } catch (err) {
                if (err.name !== "AbortError") {
                    setError(
                        err.message || "An unexpected error occurred."
                    );
                    setReport(null);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        loadReport();

        return () => controller.abort();
    }, [appliedFilters]);

    const handleApplyFilters = () => {
        if (fromDate && toDate && fromDate > toDate) {
            setError(
                "The start date cannot be later than the end date."
            );
            return;
        }

        setAppliedFilters({
            from: fromDate,
            to: toDate,
        });
    };

    const handleResetFilters = () => {
        setFromDate("");
        setToDate("");

        setAppliedFilters({
            from: "",
            to: "",
        });
    };

    const summary = report?.summary;
    const monthly = report?.monthly || [];
    const rfqs = report?.rfqs || [];
    const salesExecutiveSummary =
        report?.salesExecutiveSummary || [];

    const formatPercentage = (value) => {
        if (value === null || value === undefined) {
            return "—";
        }

        return `${Number(value).toFixed(2)}%`;
    };

    const formatMonth = (value) => {
        if (!value) return "—";

        const [year, month] = value.split("-");

        return new Date(
            Date.UTC(Number(year), Number(month) - 1, 1)
        ).toLocaleDateString("en-GB", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
        });
    };

    const formatDateTime = (value) => {
        if (!value) return "—";

        return new Date(value).toLocaleString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            timeZone: "UTC",
        }) + " UTC";
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                        RFQ Conversion Rate
                    </h3>

                    <p className="mt-1 text-sm text-gray-500">
                        Measures the percentage of eligible issued RFQs
                        converted into accepted quotations within 30
                        calendar days of the first quotation issuance.
                    </p>
                </div>

                <span className="inline-flex w-fit rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#062F5B]">
                    Target: 20%
                </span>
            </div>

            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto] lg:items-end">
                    <div>
                        <label
                            htmlFor="rfq-conversion-from"
                            className="mb-1.5 block text-sm font-medium text-gray-700"
                        >
                            From
                        </label>

                        <input
                            id="rfq-conversion-from"
                            type="date"
                            value={fromDate}
                            onChange={(e) => setFromDate(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#062F5B] focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="rfq-conversion-to"
                            className="mb-1.5 block text-sm font-medium text-gray-700"
                        >
                            To
                        </label>

                        <input
                            id="rfq-conversion-to"
                            type="date"
                            value={toDate}
                            onChange={(e) => setToDate(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#062F5B] focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <button
                        type="button"
                        onClick={handleApplyFilters}
                        disabled={loading}
                        className="rounded-lg bg-[#062F5B] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#084078] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Apply Filters
                    </button>

                    <button
                        type="button"
                        onClick={handleResetFilters}
                        disabled={loading}
                        className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Reset
                    </button>
                </div>
            </div>

            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="flex min-h-[180px] items-center justify-center">
                    <div className="text-center">
                        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-[#062F5B]" />

                        <p className="mt-3 text-sm text-gray-500">
                            Loading RFQ Conversion report...
                        </p>
                    </div>
                </div>
            ) : report ? (
                <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                        <SummaryCard
                            title="Conversion Rate"
                            value={formatPercentage(summary?.conversionRate)}
                            description="Actual RFQ conversion rate"
                        />

                        <SummaryCard
                            title="Converted RFQs"
                            value={summary?.convertedRfqs ?? 0}
                            description="Accepted within the 30-day window"
                        />

                        <SummaryCard
                            title="Eligible RFQs"
                            value={summary?.eligibleRfqs ?? 0}
                            description="Mature issued RFQs included in the calculation"
                        />

                        <SummaryCard
                            title="Pending RFQs"
                            value={summary?.pendingRfqs ?? 0}
                            description="Conversion window has not fully elapsed"
                        />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <SummaryCard
                            title="Target Rate"
                            value={`${summary?.targetRate ?? 20}%`}
                            description="Required conversion rate"
                        />

                        <SummaryCard
                            title="Variance from Target"
                            value={
                                summary?.varianceFromTarget === null ||
                                    summary?.varianceFromTarget === undefined
                                    ? "—"
                                    : `${summary.varianceFromTarget > 0 ? "+" : ""}${Number(summary.varianceFromTarget).toFixed(2)} pp`
                            }
                            description="Actual rate minus target rate"
                        />
                    </div>

                    {userRole === "SUPER_ADMIN" && (
                        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                            <div className="border-b border-gray-200 px-5 py-4">
                                <h4 className="font-semibold text-gray-900">
                                    Sales Executive Conversion Summary
                                </h4>

                                <p className="mt-1 text-sm text-gray-500">
                                    RFQ conversion performance by Sales Executive.
                                </p>
                            </div>

                            {salesExecutiveSummary.length === 0 ? (
                                <div className="p-5">
                                    <EmptyState message="No eligible RFQ conversion data found for this period." />
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[650px] text-left text-sm">
                                        <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                            <tr>
                                                <th className="px-5 py-3 font-semibold">
                                                    Sales Executive
                                                </th>
                                                <th className="px-5 py-3 text-right font-semibold">
                                                    Eligible RFQs
                                                </th>
                                                <th className="px-5 py-3 text-right font-semibold">
                                                    Converted RFQs
                                                </th>
                                                <th className="px-5 py-3 text-right font-semibold">
                                                    Conversion Rate
                                                </th>
                                            </tr>
                                        </thead>

                                        <tbody className="divide-y divide-gray-100">
                                            {salesExecutiveSummary.map((item) => (
                                                <tr
                                                    key={item.salesExecutiveId}
                                                    className="hover:bg-gray-50"
                                                >
                                                    <td className="px-5 py-3 font-medium text-gray-900">
                                                        {item.salesExecutive}
                                                    </td>
                                                    <td className="px-5 py-3 text-right text-gray-700">
                                                        {item.eligibleRfqs}
                                                    </td>
                                                    <td className="px-5 py-3 text-right text-gray-700">
                                                        {item.convertedRfqs}
                                                    </td>
                                                    <td className="px-5 py-3 text-right font-semibold text-[#062F5B]">
                                                        {formatPercentage(item.conversionRate)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}

                    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                        <div className="border-b border-gray-200 px-5 py-4">
                            <h4 className="font-semibold text-gray-900">
                                Monthly Conversion Performance
                            </h4>

                            <p className="mt-1 text-sm text-gray-500">
                                Monthly conversion rate compared with the 20% target.
                            </p>
                        </div>

                        {monthly.length === 0 ? (
                            <div className="p-5">
                                <EmptyState message="No eligible RFQ conversion data is available for this period." />
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[650px] text-left text-sm">
                                    <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                        <tr>
                                            <th className="px-5 py-3 font-semibold">Month</th>
                                            <th className="px-5 py-3 text-right font-semibold">
                                                Eligible RFQs
                                            </th>
                                            <th className="px-5 py-3 text-right font-semibold">
                                                Converted RFQs
                                            </th>
                                            <th className="px-5 py-3 text-right font-semibold">
                                                Conversion Rate
                                            </th>
                                            <th className="px-5 py-3 text-right font-semibold">
                                                Target
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-gray-100">
                                        {monthly.map((item) => (
                                            <tr
                                                key={item.month}
                                                className="hover:bg-gray-50"
                                            >
                                                <td className="whitespace-nowrap px-5 py-3 font-medium text-gray-900">
                                                    {item.monthLabel || formatMonth(item.month)}
                                                </td>
                                                <td className="px-5 py-3 text-right text-gray-700">
                                                    {item.eligibleRfqs}
                                                </td>
                                                <td className="px-5 py-3 text-right text-gray-700">
                                                    {item.convertedRfqs}
                                                </td>
                                                <td className="px-5 py-3 text-right font-semibold text-[#062F5B]">
                                                    {formatPercentage(item.conversionRate)}
                                                </td>
                                                <td className="px-5 py-3 text-right text-gray-700">
                                                    {item.targetRate}%
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                        <div className="border-b border-gray-200 px-5 py-4">
                            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <h4 className="font-semibold text-gray-900">
                                        Eligible RFQ Details
                                    </h4>

                                    <p className="mt-1 text-sm text-gray-500">
                                        Individual RFQs included in the conversion calculation.
                                    </p>
                                </div>

                                <span className="text-sm text-gray-500">
                                    {rfqs.length} RFQs
                                </span>
                            </div>
                        </div>

                        {rfqs.length === 0 ? (
                            <div className="p-5">
                                <EmptyState message="No eligible RFQs found for the selected period." />
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[1100px] text-left text-sm">
                                    <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                        <tr>
                                            <th className="px-4 py-3 font-semibold">RFQ Reference</th>
                                            <th className="px-4 py-3 font-semibold">Customer</th>
                                            {userRole === "SUPER_ADMIN" && (
                                                <th className="px-4 py-3 font-semibold">
                                                    Sales Executive
                                                </th>
                                            )}
                                            <th className="px-4 py-3 font-semibold">
                                                First Issued
                                            </th>
                                            <th className="px-4 py-3 font-semibold">
                                                Conversion Deadline
                                            </th>
                                            <th className="px-4 py-3 font-semibold">
                                                Acceptance Date
                                            </th>
                                            <th className="px-4 py-3 font-semibold">
                                                Result
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-gray-100">
                                        {rfqs.map((rfq) => (
                                            <tr
                                                key={rfq.rfqId}
                                                className="hover:bg-gray-50"
                                            >
                                                <td className="whitespace-nowrap px-4 py-3 font-medium text-[#062F5B]">
                                                    {rfq.reference}
                                                </td>

                                                <td className="px-4 py-3 text-gray-700">
                                                    {rfq.companyName || "—"}
                                                </td>

                                                {userRole === "SUPER_ADMIN" && (
                                                    <td className="px-4 py-3 text-gray-700">
                                                        {rfq.salesExecutive || "—"}
                                                    </td>
                                                )}

                                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                    {formatDateTime(rfq.firstIssuedAt)}
                                                </td>

                                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                    {formatDateTime(rfq.conversionDeadline)}
                                                </td>

                                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                    {formatDateTime(rfq.acceptanceDate)}
                                                </td>

                                                <td className="px-4 py-3">
                                                    <span
                                                        className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${rfq.converted
                                                                ? "bg-green-50 text-green-700"
                                                                : "bg-amber-50 text-amber-700"
                                                            }`}
                                                    >
                                                        {rfq.converted
                                                            ? "Converted"
                                                            : "Not Converted"}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    <p className="text-xs leading-5 text-gray-500">
                        The conversion clock starts on the first linked quotation
                        issuance date. An RFQ is converted only when a quotation
                        in its revision chain is accepted within the original
                        30-calendar-day window. Only mature issued RFQs are
                        included in the denominator. All dates are evaluated in UTC.
                    </p>
                </>
            ) : null}
        </div>
    );
}




function CashCollectionReport({ userRole }) {
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");

    const [appliedFilters, setAppliedFilters] = useState({
        from: "",
        to: "",
    });

    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function loadReport() {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams();

                if (appliedFilters.from) {
                    params.set("from", appliedFilters.from);
                }

                if (appliedFilters.to) {
                    params.set("to", appliedFilters.to);
                }

                const queryString = params.toString();

                const url = queryString
                    ? `/api/reports/cash-collection?${queryString}`
                    : "/api/reports/cash-collection";

                const response = await fetch(url, {
                    method: "GET",
                    cache: "no-store",
                    signal: controller.signal,
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message ||
                        "Unable to load the Cash Collection report."
                    );
                }

                setReport(data);
            } catch (err) {
                if (err.name !== "AbortError") {
                    setError(
                        err.message ||
                        "An unexpected error occurred."
                    );
                    setReport(null);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        loadReport();

        return () => controller.abort();
    }, [appliedFilters]);

    const handleApplyFilters = () => {
        if (fromDate && toDate && fromDate > toDate) {
            setError(
                "The start date cannot be later than the end date."
            );
            return;
        }

        setAppliedFilters({
            from: fromDate,
            to: toDate,
        });
    };

    const handleResetFilters = () => {
        setFromDate("");
        setToDate("");

        setAppliedFilters({
            from: "",
            to: "",
        });
    };

    const summary = report?.summary;
    const monthly = report?.monthly || [];
    const installments = report?.installments || [];
    const missingExchangeRates =
        report?.missingExchangeRates || [];

    const salesExecutiveSummary =
        report?.salesExecutiveSummary || [];

    const formatPercentage = (value) => {
        if (value === null || value === undefined) {
            return "—";
        }

        return `${Number(value).toFixed(2)}%`;
    };

    const formatMonth = (value) => {
        if (!value) return "—";

        const [year, month] = value.split("-");

        return new Date(
            Date.UTC(Number(year), Number(month) - 1, 1)
        ).toLocaleDateString("en-GB", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
        });
    };

    const getPerformanceStatus = (status) => {
        if (status === "TARGET_MET") {
            return {
                label: "Target Met",
                className: "bg-green-50 text-green-700",
            };
        }

        if (status === "BELOW_TARGET") {
            return {
                label: "Below Target",
                className: "bg-red-50 text-red-700",
            };
        }

        return {
            label: "No Eligible Installments",
            className: "bg-gray-100 text-gray-600",
        };
    };

    const performanceStatus = getPerformanceStatus(
        summary?.status
    );

    return (
        <div className="space-y-6">

            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                        Cash Collection Rate
                    </h3>

                    <p className="mt-1 text-sm text-gray-500">
                        Measures posted collections allocated to
                        installments due during the selected period.
                    </p>
                </div>

                <span className="inline-flex w-fit rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#062F5B]">
                    Monthly target: 95%
                </span>
            </div>

            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto] lg:items-end">

                    <div>
                        <label
                            htmlFor="cash-collection-from"
                            className="mb-1.5 block text-sm font-medium text-gray-700"
                        >
                            From
                        </label>

                        <input
                            id="cash-collection-from"
                            type="date"
                            value={fromDate}
                            onChange={(e) => setFromDate(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#062F5B] focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="cash-collection-to"
                            className="mb-1.5 block text-sm font-medium text-gray-700"
                        >
                            To
                        </label>

                        <input
                            id="cash-collection-to"
                            type="date"
                            value={toDate}
                            onChange={(e) => setToDate(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#062F5B] focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <button
                        type="button"
                        onClick={handleApplyFilters}
                        disabled={loading}
                        className="rounded-lg bg-[#062F5B] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#084078] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Apply Filters
                    </button>

                    <button
                        type="button"
                        onClick={handleResetFilters}
                        disabled={loading}
                        className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Reset
                    </button>
                </div>
            </div>

            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="flex min-h-[180px] items-center justify-center">
                    <div className="text-center">
                        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-[#062F5B]" />

                        <p className="mt-3 text-sm text-gray-500">
                            Loading Cash Collection report...
                        </p>
                    </div>
                </div>
            ) : report ? (
                <>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">

                        <SummaryCard
                            title="Collection Rate"
                            value={formatPercentage(
                                summary?.collectionRate
                            )}
                            description="Actual collection performance"
                        />

                        <SummaryCard
                            title="Amount Due"
                            value={formatUSD(
                                summary?.amountDueUSD
                            )}
                            description="Total eligible installments due"
                        />

                        <SummaryCard
                            title="Amount Collected"
                            value={formatUSD(
                                summary?.amountCollectedUSD
                            )}
                            description="Eligible posted allocations"
                        />

                        <SummaryCard
                            title="KPI Target"
                            value={`${summary?.target ?? 95}%`}
                            description="Required monthly collection rate"
                        />
                    </div>

                    <div className="rounded-xl border border-gray-200 bg-white p-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

                            <div>
                                <h4 className="font-semibold text-gray-900">
                                    Collection Performance
                                </h4>

                                <p className="mt-1 text-sm text-gray-500">
                                    Actual result compared with the 95% target.
                                </p>
                            </div>

                            <span
                                className={`inline-flex w-fit rounded-full px-3 py-1.5 text-xs font-semibold ${performanceStatus.className}`}
                            >
                                {performanceStatus.label}
                            </span>
                        </div>

                        <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-3">

                            <div>
                                <p className="text-xs font-medium text-gray-500">
                                    Variance from Target
                                </p>

                                <p className={`mt-1 text-xl font-bold ${
                                    summary?.varianceFromTarget === null ||
                                    summary?.varianceFromTarget === undefined
                                        ? "text-gray-500"
                                        : summary.varianceFromTarget >= 0
                                            ? "text-green-700"
                                            : "text-red-700"
                                }`}>
                                    {summary?.varianceFromTarget === null ||
                                    summary?.varianceFromTarget === undefined
                                        ? "—"
                                        : `${summary.varianceFromTarget > 0 ? "+" : ""}${summary.varianceFromTarget.toFixed(2)} pp`}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs font-medium text-gray-500">
                                    Eligible Installments
                                </p>

                                <p className="mt-1 text-xl font-bold text-[#062F5B]">
                                    {summary?.eligibleInstallmentCount ?? 0}
                                </p>
                            </div>

                            <div>
                                <p className="text-xs font-medium text-gray-500">
                                    Missing Exchange Rates
                                </p>

                                <p className={`mt-1 text-xl font-bold ${
                                    (summary?.missingExchangeRateCount || 0) > 0
                                        ? "text-red-700"
                                        : "text-green-700"
                                }`}>
                                    {summary?.missingExchangeRateCount ?? 0}
                                </p>
                            </div>
                        </div>
                    </div>

                    {userRole === "SUPER_ADMIN" && (
                        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">

                            <div className="border-b border-gray-200 px-5 py-4">
                                <h4 className="font-semibold text-gray-900">
                                    Sales Executive Collection Summary
                                </h4>

                                <p className="mt-1 text-sm text-gray-500">
                                    Collection performance based on historical
                                    operation Sales Executive attribution.
                                </p>
                            </div>

                            {salesExecutiveSummary.length === 0 ? (
                                <div className="p-5">
                                    <EmptyState message="No collection data attributed to Sales Executives for this period." />
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full min-w-[700px] text-left text-sm">
                                        <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                            <tr>
                                                <th className="px-5 py-3 font-semibold">
                                                    Sales Executive
                                                </th>

                                                <th className="px-5 py-3 text-right font-semibold">
                                                    Amount Due
                                                </th>

                                                <th className="px-5 py-3 text-right font-semibold">
                                                    Amount Collected
                                                </th>

                                                <th className="px-5 py-3 text-right font-semibold">
                                                    Collection Rate
                                                </th>

                                                <th className="px-5 py-3 text-right font-semibold">
                                                    Installments
                                                </th>
                                            </tr>
                                        </thead>

                                        <tbody className="divide-y divide-gray-100">
                                            {salesExecutiveSummary.map((item) => (
                                                <tr
                                                    key={item.salesExecutiveId}
                                                    className="hover:bg-gray-50"
                                                >
                                                    <td className="px-5 py-3 font-medium text-gray-900">
                                                        {item.salesExecutiveName}
                                                    </td>

                                                    <td className="px-5 py-3 text-right text-gray-700">
                                                        {formatUSD(item.amountDueUSD)}
                                                    </td>

                                                    <td className="px-5 py-3 text-right text-gray-700">
                                                        {formatUSD(item.amountCollectedUSD)}
                                                    </td>

                                                    <td className="px-5 py-3 text-right font-semibold text-[#062F5B]">
                                                        {formatPercentage(item.collectionRate)}
                                                    </td>

                                                    <td className="px-5 py-3 text-right text-gray-700">
                                                        {item.installmentCount}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </section>
                    )}

                    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">

                        <div className="border-b border-gray-200 px-5 py-4">
                            <h4 className="font-semibold text-gray-900">
                                Monthly Collection Performance
                            </h4>

                            <p className="mt-1 text-sm text-gray-500">
                                Installment due amounts and eligible collection
                                allocations by due month.
                            </p>
                        </div>

                        {monthly.length === 0 ? (
                            <div className="p-5">
                                <EmptyState message="No installment data is available for the selected period." />
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[850px] text-left text-sm">
                                    <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                        <tr>
                                            <th className="px-5 py-3 font-semibold">Month</th>
                                            <th className="px-5 py-3 text-right font-semibold">Amount Due</th>
                                            <th className="px-5 py-3 text-right font-semibold">Amount Collected</th>
                                            <th className="px-5 py-3 text-right font-semibold">Rate</th>
                                            <th className="px-5 py-3 text-right font-semibold">Target</th>
                                            <th className="px-5 py-3 text-right font-semibold">Variance</th>
                                            <th className="px-5 py-3 text-right font-semibold">Installments</th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-gray-100">
                                        {monthly.map((item) => (
                                            <tr
                                                key={item.month}
                                                className="hover:bg-gray-50"
                                            >
                                                <td className="whitespace-nowrap px-5 py-3 font-medium text-gray-900">
                                                    {formatMonth(item.month)}
                                                </td>

                                                <td className="px-5 py-3 text-right text-gray-700">
                                                    {formatUSD(item.amountDueUSD)}
                                                </td>

                                                <td className="px-5 py-3 text-right text-gray-700">
                                                    {formatUSD(item.amountCollectedUSD)}
                                                </td>

                                                <td className="px-5 py-3 text-right font-semibold text-[#062F5B]">
                                                    {formatPercentage(item.collectionRate)}
                                                </td>

                                                <td className="px-5 py-3 text-right text-gray-700">
                                                    {item.target}%
                                                </td>

                                                <td className={`px-5 py-3 text-right font-medium ${
                                                    item.varianceFromTarget === null
                                                        ? "text-gray-500"
                                                        : item.varianceFromTarget >= 0
                                                            ? "text-green-700"
                                                            : "text-red-700"
                                                }`}>
                                                    {item.varianceFromTarget === null
                                                        ? "—"
                                                        : `${item.varianceFromTarget > 0 ? "+" : ""}${item.varianceFromTarget.toFixed(2)} pp`}
                                                </td>

                                                <td className="px-5 py-3 text-right text-gray-700">
                                                    {item.installmentCount}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    {missingExchangeRates.length > 0 && (
                        <section className="overflow-hidden rounded-xl border border-red-200 bg-white">

                            <div className="border-b border-red-100 bg-red-50 px-5 py-4">
                                <h4 className="font-semibold text-red-800">
                                    Missing Exchange Rates
                                </h4>

                                <p className="mt-1 text-sm text-red-700">
                                    These installments are excluded from the
                                    published KPI calculation until their due-month
                                    exchange rates are available.
                                </p>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[650px] text-left text-sm">
                                    <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                        <tr>
                                            <th className="px-5 py-3 font-semibold">Operation</th>
                                            <th className="px-5 py-3 font-semibold">Customer</th>
                                            <th className="px-5 py-3 font-semibold">Sales Executive</th>
                                            <th className="px-5 py-3 font-semibold">Currency</th>
                                            <th className="px-5 py-3 font-semibold">Due Month</th>
                                            <th className="px-5 py-3 text-right font-semibold">Amount</th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-gray-100">
                                        {missingExchangeRates.map((item, index) => (
                                            <tr key={`${item.installmentId}-${index}`}>
                                                <td className="px-5 py-3 font-medium text-[#062F5B]">
                                                    {item.operationReference}
                                                </td>

                                                <td className="px-5 py-3 text-gray-700">
                                                    {item.customerName || "—"}
                                                </td>

                                                <td className="px-5 py-3 text-gray-700">
                                                    {item.salesExecutive || "—"}
                                                </td>

                                                <td className="px-5 py-3 text-gray-700">
                                                    {item.currency}
                                                </td>

                                                <td className="px-5 py-3 text-gray-700">
                                                    {item.dueMonth}
                                                </td>

                                                <td className="px-5 py-3 text-right text-gray-700">
                                                    {Number(item.amount).toLocaleString("en-US", {
                                                        minimumFractionDigits: 2,
                                                        maximumFractionDigits: 2,
                                                    })}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>
                    )}

                    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">

                        <div className="border-b border-gray-200 px-5 py-4">
                            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <h4 className="font-semibold text-gray-900">
                                        Installment Details
                                    </h4>

                                    <p className="mt-1 text-sm text-gray-500">
                                        Individual installment collection performance.
                                    </p>
                                </div>

                                <span className="text-sm text-gray-500">
                                    {installments.length} installments
                                </span>
                            </div>
                        </div>

                        {installments.length === 0 ? (
                            <div className="p-5">
                                <EmptyState message="No eligible installments found for the selected period." />
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[1100px] text-left text-sm">
                                    <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                        <tr>
                                            <th className="px-4 py-3 font-semibold">Operation</th>
                                            <th className="px-4 py-3 font-semibold">Customer</th>

                                            {userRole !== "SALES_EXECUTIVE" && (
                                                <th className="px-4 py-3 font-semibold">Sales Executive</th>
                                            )}

                                            <th className="px-4 py-3 font-semibold">Description</th>
                                            <th className="px-4 py-3 font-semibold">Due Date</th>
                                            <th className="px-4 py-3 text-right font-semibold">Amount Due</th>
                                            <th className="px-4 py-3 text-right font-semibold">Collected</th>
                                            <th className="px-4 py-3 text-right font-semibold">Rate</th>
                                            <th className="px-4 py-3 font-semibold">Status</th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-gray-100">
                                        {installments.map((item) => (
                                            <tr
                                                key={item.installmentId}
                                                className="hover:bg-gray-50"
                                            >
                                                <td className="whitespace-nowrap px-4 py-3 font-medium text-[#062F5B]">
                                                    {item.operationReference}
                                                </td>

                                                <td className="px-4 py-3 text-gray-700">
                                                    {item.customer?.name || "—"}
                                                </td>

                                                {userRole !== "SALES_EXECUTIVE" && (
                                                    <td className="px-4 py-3 text-gray-700">
                                                        {item.salesExecutive?.name || "—"}
                                                    </td>
                                                )}

                                                <td className="px-4 py-3 text-gray-700">
                                                    {item.description || "—"}
                                                </td>

                                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                    {formatDate(item.dueDate)}
                                                </td>

                                                <td className="px-4 py-3 text-right text-gray-700">
                                                    {formatUSD(item.amountDueUSD)}
                                                </td>

                                                <td className="px-4 py-3 text-right text-gray-700">
                                                    {formatUSD(item.amountCollectedUSD)}
                                                </td>

                                                <td className="px-4 py-3 text-right font-semibold text-[#062F5B]">
                                                    {formatPercentage(item.collectionRate)}
                                                </td>

                                                <td className="px-4 py-3">
                                                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                                                        item.dataStatus === "COMPLETE"
                                                            ? "bg-green-50 text-green-700"
                                                            : "bg-red-50 text-red-700"
                                                    }`}>
                                                        {item.dataStatus === "COMPLETE"
                                                            ? "Complete"
                                                            : "Missing FX"}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    <p className="text-xs leading-5 text-gray-500">
                        The report is based on installment due dates. Posted
                        collection allocations received on or before the end
                        of each installment's due month are counted. Early
                        collections are included, while voided collections,
                        unallocated collections and cancelled operations are
                        excluded. The due-month exchange rate is applied to
                        both the installment and its eligible allocations.
                        All dates are evaluated in UTC.
                    </p>
                </>
            ) : null}
        </div>
    );
}




function ManagementOverviewReport() {
    const getCurrentUTCMonth = () => {
        const now = new Date();
        const year = now.getUTCFullYear();
        const month = String(now.getUTCMonth() + 1).padStart(2, "0");

        return {
            from: `${year}-${month}-01`,
            to: new Date(Date.UTC(year, now.getUTCMonth() + 1, 0))
                .toISOString()
                .slice(0, 10),
        };
    };

    const [defaultDates] = useState(getCurrentUTCMonth);
    const [fromDate, setFromDate] = useState(defaultDates.from);
    const [toDate, setToDate] = useState(defaultDates.to);
    const [appliedFilters, setAppliedFilters] = useState(defaultDates);

    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function loadReport() {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams({
                    from: appliedFilters.from,
                    to: appliedFilters.to,
                });

                const response = await fetch(
                    `/api/reports/management-overview?${params.toString()}`,
                    {
                        method: "GET",
                        cache: "no-store",
                        signal: controller.signal,
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.message ||
                        data.error ||
                        "Unable to load Management Overview."
                    );
                }

                setReport(data);
            } catch (err) {
                if (err.name !== "AbortError") {
                    setError(err.message || "An unexpected error occurred.");
                    setReport(null);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        loadReport();

        return () => controller.abort();
    }, [appliedFilters]);

    const handleApplyFilters = () => {
        if (!fromDate || !toDate) {
            setError("Please select both the start date and end date.");
            return;
        }

        if (fromDate > toDate) {
            setError("The start date cannot be later than the end date.");
            return;
        }

        setAppliedFilters({
            from: fromDate,
            to: toDate,
        });
    };

    const handleResetFilters = () => {
        setFromDate(defaultDates.from);
        setToDate(defaultDates.to);
        setAppliedFilters(defaultDates);
        setError("");
    };

    const snapshot = report?.snapshot || {};
    const period = report?.period || {};
    const financial = period.financial || {};
    const collections = period.collections || {};
    const upcoming = snapshot.upcomingShipments || {};

    const statusLabel = (status) =>
        String(status || "UNKNOWN").replaceAll("_", " ");

    const statusClass = (status) => {
        const normalized = String(status || "").toUpperCase();

        if (["COMPLETED", "BOOKED"].includes(normalized)) {
            return "bg-green-50 text-green-700";
        }

        if (["CANCELLED", "REJECTED"].includes(normalized)) {
            return "bg-red-50 text-red-700";
        }

        if (["ON_HOLD", "PENDING"].includes(normalized)) {
            return "bg-amber-50 text-amber-700";
        }

        if (["IN_PROGRESS", "OPEN"].includes(normalized)) {
            return "bg-blue-50 text-blue-700";
        }

        return "bg-gray-100 text-gray-700";
    };

    const StatusDistribution = ({ title, items }) => (
        <section className="rounded-xl border border-gray-200 bg-white">
            <div className="border-b border-gray-200 px-5 py-4">
                <h4 className="font-semibold text-gray-900">{title}</h4>
            </div>

            {!items?.length ? (
                <div className="p-5">
                    <EmptyState message="No status data available." />
                </div>
            ) : (
                <div className="divide-y divide-gray-100">
                    {items.map((item) => (
                        <div
                            key={item.status}
                            className="flex items-center justify-between gap-4 px-5 py-3"
                        >
                            <span className="text-sm text-gray-700">
                                {statusLabel(item.status)}
                            </span>

                            <span className="rounded-full bg-gray-100 px-3 py-1 text-sm font-semibold text-gray-800">
                                {item.count}
                            </span>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );

    return (
        <div className="space-y-8">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                        Management Overview
                    </h3>
                    <p className="mt-1 text-sm text-gray-500">
                        Company-wide business activity, operational status and
                        financial performance.
                    </p>
                </div>

                <span className="inline-flex w-fit rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-[#062F5B]">
                    Reporting currency: USD
                </span>
            </div>

            <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto_auto] lg:items-end">
                    <div>
                        <label
                            htmlFor="management-overview-from"
                            className="mb-1.5 block text-sm font-medium text-gray-700"
                        >
                            From
                        </label>
                        <input
                            id="management-overview-from"
                            type="date"
                            value={fromDate}
                            onChange={(e) => setFromDate(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#062F5B] focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="management-overview-to"
                            className="mb-1.5 block text-sm font-medium text-gray-700"
                        >
                            To
                        </label>
                        <input
                            id="management-overview-to"
                            type="date"
                            value={toDate}
                            onChange={(e) => setToDate(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#062F5B] focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    <button
                        type="button"
                        onClick={handleApplyFilters}
                        disabled={loading}
                        className="rounded-lg bg-[#062F5B] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#084078] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Apply Filters
                    </button>

                    <button
                        type="button"
                        onClick={handleResetFilters}
                        disabled={loading}
                        className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Reset
                    </button>
                </div>
            </div>

            {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            {loading ? (
                <div className="flex min-h-[220px] items-center justify-center">
                    <div className="text-center">
                        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-[#062F5B]" />
                        <p className="mt-3 text-sm text-gray-500">
                            Loading Management Overview...
                        </p>
                    </div>
                </div>
            ) : report ? (
                <>
                    <section className="space-y-4">
                        <div>
                            <h4 className="font-semibold text-gray-900">
                                Business Snapshot
                            </h4>
                            <p className="mt-1 text-sm text-gray-500">
                                Current company status, independent of the selected date range.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <SummaryCard
                                title="Active Customers"
                                value={snapshot.activeCustomers ?? 0}
                                description="Currently active customer companies"
                            />

                            <SummaryCard
                                title="Total Operations"
                                value={(snapshot.operationStatusDistribution || [])
                                    .reduce((sum, item) => sum + item.count, 0)}
                                description="Operations across all current statuses"
                            />

                            <SummaryCard
                                title="Upcoming Shipments"
                                value={upcoming.total ?? 0}
                                description="Services awaiting departure or arrival"
                            />

                            <SummaryCard
                                title="Upcoming Departures"
                                value={upcoming.upcomingDepartures ?? 0}
                                description="Services with ETD today or later"
                            />
                        </div>

                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                            <StatusDistribution
                                title="Operation Status Distribution"
                                items={snapshot.operationStatusDistribution}
                            />

                            <StatusDistribution
                                title="Service Status Distribution"
                                items={snapshot.serviceStatusDistribution}
                            />
                        </div>
                    </section>

                    <section className="space-y-4 border-t border-gray-200 pt-8">
                        <div>
                            <h4 className="font-semibold text-gray-900">
                                Activity During Selected Period
                            </h4>
                            <p className="mt-1 text-sm text-gray-500">
                                {appliedFilters.from} to {appliedFilters.to}
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <SummaryCard
                                title="New Customers"
                                value={period.newCustomers ?? 0}
                                description="New customer records created"
                            />

                            <SummaryCard
                                title="Operations Opened"
                                value={period.operationsOpened ?? 0}
                                description="Operations opened, excluding cancelled"
                            />

                            <SummaryCard
                                title="RFQs Received"
                                value={period.rfqsReceived ?? 0}
                                description="RFQs submitted during the period"
                            />

                            <SummaryCard
                                title="Quotations Issued"
                                value={period.quotationsIssued ?? 0}
                                description="Quotations issued during the period"
                            />
                        </div>
                    </section>

                    <section className="space-y-4 border-t border-gray-200 pt-8">
                        <div>
                            <h4 className="font-semibold text-gray-900">
                                Financial Performance
                            </h4>
                            <p className="mt-1 text-sm text-gray-500">
                                Actual financial values based on saved USD snapshots.
                                Collections use the exchange rate for the receipt month.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                            <SummaryCard
                                title="Actual Revenue"
                                value={formatUSD(financial.revenueUSD)}
                                description="Revenue recognized during the period"
                            />

                            <SummaryCard
                                title="Actual Cost"
                                value={formatUSD(financial.costUSD)}
                                description="Cost recognized during the period"
                            />

                            <SummaryCard
                                title="Actual Gross Profit"
                                value={formatUSD(financial.grossProfitUSD)}
                                description="Revenue minus cost"
                            />

                            <SummaryCard
                                title="Posted Collections"
                                value={formatUSD(collections.postedCollectionsUSD)}
                                description={`${collections.collectionCount ?? 0} posted collections`}
                            />
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <SummaryCard
                                title="Incomplete Financial Services"
                                value={financial.incompleteServiceCount ?? 0}
                                description="Excluded from actual revenue, cost and GP"
                            />

                            <SummaryCard
                                title="Missing Collection Exchange Rates"
                                value={collections.missingExchangeRateCount ?? 0}
                                description="Collections excluded from USD totals pending FX rates"
                            />
                        </div>
                    </section>

                    <section className="space-y-4 border-t border-gray-200 pt-8">
                        <div>
                            <h4 className="font-semibold text-gray-900">
                                Monthly Financial Summary
                            </h4>
                        </div>

                        {(financial.monthly?.length || collections.monthly?.length) ? (
                            <div className="overflow-x-auto rounded-xl border border-gray-200">
                                <table className="w-full min-w-[850px] text-left text-sm">
                                    <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                        <tr>
                                            <th className="px-5 py-3 font-semibold">Month</th>
                                            <th className="px-5 py-3 text-right font-semibold">Revenue</th>
                                            <th className="px-5 py-3 text-right font-semibold">Cost</th>
                                            <th className="px-5 py-3 text-right font-semibold">Gross Profit</th>
                                            <th className="px-5 py-3 text-right font-semibold">Collections</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {Array.from(new Set([
                                            ...(financial.monthly || []).map((item) => item.month),
                                            ...(collections.monthly || []).map((item) => item.month),
                                        ])).sort().map((month) => {
                                            const financialItem = financial.monthly?.find(
                                                (item) => item.month === month
                                            );
                                            const collectionItem = collections.monthly?.find(
                                                (item) => item.month === month
                                            );

                                            return (
                                                <tr key={month}>
                                                    <td className="px-5 py-3 font-medium text-gray-900">
                                                        {month}
                                                    </td>
                                                    <td className="px-5 py-3 text-right text-gray-700">
                                                        {formatUSD(financialItem?.revenueUSD)}
                                                    </td>
                                                    <td className="px-5 py-3 text-right text-gray-700">
                                                        {formatUSD(financialItem?.costUSD)}
                                                    </td>
                                                    <td className="px-5 py-3 text-right font-semibold text-[#062F5B]">
                                                        {formatUSD(financialItem?.grossProfitUSD)}
                                                    </td>
                                                    <td className="px-5 py-3 text-right text-gray-700">
                                                        {formatUSD(collectionItem?.collectionsUSD)}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <EmptyState message="No monthly financial data is available for this period." />
                        )}
                    </section>

                    <section className="space-y-4 border-t border-gray-200 pt-8">
                        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h4 className="font-semibold text-gray-900">
                                    Upcoming Shipments
                                </h4>
                                <p className="mt-1 text-sm text-gray-500">
                                    Services with a future departure or arrival date.
                                </p>
                            </div>
                            <span className="text-sm font-medium text-gray-600">
                                {upcoming.upcomingArrivals ?? 0} upcoming arrivals
                            </span>
                        </div>

                        {!upcoming.services?.length ? (
                            <EmptyState message="No upcoming shipments found." />
                        ) : (
                            <div className="overflow-x-auto rounded-xl border border-gray-200">
                                <table className="w-full min-w-[1100px] text-left text-sm">
                                    <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                                        <tr>
                                            <th className="px-4 py-3 font-semibold">Operation</th>
                                            <th className="px-4 py-3 font-semibold">Customer</th>
                                            <th className="px-4 py-3 font-semibold">Service</th>
                                            <th className="px-4 py-3 font-semibold">Status</th>
                                            <th className="px-4 py-3 font-semibold">Origin</th>
                                            <th className="px-4 py-3 font-semibold">Destination</th>
                                            <th className="px-4 py-3 font-semibold">ETD</th>
                                            <th className="px-4 py-3 font-semibold">ETA</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {upcoming.services.map((service) => (
                                            <tr key={service.id} className="hover:bg-gray-50">
                                                <td className="whitespace-nowrap px-4 py-3 font-medium text-[#062F5B]">
                                                    {service.operation?.reference || "—"}
                                                </td>
                                                <td className="px-4 py-3 text-gray-700">
                                                    {service.operation?.company?.companyName || "—"}
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                    {statusLabel(service.serviceType)}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(service.status)}`}>
                                                        {statusLabel(service.status)}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-gray-700">
                                                    {service.origin || "—"}
                                                </td>
                                                <td className="px-4 py-3 text-gray-700">
                                                    {service.destination || "—"}
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                    {formatDate(service.etd)}
                                                </td>
                                                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                                    {formatDate(service.eta)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>

                    <p className="text-xs leading-5 text-gray-500">
                        Snapshot metrics show current company status and are not
                        affected by the selected date range. Period activity and
                        financial metrics follow the selected dates. Financial
                        totals exclude incomplete service financial records.
                        Collections are based on posted transactions and the
                        exchange rate applicable to their receipt month.
                        All reporting dates use UTC.
                    </p>
                </>
            ) : null}
        </div>
    );
}




export default function ReportsClient({ userRole }) {
    const sections = REPORT_SECTIONS[userRole] || [];

    const [activeSection, setActiveSection] = useState(
        sections[0]?.id || ""
    );

    const selectedSection = sections.find(
        (section) => section.id === activeSection
    );

    return (
        <div className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
            <div>
                <h1 className="text-2xl font-bold text-[#062F5B]">
                    Reports
                </h1>
                <p className="mt-1 text-sm text-gray-500">
                    Monitor business performance and review key operational and
                    financial information.
                </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {sections.map((section) => {
                    const isActive = activeSection === section.id;

                    return (
                        <button
                            key={section.id}
                            type="button"
                            onClick={() => setActiveSection(section.id)}
                            className={`rounded-xl border p-5 text-left transition ${isActive
                                ? "border-[#062F5B] bg-blue-50 shadow-sm"
                                : "border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm"
                                }`}
                        >
                            <h2 className="font-semibold text-gray-900">
                                {section.title}
                            </h2>

                            <p className="mt-2 text-sm leading-6 text-gray-500">
                                {section.description}
                            </p>

                            <span
                                className={`mt-4 inline-block text-sm font-medium ${isActive ? "text-[#062F5B]" : "text-gray-500"
                                    }`}
                            >
                                {isActive ? "Currently selected" : "View report"}
                            </span>
                        </button>
                    );
                })}
            </div>

            {selectedSection && (
                <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                    <div className="border-b border-gray-200 px-5 py-5 sm:px-6">
                        <h2 className="text-lg font-semibold text-gray-900">
                            {selectedSection.title}
                        </h2>

                        <p className="mt-1 text-sm text-gray-500">
                            {selectedSection.description}
                        </p>
                    </div>

                    <div className="p-5 sm:p-6">


                        {activeSection === "overview" ? (
    <ManagementOverviewReport />
) : activeSection === "sales" ? (
                            <div className="space-y-8">
                                <NewActiveCustomersReport userRole={userRole} />

                                <div className="border-t border-gray-200 pt-8">
                                    <ExistingCustomerRetentionReport userRole={userRole} />
                                </div>

                                <div className="border-t border-gray-200 pt-8">
                                    <RfqConversionReport userRole={userRole} />
                                </div>

                                <div className="border-t border-gray-200 pt-8">
                                    <ActualGrossProfitReport userRole={userRole} />
                                </div>
                                <div className="border-t border-gray-200 pt-8">
    <CashCollectionReport userRole={userRole} />
</div>
                            </div>
                       ) : activeSection === "financial" ? (
    <CashCollectionReport userRole={userRole} />
) : (

                            <div className="flex min-h-[220px] items-center justify-center px-6 py-12">
                                <div className="max-w-lg text-center">
                                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gray-100">
                                        <svg
                                            xmlns="http://www.w3.org/2000/svg"
                                            width="26"
                                            height="26"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.7"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            className="text-gray-500"
                                        >
                                            <path d="M3 3v18h18" />
                                            <path d="m19 9-5 5-4-4-3 3" />
                                        </svg>
                                    </div>

                                    <h3 className="mt-4 font-semibold text-gray-900">
                                        Report data will appear here
                                    </h3>

                                    <p className="mt-2 text-sm leading-6 text-gray-500">
                                        The reporting calculations and database integration
                                        for this section will be implemented next.
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </section>
            )}
        </div>
    );
}
