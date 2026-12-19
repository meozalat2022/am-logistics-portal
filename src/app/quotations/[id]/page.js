
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
    ArrowLeft,
    FileText,
    Calculator,
    Package,
    Pencil,
} from "lucide-react";
import CreateRevisionButton from "./CreateRevisionButton";
import SubmitForApprovalButton from "./SubmitForApprovalButton";
import ApprovalDecisionPanel from "./ApprovalDecisionPanel";
import IssueQuotationButton from "./IssueQuotationButton";
import CustomerRejectionButton from "./CustomerRejectionButton";
import CustomerAcceptanceButton from "./CustomerAcceptanceButton";

export const instant = false;

const allowedRoles = [
    "SUPER_ADMIN",
    "SALES_EXECUTIVE",
    "OPERATIONS_SPECIALIST",
    "FINANCE",
];

const actionRoles = ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"];

function formatMoney(value, currency = "USD") {
    return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(Number(value || 0));
}

function formatDate(value) {
    if (!value) return "—";

    return new Date(value).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "long",
        year: "numeric",
    });
}

function statusStyle(status) {
    const styles = {
        DRAFT: "bg-slate-100 text-slate-700",
        PENDING_APPROVAL: "bg-amber-50 text-amber-700",
        APPROVED: "bg-blue-50 text-blue-700",
        ISSUED: "bg-indigo-50 text-indigo-700",
        ACCEPTED: "bg-green-50 text-green-700",
        REJECTED: "bg-red-50 text-red-700",
        EXPIRED: "bg-orange-50 text-orange-700",
        SUPERSEDED: "bg-purple-50 text-purple-700",
        CANCELLED: "bg-slate-100 text-slate-500",
    };

    return styles[status] || "bg-slate-100 text-slate-700";
}

function InfoCard({ title, value, icon }) {
    return (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex items-center justify-between">
                <p className="text-sm text-slate-500">{title}</p>
                <div className="rounded-lg bg-blue-50 p-2 text-[#062F5B]">
                    {icon}
                </div>
            </div>
            <p className="text-xl font-bold text-[#062F5B]">{value}</p>
        </div>
    );
}

function Section({ title, description, children }) {
    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
            <div className="mb-5">
                <h2 className="font-bold text-slate-800">{title}</h2>
                {description && (
                    <p className="mt-1 text-xs text-slate-400">{description}</p>
                )}
            </div>
            {children}
        </section>
    );
}

function Detail({ label, value }) {
    return (
        <div>
            <p className="text-xs text-slate-400">{label}</p>
            <p className="mt-1 break-words text-sm font-medium text-slate-700">
                {value || "—"}
            </p>
        </div>
    );
}

