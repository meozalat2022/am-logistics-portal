
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
    ArrowLeft,
    RefreshCw,
    Building2,
    User,
    Calendar,
    Package,
    MapPin,
    FileText,
    MessageSquare,
    History,
    Clock,
    CheckCircle2,
    AlertCircle,
    Download,
    Eye,
    Pencil,
    Save,
    X,
    Plus,
    Trash2,
    Upload,
} from "lucide-react";

const STATUS_STYLES = {
    DRAFT: "bg-gray-100 text-gray-700",
    SUBMITTED: "bg-blue-100 text-blue-700",
    UNDER_REVIEW: "bg-indigo-100 text-indigo-700",
    WAITING_FOR_CUSTOMER: "bg-amber-100 text-amber-800",
    READY_FOR_QUOTATION: "bg-emerald-100 text-emerald-700",
    QUOTED: "bg-purple-100 text-purple-700",
    CLOSED: "bg-slate-200 text-slate-700",
    CANCELLED: "bg-red-100 text-red-700",
};

const STATUS_LABELS = {
    DRAFT: "Draft",
    SUBMITTED: "Submitted",
    UNDER_REVIEW: "Under Review",
    WAITING_FOR_CUSTOMER: "Waiting for Customer",
    READY_FOR_QUOTATION: "Ready for Quotation",
    QUOTED: "Quoted",
    CLOSED: "Closed",
    CANCELLED: "Cancelled",
};

function formatDate(value) {
    if (!value) return "—";

    return new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    }).format(new Date(value));
}

function formatValue(value) {
    if (value === null || value === undefined || value === "") {
        return "—";
    }

    return String(value);
}

function Section({ title, icon: Icon, children, action }) {
    return (
        <section className="overflow-hidden rounded-xl border border-gray-200 bg-white">
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
                <h2 className="flex items-center gap-2 font-semibold text-[#062F5B]">
                    <Icon size={18} />
                    {title}
                </h2>
                {action}
            </div>
            <div className="p-5">{children}</div>
        </section>
    );
}

function DetailItem({ label, value }) {
    return (
        <div className="min-w-0">
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-gray-500">
                {label}
            </p>
            <p className="break-words text-sm font-medium text-gray-800">
                {formatValue(value)}
            </p>
        </div>
    );
}

function EmptyState({ children }) {
    return (
        <div className="rounded-lg border border-dashed border-gray-200 px-4 py-8 text-center text-sm text-gray-500">
            {children}
        </div>
    );
}