export default async function QuotationDetailsPage({ params }) {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
        redirect("/login");
    }

    if (!allowedRoles.includes(session.user.role)) {
        redirect("/");
    }

    const { id } = await params;

    const quotation = await prisma.quotation.findUnique({
        where: { id },
        include: {
            company: true,
            contact: true,
            createdBy: true,
            items: {
                orderBy: {
                    sortOrder: "asc",
                },
            },
            approvals: {
                include: {
                    assignedTo: true,
                    decidedBy: true,
                },
            },
            acceptance: true,
            rejection: true,
            snapshot: true,
        },
    });

    if (!quotation) {
        notFound();
    }

    const currency = quotation.calculationCurrency;
    const canManage = actionRoles.includes(session.user.role);

    const cooApproval = quotation.approvals.find(
        (approval) => approval.requiredApprover === "COO"
    );

    const margin = Number(quotation.grossProfitMargin || 0);

    const requiresApproval = margin < 10;

    const canSubmit =
        canManage && quotation.status === "DRAFT";

    const canApprove =
        session.user.role === "SUPER_ADMIN" &&
        quotation.status === "PENDING_APPROVAL";

    const canIssue =
        canManage &&
        (
            (requiresApproval &&
                quotation.status === "APPROVED" &&
                cooApproval?.decision === "APPROVED") ||
            (!requiresApproval &&
                quotation.status === "DRAFT")
        ) &&
        !quotation.snapshot;

    const canRejectCustomer =
        canManage &&
        quotation.status === "ISSUED" &&
        !quotation.acceptance &&
        !quotation.rejection;

    const canAcceptCustomer =
        canManage &&
        quotation.status === "ISSUED" &&
        !quotation.acceptance &&
        !quotation.rejection;

    return (
        <div className="min-h-screen bg-[#f5f7fa]">
            <main className="mx-auto max-w-[1500px] space-y-6 p-5 md:p-8">
                <div>
                    <Link
                        href="/quotations"
                        className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#062F5B]"
                    >
                        <ArrowLeft size={17} />
                        Back to Quotations
                    </Link>

                    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                        <div>
                            <p className="mb-1 text-sm font-medium text-slate-400">
                                Commercial / Quotations / Details
                            </p>

                            <div className="flex flex-wrap items-center gap-3">
                                <h1 className="text-2xl font-bold text-[#062F5B] md:text-3xl">
                                    {quotation.reference}
                                </h1>

                                <span
                                    className={`rounded-full px-3 py-1 text-xs font-semibold ${statusStyle(
                                        quotation.status
                                    )}`}
                                >
                                    {quotation.status.replaceAll("_", " ")}
                                </span>

                                {quotation.status === "DRAFT" &&
                                    canManage && (
                                        <Link
                                            href={`/quotations/${quotation.id}/edit`}
                                            className="inline-flex items-center gap-2 rounded-lg bg-[#062F5B] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#F97808]"
                                        >
                                            <Pencil size={16} />
                                            Edit Quotation
                                        </Link>
                                    )}

                                {[
                                    "ISSUED",
                                    "REJECTED",
                                    "EXPIRED",
                                    "SUPERSEDED",
                                ].includes(quotation.status) &&
                                    canManage && (
                                        <CreateRevisionButton
                                            quotationId={quotation.id}
                                        />
                                    )}

                                {quotation.snapshot && (
                                    <Link
                                        href={`/quotations/${quotation.id}/pdf`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-2 rounded-lg bg-[#F97808] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#e66b05]"
                                    >
                                        <FileText size={16} />
                                        Download PDF
                                    </Link>
                                )}
                            </div>

                            <p className="mt-2 text-sm text-slate-500">
                                Quotation revision {quotation.revisionNumber}
                                {quotation.revisionReason
                                    ? ` · ${quotation.revisionReason}`
                                    : ""}
                            </p>
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm shadow-sm">
                            <p className="text-xs text-slate-400">Created on</p>
                            <p className="mt-1 font-semibold text-slate-700">
                                {formatDate(quotation.createdAt)}
                            </p>
                        </div>
                    </div>
                </div>


                {(canSubmit || canApprove || canIssue || canRejectCustomer || canAcceptCustomer) && (<Section
                    title="Quotation Actions"
                    description="Submission, approval, issuance, and customer response workflow."
                >
                    <div className="flex flex-col items-start gap-4">
                        {canSubmit && (
                            <SubmitForApprovalButton
                                quotationId={quotation.id}
                            />
                        )}

                        {canApprove && (
                            <ApprovalDecisionPanel
                                quotationId={quotation.id}
                            />
                        )}

                        {canIssue && (
                            <IssueQuotationButton
                                quotationId={quotation.id}
                            />
                        )}

                        {canAcceptCustomer && (
                            <CustomerAcceptanceButton
                                quotationId={quotation.id}
                            />
                        )}

                        {canRejectCustomer && (
                            <CustomerRejectionButton
                                quotationId={quotation.id}
                            />
                        )}
                    </div>
                </Section>
                )}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <InfoCard
                        title="Total Amount"
                        value={formatMoney(quotation.totalAmount, currency)}
                        icon={<FileText size={19} />}
                    />
                    <InfoCard
                        title="Total Cost"
                        value={formatMoney(quotation.totalCostBase, currency)}
                        icon={<Package size={19} />}
                    />
                    <InfoCard
                        title="Gross Profit"
                        value={formatMoney(quotation.grossProfitBase, currency)}
                        icon={<Calculator size={19} />}
                    />
                    <InfoCard
                        title="GP Margin"
                        value={`${Number(quotation.grossProfitMargin || 0).toFixed(2)}%`}
                        icon={<Calculator size={19} />}
                    />
                </div>

                <Section
                    title="Customer Information"
                    description="Customer and quotation recipient details."
                >
                    <div className="grid gap-6 md:grid-cols-3">
                        <Detail
                            label="Company Name"
                            value={quotation.company?.companyName || quotation.customerNameSnapshot}
                        />
                        <Detail
                            label="Company ID"
                            value={quotation.company?.companyCode}
                        />
                        <Detail
                            label="Address"
                            value={quotation.customerAddressSnapshot}
                        />
                        <Detail
                            label="Contact Person"
                            value={
                                quotation.contact?.fullName ||
                                quotation.contactNameSnapshot
                            }
                        />
                        <Detail
                            label="Contact Email"
                            value={
                                quotation.contact?.email ||
                                quotation.contactEmailSnapshot
                            }
                        />
                        <Detail
                            label="Contact Mobile"
                            value={quotation.contact?.mobile}
                        />
                    </div>
                </Section>

                <Section
                    title="Quotation Information"
                    description="Commercial details and validity."
                >
                    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                        <Detail label="Reference" value={quotation.reference} />
                        <Detail label="Revision" value={quotation.revisionNumber} />
                        <Detail label="Calculation Currency" value={currency} />
                        <Detail label="Validity" value={`${quotation.validityDays} days`} />
                        <Detail label="Issue Date" value={formatDate(quotation.issuedAt)} />
                        <Detail label="Valid Until" value={formatDate(quotation.validUntil)} />
                        <Detail label="Created By" value={quotation.createdBy?.name} />
                        <Detail label="Created On" value={formatDate(quotation.createdAt)} />
                    </div>
                </Section>

                <Section
                    title="Services & Pricing"
                    description="Service breakdown, original currencies, and converted financial values."
                >
                    <div className="space-y-5">
                        {quotation.items.map((item, index) => (
                            <div
                                key={item.id}
                                className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 md:p-5"
                            >
                                <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                                    <div>
                                        <h3 className="font-bold text-[#062F5B]">
                                            Service Line {index + 1}
                                        </h3>
                                        <p className="mt-1 text-xs text-slate-500">
                                            {item.serviceType.replaceAll("_", " ")} ·{" "}
                                            {item.transportMode.replaceAll("_", " ")}
                                        </p>
                                    </div>

                                    <span className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-slate-600">
                                        {item.currency}
                                    </span>
                                </div>

                                <p className="mb-5 text-sm text-slate-700">
                                    {item.description}
                                </p>

                                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                                    <Detail label="Origin" value={item.origin} />
                                    <Detail label="Destination" value={item.destination} />
                                    <Detail label="Quantity" value={String(item.quantity)} />
                                    <Detail label="Package Type" value={item.packageType} />
                                    <Detail label="Package Count" value={item.packageCount} />
                                    <Detail
                                        label="Gross Weight"
                                        value={
                                            item.grossWeightKg
                                                ? `${item.grossWeightKg} kg`
                                                : "—"
                                        }
                                    />
                                    <Detail
                                        label="Volume"
                                        value={item.volumeCbm ? `${item.volumeCbm} CBM` : "—"}
                                    />
                                    <Detail
                                        label="Exchange Rate"
                                        value={String(item.exchangeRateToCalculationCurrency)}
                                    />
                                </div>

                                <div className="mt-5 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2 lg:grid-cols-4">
                                    <Detail
                                        label="Unit Cost"
                                        value={formatMoney(item.unitCost, item.currency)}
                                    />
                                    <Detail
                                        label="Unit Selling Price"
                                        value={formatMoney(item.unitSellingPrice, item.currency)}
                                    />
                                    <Detail
                                        label="Total Cost"
                                        value={formatMoney(item.totalCost, item.currency)}
                                    />
                                    <Detail
                                        label="Total Revenue"
                                        value={formatMoney(item.totalSellingPrice, item.currency)}
                                    />
                                    <Detail
                                        label={`Cost in ${currency}`}
                                        value={formatMoney(item.costInCalculationCurrency, currency)}
                                    />
                                    <Detail
                                        label={`Revenue in ${currency}`}
                                        value={formatMoney(item.revenueInCalculationCurrency, currency)}
                                    />
                                    <Detail
                                        label={`Gross Profit in ${currency}`}
                                        value={formatMoney(item.grossProfit, currency)}
                                    />
                                    <Detail
                                        label="GP Margin"
                                        value={`${Number(item.grossProfitMargin || 0).toFixed(2)}%`}
                                    />
                                </div>

                                {item.internalNotes && (
                                    <div className="mt-4 rounded-lg border border-amber-100 bg-amber-50 p-3">
                                        <p className="text-xs font-semibold text-amber-800">
                                            Internal Notes
                                        </p>
                                        <p className="mt-1 whitespace-pre-wrap text-sm text-amber-900">
                                            {item.internalNotes}
                                        </p>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </Section>

                <Section
                    title="Financial Summary"
                    description={`All consolidated figures are in ${currency}.`}
                >
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <InfoCard
                            title="Subtotal"
                            value={formatMoney(quotation.subtotal, currency)}
                            icon={<Calculator size={19} />}
                        />
                        <InfoCard
                            title="Discount"
                            value={formatMoney(quotation.discountAmount, currency)}
                            icon={<Calculator size={19} />}
                        />
                        <InfoCard
                            title="Tax"
                            value={formatMoney(quotation.taxAmount, currency)}
                            icon={<Calculator size={19} />}
                        />
                        <InfoCard
                            title="Total Amount"
                            value={formatMoney(quotation.totalAmount, currency)}
                            icon={<FileText size={19} />}
                        />
                    </div>

                    <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50/50 p-5">
                        <div className="grid gap-5 sm:grid-cols-3">
                            <Detail
                                label="Total Cost"
                                value={formatMoney(quotation.totalCostBase, currency)}
                            />
                            <Detail
                                label="Total Revenue"
                                value={formatMoney(quotation.totalRevenueBase, currency)}
                            />
                            <Detail
                                label="Gross Profit"
                                value={formatMoney(quotation.grossProfitBase, currency)}
                            />
                        </div>
                        <div className="mt-5 border-t border-blue-100 pt-4">
                            <Detail
                                label="Gross Profit Margin"
                                value={`${Number(quotation.grossProfitMargin || 0).toFixed(2)}%`}
                            />
                        </div>
                    </div>
                </Section>

                <Section
                    title="Terms & Notes"
                    description="Commercial terms and internal information."
                >
                    <div className="grid gap-6 md:grid-cols-2">
                        <Detail label="Payment Terms" value={quotation.paymentTerms} />
                        <Detail label="Customer Terms" value={quotation.customerTerms} />
                        <div className="md:col-span-2">
                            <Detail label="Internal Notes" value={quotation.internalNotes} />
                        </div>
                    </div>
                </Section>

                <Section
                    title="Workflow History"
                    description="Internal approval, customer acceptance, and customer rejection records."
                >
                    {quotation.approvals.length === 0 &&
                        !quotation.acceptance &&
                        !quotation.rejection ? (
                        <p className="text-sm text-slate-400">
                            No workflow records have been created.
                        </p>
                    ) : (
                        <div className="space-y-4">
                            {quotation.approvals.map((approval) => (
                                <div
                                    key={approval.id}
                                    className="rounded-lg border border-slate-200 p-4"
                                >
                                    <p className="font-semibold text-slate-700">
                                        {approval.requiredApprover} Internal Approval
                                    </p>
                                    <p className="mt-1 text-sm text-slate-500">
                                        Decision: {approval.decision}
                                    </p>
                                    <p className="mt-1 text-xs text-slate-400">
                                        Assigned to: {approval.assignedTo?.name || "—"} · Decided
                                        by: {approval.decidedBy?.name || "—"}
                                    </p>
                                    {approval.comments && (
                                        <p className="mt-2 text-sm text-slate-600">
                                            {approval.comments}
                                        </p>
                                    )}
                                    {approval.decisionDate && (
                                        <p className="mt-1 text-xs text-slate-400">
                                            Decision date: {formatDate(approval.decisionDate)}
                                        </p>
                                    )}
                                </div>
                            ))}

                            {quotation.acceptance && (
                                <div className="rounded-lg border border-green-200 bg-green-50 p-4">
                                    <p className="font-semibold text-green-800">
                                        Customer Acceptance
                                    </p>
                                    <p className="mt-1 text-sm text-green-700">
                                        Accepted by: {quotation.acceptance.acceptedByName}
                                    </p>
                                    {quotation.acceptance.acceptedByEmail && (
                                        <p className="mt-1 text-sm text-green-700">
                                            Email: {quotation.acceptance.acceptedByEmail}
                                        </p>
                                    )}
                                    <p className="mt-1 text-xs text-green-700">
                                        Acceptance date: {formatDate(quotation.acceptance.acceptanceDate)}
                                    </p>
                                </div>
                            )}

                            {quotation.rejection && (
                                <div className="rounded-lg border border-red-200 bg-red-50 p-4">
                                    <p className="font-semibold text-red-800">
                                        Customer Rejection
                                    </p>

                                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                        <Detail
                                            label="Rejected By"
                                            value={quotation.rejection.rejectedByName}
                                        />
                                        <Detail
                                            label="Customer Email"
                                            value={quotation.rejection.rejectedByEmail}
                                        />
                                        <Detail
                                            label="Rejection Date"
                                            value={formatDate(quotation.rejection.rejectionDate)}
                                        />
                                    </div>

                                    <div className="mt-4 border-t border-red-200 pt-3">
                                        <p className="text-xs font-semibold text-red-700">
                                            Rejection Reason
                                        </p>
                                        <p className="mt-1 whitespace-pre-wrap text-sm text-red-800">
                                            {quotation.rejection.rejectionReason}
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </Section>

                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <Link
                        href="/quotations"
                        className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                    >
                        <ArrowLeft size={17} />
                        Back to Quotations
                    </Link>

                    <div className="text-xs text-slate-400">
                        Created by {quotation.createdBy?.name || "—"} on{" "}
                        {formatDate(quotation.createdAt)}
                    </div>
                </div>
            </main>
        </div>
    );
}