export default function RFQDetailsClient({ rfqId, userRole }) {
    const [rfq, setRfq] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState("");
    const [actionError, setActionError] = useState("");
    const [actionLoading, setActionLoading] = useState(false);
    const [informationRequestText, setInformationRequestText] = useState("");
    const [responseTexts, setResponseTexts] = useState({});
    const [showRequestForm, setShowRequestForm] = useState(false);

    const [evidenceFile, setEvidenceFile] = useState(null);
    const [evidenceType, setEvidenceType] = useState("CUSTOMER_EMAIL");
    const [evidenceDescription, setEvidenceDescription] = useState("");
    const [uploadingEvidence, setUploadingEvidence] = useState(false);

    const [editingDraft, setEditingDraft] = useState(false);
    const [draftSaving, setDraftSaving] = useState(false);
    const [draftCustomers, setDraftCustomers] = useState([]);
    const [draftContacts, setDraftContacts] = useState([]);
    const [draftCustomersLoading, setDraftCustomersLoading] = useState(false);
    const [draftForm, setDraftForm] = useState(null);

    const isOperations =
        userRole === "OPERATIONS_SPECIALIST" ||
        userRole === "SUPER_ADMIN";

    const isSales = userRole === "SALES_EXECUTIVE";

    const fetchRFQ = useCallback(async (isRefresh = false) => {
        if (isRefresh) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        setError("");

        try {
            const response = await fetch(`/api/rfqs/${rfqId}`, {
                cache: "no-store",
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to load RFQ details.");
            }

            setRfq(data.rfq);
        } catch (err) {
            setError(err.message || "Unable to load RFQ details.");
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [rfqId]);

    useEffect(() => {
        let cancelled = false;

        async function loadRFQ() {
            try {
                const response = await fetch(`/api/rfqs/${rfqId}`, {
                    cache: "no-store",
                });

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(data.message || "Unable to load RFQ details.");
                }

                if (!cancelled) {
                    setRfq(data.rfq);
                    setError("");
                }
            } catch (err) {
                if (!cancelled) {
                    setError(err.message || "Unable to load RFQ details.");
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        }

        loadRFQ();

        return () => {
            cancelled = true;
        };
    }, [rfqId]);

    async function executeAction(url, body) {
        setActionLoading(true);
        setActionError("");

        try {
            const response = await fetch(url, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(body),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "The action could not be completed.");
            }

            await fetchRFQ(true);
            return true;
        } catch (err) {
            setActionError(err.message || "The action could not be completed.");
            return false;
        } finally {
            setActionLoading(false);
        }
    }

    async function requestInformation() {
        if (!informationRequestText.trim()) {
            setActionError("Please enter the information required.");
            return;
        }

        const success = await executeAction(
            `/api/rfqs/${rfqId}/information-requests`,
            { requestText: informationRequestText.trim() }
        );

        if (success) {
            setInformationRequestText("");
            setShowRequestForm(false);
        }
    }

    async function respondToRequest(requestId) {
        const responseText = responseTexts[requestId]?.trim();

        if (!responseText) {
            setActionError("Please enter your response.");
            return;
        }

        const success = await executeAction(
            `/api/rfqs/${rfqId}/information-requests/${requestId}/response`,
            { responseText }
        );

        if (success) {
            setResponseTexts((current) => ({
                ...current,
                [requestId]: "",
            }));
        }
    }

    async function resolveRequest(requestId) {
        await executeAction(
            `/api/rfqs/${rfqId}/information-requests/${requestId}/resolve`,
            {}
        );
    }

    async function startReview() {
        const confirmed = window.confirm(
            "Start reviewing this RFQ? Its status will change from Submitted to Under Review."
        );

        if (!confirmed) return;

        await executeAction(
            `/api/rfqs/${rfqId}/start-review`,
            {
                comments: "RFQ review started by Operations."
            }
        );
    }

    async function markReadyForQuotation() {
        const confirmed = window.confirm(
            "Confirm that you have reviewed the RFQ and all requirements are complete?"
        );

        if (!confirmed) return;

        await executeAction(
            `/api/rfqs/${rfqId}/ready-for-quotation`,
            { confirmReviewed: true }
        );
    }

    async function openAttachment(attachmentId) {
        setActionError("");

        try {
            const response = await fetch(
                `/api/rfqs/${rfqId}/attachments/${attachmentId}`
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to access attachment.");
            }

            if (data.download?.url) {
                window.open(data.download.url, "_blank", "noopener,noreferrer");
            } else {
                throw new Error("The download link was not returned.");
            }
        } catch (err) {
            setActionError(err.message || "Unable to access attachment.");
        }
    }

    async function uploadCustomerEvidence(event) {
        event.preventDefault();
        setActionError("");

        if (!evidenceFile) {
            setActionError("Please select a file to upload.");
            return;
        }

        if (evidenceType === "OTHER" && !evidenceDescription.trim()) {
            setActionError("Please describe the evidence when selecting Other.");
            return;
        }

        const formData = new FormData();
        formData.append("file", evidenceFile);
        formData.append("category", "CUSTOMER_REQUEST_EVIDENCE");
        formData.append("evidenceType", evidenceType);

        if (evidenceDescription.trim()) {
            formData.append("description", evidenceDescription.trim());
        }

        setUploadingEvidence(true);

        try {
            const response = await fetch(`/api/rfqs/${rfqId}/attachments`, {
                method: "POST",
                body: formData,
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to upload customer evidence.");
            }

            setEvidenceFile(null);
            setEvidenceType("CUSTOMER_EMAIL");
            setEvidenceDescription("");

            const fileInput = document.getElementById("rfq-customer-evidence-file");
            if (fileInput) fileInput.value = "";

            await fetchRFQ(true);
        } catch (err) {
            setActionError(err.message || "Unable to upload customer evidence.");
        } finally {
            setUploadingEvidence(false);
        }
    }

    async function submitRFQ() {
        const confirmed = window.confirm(
            "Submit this RFQ to Operations? You will no longer be able to edit the draft after submission."
        );

        if (!confirmed) return;

        await executeAction(`/api/rfqs/${rfqId}`, {
            comments: "RFQ submitted by Sales.",
        });
    }

    const SERVICE_OPTIONS = [
        "FCL",
        "LCL",
        "AIR_FREIGHT",
        "LAND_TRANSPORTATION",
        "CUSTOMS_CLEARANCE",
        "IOR",
    ];

    const TRANSPORT_OPTIONS = [
        "SEA",
        "AIR",
        "LAND",
        "NOT_APPLICABLE",
    ];

    function createDraftShipment() {
        return {
            id: null,
            origin: "",
            destination: "",
            transportMode: "SEA",
            cargoDescription: "",
            commodity: "",
            quantity: "",
            packageType: "",
            packageCount: "",
            grossWeightKg: "",
            volumeCbm: "",
            lengthCm: "",
            widthCm: "",
            heightCm: "",
            cargoReadyDate: "",
            handlingInstructions: "",
            notes: "",
            services: [],
        };
    }

    async function loadDraftContacts(companyId) {
        if (!companyId) {
            setDraftContacts([]);
            return;
        }

        const response = await fetch(`/api/customers/${companyId}`, {
            cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to load customer contacts.");
        }

        setDraftContacts(
            (data.customer?.contacts || []).filter((contact) => contact.isActive)
        );
    }

    async function openDraftEditor() {
        setActionError("");
        setDraftCustomersLoading(true);

        try {
            const response = await fetch("/api/customers?status=active", {
                cache: "no-store",
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to load customers.");
            }

            setDraftCustomers(data.customers || []);

            const form = {
                companyId: rfq.companyId,
                contactId: rfq.contactId,
                subject: rfq.subject || "",
                customerReference: rfq.customerReference || "",
                shipments: (rfq.shipments || []).map((shipment) => ({
                    id: shipment.id,
                    origin: shipment.origin || "",
                    destination: shipment.destination || "",
                    transportMode: shipment.transportMode || "SEA",
                    cargoDescription: shipment.cargoDescription || "",
                    commodity: shipment.commodity || "",
                    quantity: shipment.quantity?.toString() || "",
                    packageType: shipment.packageType || "",
                    packageCount: shipment.packageCount?.toString() || "",
                    grossWeightKg: shipment.grossWeightKg?.toString() || "",
                    volumeCbm: shipment.volumeCbm?.toString() || "",
                    lengthCm: shipment.lengthCm?.toString() || "",
                    widthCm: shipment.widthCm?.toString() || "",
                    heightCm: shipment.heightCm?.toString() || "",
                    cargoReadyDate: shipment.cargoReadyDate
                        ? new Date(shipment.cargoReadyDate).toISOString().slice(0, 10)
                        : "",
                    handlingInstructions: shipment.handlingInstructions || "",
                    notes: shipment.notes || "",
                    services: (shipment.services || []).map(
                        (service) => service.serviceType
                    ),
                })),
            };

            setDraftForm(form);
            await loadDraftContacts(form.companyId);
            setEditingDraft(true);
        } catch (err) {
            setActionError(err.message || "Unable to open draft editor.");
        } finally {
            setDraftCustomersLoading(false);
        }
    }

    function updateDraftField(field, value) {
        setDraftForm((current) => ({
            ...current,
            [field]: value,
        }));
    }

    async function changeDraftCustomer(companyId) {
        setDraftForm((current) => ({
            ...current,
            companyId,
            contactId: "",
        }));

        try {
            await loadDraftContacts(companyId);
        } catch (err) {
            setActionError(err.message || "Unable to load customer contacts.");
        }
    }

    function updateDraftShipment(index, field, value) {
        setDraftForm((current) => ({
            ...current,
            shipments: current.shipments.map((shipment, i) =>
                i === index ? { ...shipment, [field]: value } : shipment
            ),
        }));
    }

    function toggleDraftService(index, serviceType) {
        setDraftForm((current) => ({
            ...current,
            shipments: current.shipments.map((shipment, i) => {
                if (i !== index) return shipment;

                const exists = shipment.services.includes(serviceType);

                return {
                    ...shipment,
                    services: exists
                        ? shipment.services.filter((item) => item !== serviceType)
                        : [...shipment.services, serviceType],
                };
            }),
        }));
    }

    function addDraftShipment() {
        setDraftForm((current) => ({
            ...current,
            shipments: [...current.shipments, createDraftShipment()],
        }));
    }

    function removeDraftShipment(index) {
        setDraftForm((current) => ({
            ...current,
            shipments: current.shipments.filter((_, i) => i !== index),
        }));
    }

    async function saveDraftChanges(event) {
        event.preventDefault();
        setActionError("");

        if (!draftForm.companyId || !draftForm.contactId) {
            setActionError("Please select a customer and contact person.");
            return;
        }

        if (!draftForm.shipments.length) {
            setActionError("At least one shipment is required.");
            return;
        }

        if (
            draftForm.shipments.some(
                (shipment) => !shipment.origin.trim() || !shipment.destination.trim()
            )
        ) {
            setActionError("Origin and destination are required for every shipment.");
            return;
        }

        setDraftSaving(true);

        try {
            const response = await fetch(`/api/rfqs/${rfqId}`, {
                method: "PATCH",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(draftForm),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Unable to save RFQ changes.");
            }

            setEditingDraft(false);
            setDraftForm(null);
            await fetchRFQ(true);
        } catch (err) {
            setActionError(err.message || "Unable to save RFQ changes.");
        } finally {
            setDraftSaving(false);
        }
    }

    if (loading) {
        return (
            <div className="flex min-h-[400px] items-center justify-center">
                <div className="flex items-center gap-3 text-gray-500">
                    <RefreshCw className="animate-spin" size={20} />
                    Loading RFQ details...
                </div>
            </div>
        );
    }

    if (error || !rfq) {
        return (
            <div className="rounded-xl border border-red-200 bg-red-50 p-6">
                <div className="flex items-center gap-2 font-semibold text-red-700">
                    <AlertCircle size={20} />
                    Unable to load RFQ
                </div>
                <p className="mt-2 text-sm text-red-600">
                    {error || "The requested RFQ could not be found."}
                </p>
                <button
                    onClick={() => fetchRFQ()}
                    className="mt-4 rounded-lg bg-[#062F5B] px-4 py-2 text-sm font-medium text-white"
                >
                    Try Again
                </button>
            </div>
        );
    }

    const informationRequests = rfq.informationRequests || [];
    const attachments = rfq.attachments || [];
    const shipments = rfq.shipments || [];
    const statusHistory = rfq.statusHistory || [];
    const changeLogs = rfq.changeLogs || [];
    const quotations = rfq.quotations || [];

    const openRequests = informationRequests.filter(
        (item) => item.status === "OPEN"
    );

    const respondedRequests = informationRequests.filter(
        (item) => item.status === "RESPONDED"
    );

    const canRequestInformation =
        isOperations &&
        ["SUBMITTED", "UNDER_REVIEW"].includes(rfq.status);

    const canMarkReady =
        isOperations && rfq.status === "UNDER_REVIEW";

    const canEditDraft =
        rfq.status === "DRAFT" &&
        (isSales || userRole === "SUPER_ADMIN");
        const canCreateQuotation =
    ["SUPER_ADMIN", "SALES_EXECUTIVE"].includes(userRole) &&
    ["READY_FOR_QUOTATION", "QUOTED"].includes(rfq.status) &&
    shipments.some((shipment) => (shipment.services || []).length > 0);

    const canUploadCustomerEvidence =
        (isSales || userRole === "SUPER_ADMIN") &&
        ["DRAFT", "WAITING_FOR_CUSTOMER"].includes(rfq.status);

    const hasCustomerEvidence = attachments.some(
        (attachment) => attachment.category === "CUSTOMER_REQUEST_EVIDENCE"
    );

    return (
        <div className="mx-auto w-full max-w-[1800px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <Link
                        href="/rfqs"
                        className="mb-3 inline-flex items-center gap-2 text-sm text-gray-500 hover:text-[#062F5B]"
                    >
                        <ArrowLeft size={16} />
                        Back to RFQs
                    </Link>

                    <h1 className="text-2xl font-bold text-[#062F5B]">
                        {rfq.reference}
                    </h1>
                    <p className="mt-1 text-sm text-gray-500">
                        {rfq.subject || "Customer Request for Quotation"}
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <span
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold ${STATUS_STYLES[rfq.status] || "bg-gray-100 text-gray-700"
                            }`}
                    >
                        {STATUS_LABELS[rfq.status] || rfq.status}
                    </span>

                    {isOperations && rfq.status === "SUBMITTED" && (
                        <button
                            type="button"
                            onClick={startReview}
                            disabled={actionLoading}
                            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            <CheckCircle2 size={16} />
                            {actionLoading ? "Starting Review..." : "Start Review"}
                        </button>
                    )}

                    <button
                        onClick={() => fetchRFQ(true)}
                        disabled={refreshing}
                        className="flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                        <RefreshCw
                            size={16}
                            className={refreshing ? "animate-spin" : ""}
                        />
                        Refresh
                    </button>
                </div>
            </div>

            {(actionError) && (
                <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    {actionError}
                </div>
            )}

            {/* Summary */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-gray-200 bg-white p-4">
                    <p className="text-xs font-medium uppercase text-gray-500">Customer</p>
                    <p className="mt-2 font-semibold text-gray-800">
                        {rfq.company?.companyName || "—"}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                        {rfq.company?.companyCode || ""}
                    </p>
                </div>

                <div className="rounded-xl border border-gray-200 bg-white p-4">
                    <p className="text-xs font-medium uppercase text-gray-500">Created By</p>
                    <p className="mt-2 font-semibold text-gray-800">
                        {rfq.createdBy?.name || "—"}
                    </p>
                </div>

                <div className="rounded-xl border border-gray-200 bg-white p-4">
                    <p className="text-xs font-medium uppercase text-gray-500">Submitted</p>
                    <p className="mt-2 font-semibold text-gray-800">
                        {formatDate(rfq.submittedAt)}
                    </p>
                </div>

                <div className="rounded-xl border border-gray-200 bg-white p-4">
                    <p className="text-xs font-medium uppercase text-gray-500">Shipments</p>
                    <p className="mt-2 font-semibold text-gray-800">
                        {shipments.length}
                    </p>
                </div>
            </div>

            {/* Customer and Contact */}
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <Section title="Customer Information" icon={Building2}>
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                        <DetailItem
                            label="Company"
                            value={rfq.company?.companyName}
                        />
                        <DetailItem
                            label="Company ID"
                            value={rfq.company?.companyCode}
                        />
                        <DetailItem
                            label="Country"
                            value={rfq.company?.country}
                        />
                        <DetailItem
                            label="Website"
                            value={rfq.company?.website}
                        />
                    </div>
                </Section>

                <Section title="Contact Person" icon={User}>
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                        <DetailItem
                            label="Full Name"
                            value={rfq.contact?.fullName}
                        />
                        <DetailItem
                            label="Job Title"
                            value={rfq.contact?.jobTitle}
                        />
                        <DetailItem
                            label="Email"
                            value={rfq.contact?.email}
                        />
                        <DetailItem
                            label="Phone"
                            value={rfq.contact?.phone || rfq.contact?.mobile}
                        />
                        <DetailItem
                            label="WhatsApp"
                            value={rfq.contact?.whatsapp}
                        />
                    </div>
                </Section>
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <DetailItem label="RFQ Reference" value={rfq.reference} />
                <DetailItem label="Customer Reference" value={rfq.customerReference} />

                <div className="sm:col-span-2 rounded-lg border border-blue-100 bg-blue-50/50 p-4">
                    <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Subject
                    </p>
                    <p className="break-words text-sm font-semibold text-[#062F5B]">
                        {formatValue(rfq.subject)}
                    </p>
                </div>

                <DetailItem label="Assigned To" value={rfq.assignedTo?.name} />
                <DetailItem label="Created At" value={formatDate(rfq.createdAt)} />
                <DetailItem
                    label="Last Meaningful Activity"
                    value={formatDate(rfq.lastMeaningfulActivityAt)}
                />
                <DetailItem label="Current Status" value={STATUS_LABELS[rfq.status]} />
            </div>

            {/* Shipments */}
            <Section title="Shipment Requirements" icon={Package}>
                {shipments.length === 0 ? (
                    <EmptyState>No shipment requirements have been added.</EmptyState>
                ) : (
                    <div className="space-y-5">
                        {shipments.map((shipment, index) => (
                            <div
                                key={shipment.id}
                                className="rounded-lg border border-gray-200 p-4"
                            >
                                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                                    <h3 className="font-semibold text-[#062F5B]">
                                        Shipment {index + 1}
                                    </h3>
                                    <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                                        {shipment.transportMode || "—"}
                                    </span>
                                </div>

                                <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <DetailItem label="Origin" value={shipment.origin} />
                                    <DetailItem label="Destination" value={shipment.destination} />
                                    <DetailItem label="Cargo Description" value={shipment.cargoDescription} />
                                    <DetailItem label="Commodity" value={shipment.commodity} />
                                    <DetailItem label="Quantity" value={shipment.quantity} />
                                    <DetailItem label="Package Type" value={shipment.packageType} />
                                    <DetailItem label="Package Count" value={shipment.packageCount} />
                                    <DetailItem label="Gross Weight (KG)" value={shipment.grossWeightKg} />
                                    <DetailItem label="Volume (CBM)" value={shipment.volumeCbm} />
                                    <DetailItem label="Cargo Ready Date" value={formatDate(shipment.cargoReadyDate)} />
                                    <DetailItem label="Dimensions (CM)" value={
                                        [shipment.lengthCm, shipment.widthCm, shipment.heightCm]
                                            .some((value) => value !== null && value !== undefined)
                                            ? `${formatValue(shipment.lengthCm)} × ${formatValue(shipment.widthCm)} × ${formatValue(shipment.heightCm)}`
                                            : "—"
                                    } />
                                </div>

                                <div className="border-t border-gray-100 pt-4">
                                    <p className="mb-2 text-xs font-semibold uppercase text-gray-500">
                                        Requested Services
                                    </p>

                                    <div className="flex flex-wrap gap-2">
                                        {(shipment.services || []).length === 0 ? (
                                            <span className="text-sm text-gray-500">
                                                No services specified.
                                            </span>
                                        ) : (
                                            shipment.services.map((service) => (
                                                <span
                                                    key={service.id}
                                                    className="rounded-md bg-blue-50 px-3 py-1.5 text-xs font-medium text-blue-800"
                                                >
                                                    {service.serviceType}
                                                </span>
                                            ))
                                        )}
                                    </div>
                                </div>

                                {shipment.handlingInstructions && (
                                    <div className="mt-4">
                                        <DetailItem
                                            label="Handling Instructions"
                                            value={shipment.handlingInstructions}
                                        />
                                    </div>
                                )}

                                {shipment.notes && (
                                    <div className="mt-4">
                                        <DetailItem label="Notes" value={shipment.notes} />
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </Section>

            {/* Attachments */}
            <Section title="Attachments & Evidence" icon={FileText}>
                {canUploadCustomerEvidence && (
                    <form
                        onSubmit={uploadCustomerEvidence}
                        className="mb-6 rounded-lg border border-blue-100 bg-blue-50/50 p-4"
                    >
                        <div className="mb-3">
                            <h3 className="text-sm font-semibold text-[#062F5B]">
                                Upload Customer Request Evidence
                            </h3>
                            <p className="mt-1 text-xs text-gray-600">
                                Attach the customer&apos;s original request, email, WhatsApp conversation, or related document.
                            </p>
                        </div>

                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            <div>
                                <label
                                    htmlFor="rfq-customer-evidence-file"
                                    className="mb-1.5 block text-xs font-medium text-gray-700"
                                >
                                    Select File <span className="text-red-500">*</span>
                                </label>

                                <input
                                    id="rfq-customer-evidence-file"
                                    type="file"
                                    onChange={(event) =>
                                        setEvidenceFile(event.target.files?.[0] || null)
                                    }
                                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                                    required
                                />

                                <p className="mt-1 text-xs text-gray-500">
                                    Maximum file size: 20 MB.
                                </p>
                            </div>

                            <div>
                                <label
                                    htmlFor="rfq-evidence-type"
                                    className="mb-1.5 block text-xs font-medium text-gray-700"
                                >
                                    Evidence Type <span className="text-red-500">*</span>
                                </label>

                                <select
                                    id="rfq-evidence-type"
                                    value={evidenceType}
                                    onChange={(event) => setEvidenceType(event.target.value)}
                                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
                                    required
                                >
                                    <option value="CUSTOMER_EMAIL">Customer Email</option>
                                    <option value="WHATSAPP">WhatsApp</option>
                                    <option value="SIGNED_REQUEST">Signed Request</option>
                                    <option value="CUSTOMER_DOCUMENT">Customer Document</option>
                                    <option value="OTHER">Other</option>
                                </select>
                            </div>

                            {evidenceType === "OTHER" && (
                                <div className="md:col-span-2">
                                    <label
                                        htmlFor="rfq-evidence-description"
                                        className="mb-1.5 block text-xs font-medium text-gray-700"
                                    >
                                        Description <span className="text-red-500">*</span>
                                    </label>

                                    <input
                                        id="rfq-evidence-description"
                                        value={evidenceDescription}
                                        onChange={(event) =>
                                            setEvidenceDescription(event.target.value)
                                        }
                                        placeholder="Describe the evidence"
                                        maxLength={1000}
                                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
                                        required
                                    />
                                </div>
                            )}
                        </div>

                        <div className="mt-4 flex justify-end">
                            <button
                                type="submit"
                                disabled={uploadingEvidence || !evidenceFile}
                                className="flex items-center gap-2 rounded-lg bg-[#062F5B] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0a427b] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                <Upload size={16} />
                                {uploadingEvidence ? "Uploading..." : "Upload Evidence"}
                            </button>
                        </div>
                    </form>
                )}

                {attachments.length === 0 ? (
                    <EmptyState>No attachments have been uploaded.</EmptyState>
                ) : (
                    <div className="divide-y divide-gray-100">
                        {attachments.map((attachment) => (
                            <div
                                key={attachment.id}
                                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <div className="rounded-lg bg-blue-50 p-2 text-[#062F5B]">
                                        <FileText size={20} />
                                    </div>

                                    <div className="min-w-0">
                                        <p className="break-all text-sm font-medium text-gray-800">
                                            {attachment.originalFilename}
                                        </p>

                                        <p className="mt-1 text-xs text-gray-500">
                                            {attachment.category}
                                            {attachment.evidenceType
                                                ? ` · ${attachment.evidenceType}`
                                                : ""}
                                        </p>

                                        {attachment.description && (
                                            <p className="mt-1 text-xs text-gray-500">
                                                {attachment.description}
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => openAttachment(attachment.id)}
                                    className="flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
                                >
                                    <Eye size={15} />
                                    View
                                </button>
                            </div>
                        ))}
                    </div>
                )}

                {canEditDraft && (
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-5">
                        <div>
                            <p className="text-sm font-semibold text-gray-800">
                                {hasCustomerEvidence
                                    ? "Customer evidence attached"
                                    : "Customer evidence required"}
                            </p>

                            <p className="mt-1 text-xs text-gray-500">
                                {hasCustomerEvidence
                                    ? "You can now submit this RFQ to Operations."
                                    : "Upload at least one Customer Request Evidence document before submitting."}
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={submitRFQ}
                            disabled={!hasCustomerEvidence || actionLoading || uploadingEvidence}
                            className="rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {actionLoading ? "Submitting..." : "Submit RFQ"}
                        </button>
                    </div>
                )}
            </Section>

            {/* Information Requests */}
            <Section
                title="Information Requests"
                icon={MessageSquare}
                action={
                    canRequestInformation && (
                        <button
                            onClick={() => setShowRequestForm((value) => !value)}
                            className="rounded-lg bg-[#062F5B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#084477]"
                        >
                            {showRequestForm ? "Cancel" : "Request Information"}
                        </button>
                    )
                }
            >
                {showRequestForm && (
                    <div className="mb-5 rounded-lg border border-blue-100 bg-blue-50 p-4">
                        <label className="mb-2 block text-sm font-medium text-gray-700">
                            Information required from the customer
                        </label>
                        <textarea
                            value={informationRequestText}
                            onChange={(event) => setInformationRequestText(event.target.value)}
                            rows={4}
                            maxLength={5000}
                            placeholder="Describe the missing information or clarification required..."
                            className="w-full rounded-lg border border-gray-200 bg-white p-3 text-sm outline-none focus:border-blue-400"
                        />
                        <div className="mt-3 flex justify-end">
                            <button
                                onClick={requestInformation}
                                disabled={actionLoading}
                                className="rounded-lg bg-[#062F5B] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                            >
                                {actionLoading ? "Submitting..." : "Submit Request"}
                            </button>
                        </div>
                    </div>
                )}

                {informationRequests.length === 0 ? (
                    <EmptyState>No information requests have been raised.</EmptyState>
                ) : (
                    <div className="space-y-4">
                        {informationRequests.map((request) => (
                            <div
                                key={request.id}
                                className="rounded-lg border border-gray-200 p-4"
                            >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs text-gray-500">
                                        Requested {formatDate(request.requestedAt)}
                                    </span>
                                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${request.status === "OPEN"
                                        ? "bg-amber-100 text-amber-800"
                                        : request.status === "RESPONDED"
                                            ? "bg-blue-100 text-blue-800"
                                            : "bg-emerald-100 text-emerald-800"
                                        }`}>
                                        {request.status}
                                    </span>
                                </div>

                                <p className="mt-3 whitespace-pre-wrap text-sm text-gray-800">
                                    {request.requestText}
                                </p>

                                {request.responseText && (
                                    <div className="mt-4 rounded-lg bg-gray-50 p-3">
                                        <p className="mb-1 text-xs font-semibold uppercase text-gray-500">
                                            Customer Response
                                        </p>
                                        <p className="whitespace-pre-wrap text-sm text-gray-800">
                                            {request.responseText}
                                        </p>
                                    </div>
                                )}

                                {isSales &&
                                    request.status === "OPEN" &&
                                    rfq.status === "WAITING_FOR_CUSTOMER" && (
                                        <div className="mt-4">
                                            <textarea
                                                rows={3}
                                                value={responseTexts[request.id] || ""}
                                                onChange={(event) =>
                                                    setResponseTexts((current) => ({
                                                        ...current,
                                                        [request.id]: event.target.value,
                                                    }))
                                                }
                                                placeholder="Enter your response..."
                                                className="w-full rounded-lg border border-gray-200 p-3 text-sm outline-none focus:border-blue-400"
                                            />
                                            <div className="mt-2 flex justify-end">
                                                <button
                                                    onClick={() => respondToRequest(request.id)}
                                                    disabled={actionLoading}
                                                    className="rounded-lg bg-[#062F5B] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                                                >
                                                    Submit Response
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                {isOperations && request.status === "RESPONDED" && (
                                    <div className="mt-4 flex justify-end">
                                        <button
                                            onClick={() => resolveRequest(request.id)}
                                            disabled={actionLoading}
                                            className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                                        >
                                            <CheckCircle2 size={15} />
                                            Resolve Request
                                        </button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}

                {isOperations && (
                    <div className="mt-4 flex flex-wrap gap-3 text-xs text-gray-500">
                        <span>{openRequests.length} Open</span>
                        <span>{respondedRequests.length} Awaiting Review</span>
                    </div>
                )}
            </Section>

            {/* Workflow */}
            {canMarkReady && (
                <section className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div>
                            <h2 className="font-semibold text-emerald-900">
                                Ready for Quotation Review
                            </h2>
                            <p className="mt-1 text-sm text-emerald-800">
                                Confirm that the requirements and supporting evidence have been reviewed.
                            </p>
                        </div>

                        <button
                            onClick={markReadyForQuotation}
                            disabled={actionLoading}
                            className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                        >
                            {actionLoading ? "Processing..." : "Mark Ready for Quotation"}
                        </button>
                    </div>
                </section>
            )}

         {/* Quotations */}
<Section
    title="Related Quotations"
    icon={FileText}
    action={
        canCreateQuotation && (
            <Link
                href={`/quotations/new?rfqId=${encodeURIComponent(rfq.id)}`}
                className="inline-flex items-center gap-2 rounded-lg bg-[#062F5B] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#F97808]"
            >
                <Plus size={15} />
                Create Quotation
            </Link>
        )
    }
>
    {quotations.length === 0 ? (
        <EmptyState>
            No quotations have been created from this RFQ.
        </EmptyState>
    ) : (
        <div className="space-y-3">
            {quotations.map((quotation) => (
                <div
                    key={quotation.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gray-200 p-4"
                >
                    <div>
                        <p className="font-semibold text-[#062F5B]">
                            {quotation.reference}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-3">
                            <span
                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                    quotation.status === "DRAFT"
                                        ? "bg-gray-100 text-gray-700"
                                        : quotation.status === "ISSUED"
                                        ? "bg-emerald-100 text-emerald-700"
                                        : "bg-blue-100 text-blue-700"
                                }`}
                            >
                                {quotation.status?.replaceAll("_", " ")}
                            </span>

                            <span className="text-xs text-gray-500">
                                Created: {formatDate(quotation.createdAt)}
                            </span>
                        </div>
                    </div>

                    <Link
                        href={`/quotations/${quotation.id}`}
                        className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-[#062F5B] transition hover:bg-gray-50"
                    >
                        <Eye size={15} />
                        View Quotation
                    </Link>
                </div>
            ))}
        </div>
    )}
</Section>

            {/* Status History */}
            <Section title="Status History" icon={History}>
                {statusHistory.length === 0 ? (
                    <EmptyState>No status history is available.</EmptyState>
                ) : (
                    <div className="space-y-4">
                        {statusHistory.map((item) => (
                            <div key={item.id} className="flex gap-3">
                                <div className="mt-1 rounded-full bg-blue-50 p-2 text-blue-700">
                                    <Clock size={15} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-sm font-semibold text-gray-800">
                                        {item.oldStatus
                                            ? `${STATUS_LABELS[item.oldStatus] || item.oldStatus} → `
                                            : ""}
                                        {STATUS_LABELS[item.newStatus] || item.newStatus}
                                    </p>
                                    <p className="mt-1 text-xs text-gray-500">
                                        {item.changedBy?.name || "System"} · {formatDate(item.changedAt)}
                                    </p>
                                    {item.comments && (
                                        <p className="mt-2 text-sm text-gray-600">
                                            {item.comments}
                                        </p>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </Section>

            {/* Change Log */}
            {isOperations && (
                <Section title="Change Audit Log" icon={History}>
                    {changeLogs.length === 0 ? (
                        <EmptyState>No changes have been recorded.</EmptyState>
                    ) : (
                        <div className="space-y-4">
                            {changeLogs.map((log) => (
                                <div
                                    key={log.id}
                                    className="rounded-lg border border-gray-200 p-4"
                                >
                                    <div className="flex flex-wrap justify-between gap-2">
                                        <p className="font-semibold text-gray-800">
                                            {log.fieldName}
                                        </p>
                                        <span className="text-xs text-gray-500">
                                            {formatDate(log.changedAt)}
                                        </span>
                                    </div>
                                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div>
                                            <p className="text-xs font-medium uppercase text-gray-500">
                                                Previous Value
                                            </p>
                                            <p className="mt-1 break-words text-sm text-gray-700">
                                                {log.oldValue == null
                                                    ? "—"
                                                    : typeof log.oldValue === "object"
                                                        ? JSON.stringify(log.oldValue)
                                                        : String(log.oldValue)}
                                            </p>
                                        </div>
                                        <div>
                                            <p className="text-xs font-medium uppercase text-gray-500">
                                                New Value
                                            </p>
                                            <p className="mt-1 break-words text-sm text-gray-700">
                                                {log.newValue == null
                                                    ? "—"
                                                    : typeof log.newValue === "object"
                                                        ? JSON.stringify(log.newValue)
                                                        : String(log.newValue)}
                                            </p>
                                        </div>
                                    </div>
                                    <p className="mt-3 text-xs text-gray-500">
                                        Changed by: {log.changedBy?.name || "—"}
                                    </p>
                                    <p className="mt-1 text-sm text-gray-600">
                                        Reason: {log.reason}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </Section>
            )}

            {/* Draft Editing */}
            {canEditDraft && (
                <Section
                    title="Draft Editing"
                    icon={Pencil}
                    action={
                        !editingDraft && (
                            <button
                                onClick={openDraftEditor}
                                disabled={draftCustomersLoading}
                                className="flex items-center gap-2 rounded-lg bg-[#062F5B] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                            >
                                <Pencil size={14} />
                                {draftCustomersLoading ? "Loading..." : "Edit Draft"}
                            </button>
                        )
                    }
                >
                    {!editingDraft ? (
                        <p className="text-sm text-gray-600">
                            This RFQ is still a draft. You can edit the customer,
                            contact person, shipment requirements, and requested services.
                        </p>
                    ) : draftForm && (
                        <form onSubmit={saveDraftChanges} className="space-y-6">
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div>
                                    <label className="mb-1 block text-sm font-medium text-gray-700">
                                        Customer
                                    </label>
                                    <select
                                        value={draftForm.companyId}
                                        onChange={(event) => changeDraftCustomer(event.target.value)}
                                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
                                        required
                                    >
                                        <option value="">Select customer</option>
                                        {draftCustomers.map((customer) => (
                                            <option key={customer.id} value={customer.id}>
                                                {customer.companyName} ({customer.companyCode})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-1 block text-sm font-medium text-gray-700">
                                        Contact Person
                                    </label>
                                    <select
                                        value={draftForm.contactId}
                                        onChange={(event) =>
                                            updateDraftField("contactId", event.target.value)
                                        }
                                        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm"
                                        required
                                    >
                                        <option value="">Select contact</option>
                                        {draftContacts.map((contact) => (
                                            <option key={contact.id} value={contact.id}>
                                                {contact.fullName}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="mb-1 block text-sm font-medium text-gray-700">
                                        Subject
                                    </label>
                                    <input
                                        value={draftForm.subject}
                                        onChange={(event) =>
                                            updateDraftField("subject", event.target.value)
                                        }
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                                    />
                                </div>

                                <div>
                                    <label className="mb-1 block text-sm font-medium text-gray-700">
                                        Customer Reference
                                    </label>
                                    <input
                                        value={draftForm.customerReference}
                                        onChange={(event) =>
                                            updateDraftField("customerReference", event.target.value)
                                        }
                                        className="w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm"
                                    />
                                </div>
                            </div>

                            <div className="space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <h3 className="font-semibold text-[#062F5B]">
                                        Shipment Requirements
                                    </h3>

                                    <button
                                        type="button"
                                        onClick={addDraftShipment}
                                        className="flex items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-xs font-semibold text-[#062F5B] hover:bg-blue-50"
                                    >
                                        <Plus size={15} />
                                        Add Shipment
                                    </button>
                                </div>

                                {draftForm.shipments.map((shipment, index) => (
                                    <div
                                        key={shipment.id || `new-${index}`}
                                        className="space-y-4 rounded-lg border border-gray-200 p-4"
                                    >
                                        <div className="flex items-center justify-between gap-3">
                                            <h4 className="font-semibold text-gray-800">
                                                Shipment {index + 1}
                                            </h4>

                                            {draftForm.shipments.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => removeDraftShipment(index)}
                                                    className="flex items-center gap-1 text-xs font-medium text-red-600"
                                                >
                                                    <Trash2 size={14} />
                                                    Remove
                                                </button>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                            {[
                                                ["origin", "Origin", true],
                                                ["destination", "Destination", true],
                                                ["cargoDescription", "Cargo Description"],
                                                ["commodity", "Commodity"],
                                                ["quantity", "Quantity"],
                                                ["packageType", "Package Type"],
                                                ["packageCount", "Package Count"],
                                                ["grossWeightKg", "Gross Weight (KG)"],
                                                ["volumeCbm", "Volume (CBM)"],
                                                ["lengthCm", "Length (CM)"],
                                                ["widthCm", "Width (CM)"],
                                                ["heightCm", "Height (CM)"],
                                            ].map(([field, label, required]) => (
                                                <div key={field}>
                                                    <label className="mb-1 block text-xs font-medium text-gray-600">
                                                        {label}
                                                    </label>
                                                    <input
                                                        type={
                                                            [
                                                                "quantity",
                                                                "packageCount",
                                                                "grossWeightKg",
                                                                "volumeCbm",
                                                                "lengthCm",
                                                                "widthCm",
                                                                "heightCm",
                                                            ].includes(field)
                                                                ? "number"
                                                                : "text"
                                                        }
                                                        min="0"
                                                        step="any"
                                                        required={Boolean(required)}
                                                        value={shipment[field]}
                                                        onChange={(event) =>
                                                            updateDraftShipment(index, field, event.target.value)
                                                        }
                                                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                                    />
                                                </div>
                                            ))}

                                            <div>
                                                <label className="mb-1 block text-xs font-medium text-gray-600">
                                                    Transport Mode
                                                </label>
                                                <select
                                                    value={shipment.transportMode}
                                                    onChange={(event) =>
                                                        updateDraftShipment(index, "transportMode", event.target.value)
                                                    }
                                                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                                                >
                                                    {TRANSPORT_OPTIONS.map((mode) => (
                                                        <option key={mode} value={mode}>{mode}</option>
                                                    ))}
                                                </select>
                                            </div>

                                            <div>
                                                <label className="mb-1 block text-xs font-medium text-gray-600">
                                                    Cargo Ready Date
                                                </label>
                                                <input
                                                    type="date"
                                                    value={shipment.cargoReadyDate}
                                                    onChange={(event) =>
                                                        updateDraftShipment(index, "cargoReadyDate", event.target.value)
                                                    }
                                                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <p className="mb-2 text-xs font-semibold uppercase text-gray-500">
                                                Requested Services
                                            </p>
                                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                                {SERVICE_OPTIONS.map((service) => (
                                                    <label key={service} className="flex items-center gap-2 text-sm text-gray-700">
                                                        <input
                                                            type="checkbox"
                                                            checked={shipment.services.includes(service)}
                                                            onChange={() => toggleDraftService(index, service)}
                                                            className="rounded border-gray-300"
                                                        />
                                                        {service.replaceAll("_", " ")}
                                                    </label>
                                                ))}
                                            </div>
                                        </div>

                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-gray-600">
                                                Handling Instructions
                                            </label>
                                            <textarea
                                                rows={2}
                                                value={shipment.handlingInstructions}
                                                onChange={(event) =>
                                                    updateDraftShipment(index, "handlingInstructions", event.target.value)
                                                }
                                                className="w-full rounded-lg border border-gray-300 p-3 text-sm"
                                            />
                                        </div>

                                        <div>
                                            <label className="mb-1 block text-xs font-medium text-gray-600">
                                                Notes
                                            </label>
                                            <textarea
                                                rows={2}
                                                value={shipment.notes}
                                                onChange={(event) =>
                                                    updateDraftShipment(index, "notes", event.target.value)
                                                }
                                                className="w-full rounded-lg border border-gray-300 p-3 text-sm"
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="flex flex-wrap justify-end gap-3 border-t border-gray-100 pt-4">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEditingDraft(false);
                                        setDraftForm(null);
                                        setActionError("");
                                    }}
                                    disabled={draftSaving}
                                    className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700"
                                >
                                    <X size={16} />
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={draftSaving}
                                    className="flex items-center gap-2 rounded-lg bg-[#062F5B] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
                                >
                                    <Save size={16} />
                                    {draftSaving ? "Saving..." : "Save Changes"}
                                </button>
                            </div>
                        </form>
                    )}
                </Section>
            )}
        </div>
    );
}
