
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
    Search,
    Plus,
    FolderOpen,
    FileText,
    File,
    FileImage,
    FileSpreadsheet,
    FileArchive,
    Download,
    Pencil,
    Archive,
    RefreshCw,
    Loader2,
    Link2,
    X,
    Upload,
    Home,
    Eye,
    Filter,
    ChevronLeft,
    ChevronRight,
    Trash2,
} from "lucide-react";

const CATEGORIES = [
    { value: "CUSTOMER_DOCUMENT", label: "Customer Documents" },
    { value: "COMMERCIAL_DOCUMENT", label: "Commercial Documents" },
    { value: "SHIPPING_DOCUMENT", label: "Shipping Documents" },
    { value: "CUSTOMS_DOCUMENT", label: "Customs Documents" },
    { value: "FINANCIAL_DOCUMENT", label: "Financial Documents" },
    { value: "LEGAL_DOCUMENT", label: "Legal Documents" },
    { value: "INTERNAL_DOCUMENT", label: "Internal Documents" },
    { value: "OTHER", label: "Other" },
];

const PAGE_SIZE = 20;
const ASSOCIATION_TYPES = [
    { value: "company", label: "Customers" },
    { value: "rfq", label: "RFQs" },
    { value: "quotation", label: "Quotations" },
    { value: "operation", label: "Operations" },
];

function formatFileSize(bytes) {
    const size = Number(bytes);

    if (!Number.isFinite(size) || size <= 0) return "—";
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) {
        return `${(size / 1024).toFixed(1)} KB`;
    }

    return `${(size / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(value) {
    if (!value) return "—";

    return new Date(value).toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

function getFileIcon(filename) {
    const extension = filename?.split(".").pop()?.toLowerCase();

    if (["jpg", "jpeg", "png", "gif", "webp", "svg"].includes(extension)) {
        return FileImage;
    }

    if (["xls", "xlsx", "csv"].includes(extension)) {
        return FileSpreadsheet;
    }

    if (["zip", "rar", "7z"].includes(extension)) {
        return FileArchive;
    }

    if (["pdf", "doc", "docx", "txt"].includes(extension)) {
        return FileText;
    }

    return File;
}

function getCategoryLabel(value) {
    return CATEGORIES.find((item) => item.value === value)?.label || value;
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

export default function DocumentsClient({ userRole }) {
    const [documents, setDocuments] = useState([]);
    const [pagination, setPagination] = useState({
        page: 1,
        pageSize: PAGE_SIZE,
        total: 0,
        totalPages: 0,
    });

    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("all");
    const [page, setPage] = useState(1);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [showUpload, setShowUpload] = useState(false);
    const [editingDocument, setEditingDocument] = useState(null);
    const [actionLoading, setActionLoading] = useState(false);
    const [downloadingId, setDownloadingId] = useState("");

    const [uploadForm, setUploadForm] = useState({
        title: "",
        description: "",
        category: "OTHER",
        file: null,
    });

    const [editForm, setEditForm] = useState({
        title: "",
        description: "",
        category: "OTHER",
    });

    const [associationDocument, setAssociationDocument] = useState(null);
    const [associationLinks, setAssociationLinks] = useState({
        company: [],
        rfq: [],
        quotation: [],
        operation: [],
    });

    const [associationType, setAssociationType] = useState("company");
    const [associationSearch, setAssociationSearch] = useState("");
    const [associationOptions, setAssociationOptions] = useState([]);

    const [associationLoading, setAssociationLoading] = useState(false);
    const [associationSearchLoading, setAssociationSearchLoading] = useState(false);
    const [associationActionLoading, setAssociationActionLoading] = useState(false);
    const [associationError, setAssociationError] = useState("");

    const canManage = [
        "SUPER_ADMIN",
        "OPERATIONS_SPECIALIST",
        "OPERATIONS_MANAGER",
    ].includes(userRole);


    const availableAssociationTypes = ASSOCIATION_TYPES.filter((item) => {
        if (
            ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"].includes(userRole)
        ) {
            return true;
        }

        if (userRole === "OPERATIONS_MANAGER") {
            return ["company", "operation"].includes(item.value);
        }

        return false;
    });

    const fetchDocuments = useCallback(async () => {
        try {
            setLoading(true);
            setError("");

            const params = new URLSearchParams({
                page: String(page),
                pageSize: String(PAGE_SIZE),
            });

            if (search.trim()) {
                params.set("search", search.trim());
            }

            if (category !== "all") {
                params.set("category", category);
            }

            const response = await fetch(`/api/documents?${params.toString()}`);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to load documents.");
            }

            setDocuments(data.documents || []);
            setPagination(
                data.pagination || {
                    page,
                    pageSize: PAGE_SIZE,
                    total: 0,
                    totalPages: 0,
                }
            );
        } catch (err) {
            setError(err.message || "Something went wrong.");
        } finally {
            setLoading(false);
        }
    }, [page, search, category]);

    useEffect(() => {
        fetchDocuments();
    }, [fetchDocuments]);

    useEffect(() => {
        setPage(1);
    }, [search, category]);



    useEffect(() => {
        if (!associationDocument || !associationType) {
            setAssociationOptions([]);
            return;
        }

        const controller = new AbortController();

        async function searchAssociationOptions() {
            try {
                setAssociationSearchLoading(true);
                setAssociationError("");

                const params = new URLSearchParams({
                    type: associationType,
                    q: associationSearch.trim(),
                });

                const response = await fetch(
                    `/api/documents/association-options?${params.toString()}`,
                    {
                        signal: controller.signal,
                    }
                );

                const data = await response.json();

                if (!response.ok) {
                    throw new Error(
                        data.error || "Unable to search records."
                    );
                }

                setAssociationOptions(data.options || []);
            } catch (err) {
                if (err.name !== "AbortError") {
                    setAssociationOptions([]);
                    setAssociationError(
                        err.message || "Unable to search records."
                    );
                }
            } finally {
                if (!controller.signal.aborted) {
                    setAssociationSearchLoading(false);
                }
            }
        }

        searchAssociationOptions();

        return () => controller.abort();
    }, [
        associationDocument,
        associationType,
        associationSearch,
    ]);


    function closeUploadModal() {
        if (actionLoading) return;

        setShowUpload(false);
        setUploadForm({
            title: "",
            description: "",
            category: "OTHER",
            file: null,
        });
    }

    function closeEditModal() {
        if (actionLoading) return;

        setEditingDocument(null);
    }

    async function handleUpload(event) {
        event.preventDefault();

        if (!uploadForm.file) {
            setError("Please select a file.");
            return;
        }

        try {
            setActionLoading(true);
            setError("");
            setSuccess("");

            const formData = new FormData();

            formData.append("file", uploadForm.file);
            formData.append("title", uploadForm.title);
            formData.append("description", uploadForm.description);
            formData.append("category", uploadForm.category);

            const response = await fetch("/api/documents/upload", {
                method: "POST",
                body: formData,
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to upload document.");
            }

            closeUploadModal();
            setSuccess("Document uploaded successfully.");
            setPage(1);

            await fetchDocuments();
        } catch (err) {
            setError(err.message || "Upload failed.");
        } finally {
            setActionLoading(false);
        }
    }

    function openEditModal(document) {
        setError("");
        setSuccess("");

        setEditForm({
            title: document.title || "",
            description: document.description || "",
            category: document.category || "OTHER",
        });

        setEditingDocument(document);
    }

    async function handleEdit(event) {
        event.preventDefault();

        if (!editingDocument) return;

        try {
            setActionLoading(true);
            setError("");
            setSuccess("");

            const response = await fetch(
                `/api/documents/${editingDocument.id}`,
                {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(editForm),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to update document.");
            }

            setEditingDocument(null);
            setSuccess("Document updated successfully.");

            await fetchDocuments();
        } catch (err) {
            setError(err.message || "Unable to update document.");
        } finally {
            setActionLoading(false);
        }
    }

    async function handleArchive(document) {
        const confirmed = window.confirm(
            `Archive "${document.title}"?\n\nThe document and its stored file will be retained, but it will disappear from the active repository.`
        );

        if (!confirmed) return;

        try {
            setActionLoading(true);
            setError("");
            setSuccess("");

            const response = await fetch(`/api/documents/${document.id}`, {
                method: "DELETE",
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to archive document.");
            }

            setSuccess("Document archived successfully.");

            await fetchDocuments();
        } catch (err) {
            setError(err.message || "Unable to archive document.");
        } finally {
            setActionLoading(false);
        }
    }

    async function handlePermanentDelete(document) {
        const confirmed = window.confirm(
            `PERMANENTLY DELETE "${document.title}"?\n\n` +
            `WARNING: This action cannot be undone.\n\n` +
            `The document record, all its associations, and its stored file will be permanently deleted.`
        );

        if (!confirmed) return;

        try {
            setActionLoading(true);
            setError("");
            setSuccess("");

            const response = await fetch(
                `/api/documents/${document.id}/permanent-delete`,
                {
                    method: "POST",
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Unable to permanently delete document."
                );
            }

            setSuccess(
                data.fileDeleted
                    ? "Document and stored file permanently deleted."
                    : "Document record deleted, but stored file cleanup failed."
            );

            await fetchDocuments();
        } catch (err) {
            setError(err.message || "Permanent deletion failed.");
        } finally {
            setActionLoading(false);
        }
    }


    async function handleView(document) {
        // Open the tab immediately to avoid browser popup blocking.
        const previewWindow = window.open("about:blank", "_blank");

        if (!previewWindow) {
            setError("Please allow pop-ups to open document previews.");
            return;
        }

        try {
            setDownloadingId(document.id);
            setError("");

            const response = await fetch(
                `/api/documents/${document.id}/download?mode=view`
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || "Unable to preview document.");
            }

            previewWindow.location.href = data.downloadUrl;
        } catch (err) {
            previewWindow.close();
            setError(err.message || "Unable to preview document.");
        } finally {
            setDownloadingId("");
        }
    }



    async function handleDownload(document) {
        try {
            setDownloadingId(document.id);
            setError("");

            const response = await fetch(
                `/api/documents/${document.id}/download?mode=download`
            );

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "Unable to download document.");
            }

            const blob = await response.blob();
            const objectUrl = window.URL.createObjectURL(blob);

            const link = window.document.createElement("a");
            link.href = objectUrl;
            link.download = document.originalFilename || "document";

            window.document.body.appendChild(link);
            link.click();
            link.remove();

            window.URL.revokeObjectURL(objectUrl);
        } catch (err) {
            setError(err.message || "Unable to download document.");
        } finally {
            setDownloadingId("");
        }
    }



    async function fetchDocumentLinks(documentId) {
        const response = await fetch(
            `/api/documents/${documentId}/links`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Unable to load document associations."
            );
        }

        setAssociationLinks({
            company: data.links?.company || [],
            rfq: data.links?.rfq || [],
            quotation: data.links?.quotation || [],
            operation: data.links?.operation || [],
        });
    }

    async function openAssociationModal(document) {
        setError("");
        setSuccess("");
        setAssociationError("");

        setAssociationDocument(document);
        setAssociationType("company");
        setAssociationSearch("");
        setAssociationOptions([]);

        setAssociationLinks({
            company: [],
            rfq: [],
            quotation: [],
            operation: [],
        });

        setAssociationLoading(true);

        try {
            await fetchDocumentLinks(document.id);
        } catch (err) {
            setAssociationError(
                err.message || "Unable to load document associations."
            );
        } finally {
            setAssociationLoading(false);
        }
    }

    function closeAssociationModal() {
        if (associationActionLoading) return;

        setAssociationDocument(null);
        setAssociationSearch("");
        setAssociationOptions([]);
        setAssociationError("");
    }

    async function handleAssociationSubmit(recordId) {
        if (!associationDocument || !recordId) return;

        try {
            setAssociationActionLoading(true);
            setAssociationError("");
            setSuccess("");

            const response = await fetch(
                `/api/documents/${associationDocument.id}/links`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        type: associationType,
                        recordId,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Unable to create association."
                );
            }

            await fetchDocumentLinks(associationDocument.id);

            setAssociationSearch("");
            setAssociationOptions([]);

            setSuccess(
                data.linked
                    ? "Document association added successfully."
                    : "This association already exists."
            );
        } catch (err) {
            setAssociationError(
                err.message || "Unable to add association."
            );
        } finally {
            setAssociationActionLoading(false);
        }
    }

    async function handleAssociationRemoval(recordId) {
        if (!associationDocument || !recordId) return;

        const confirmed = window.confirm(
            "Remove this association?\n\nThe document and its stored file will not be deleted."
        );

        if (!confirmed) return;

        try {
            setAssociationActionLoading(true);
            setAssociationError("");
            setSuccess("");

            const response = await fetch(
                `/api/documents/${associationDocument.id}/links`,
                {
                    method: "DELETE",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        type: associationType,
                        recordId,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Unable to remove association."
                );
            }

            await fetchDocumentLinks(associationDocument.id);

            setSuccess(
                "Association removed. The document and stored file were preserved."
            );
        } catch (err) {
            setAssociationError(
                err.message || "Unable to remove association."
            );
        } finally {
            setAssociationActionLoading(false);
        }
    }



    const totalDocuments = pagination.total || 0;

    const categoryCount = CATEGORIES.length;

    return (
        <div className="min-h-screen bg-[#f5f7fa]">
            <main className="mx-auto max-w-[1500px] p-5 md:p-8">
               

               <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
    <div>
        <p className="mb-1 text-sm font-medium text-slate-400">
            Workspace / Documents
        </p>

        <h1 className="text-2xl font-bold text-[#062F5B] md:text-3xl">
            Documents Repository
        </h1>

        <p className="mt-2 text-sm text-slate-500">
            Centralized access to company documents and records.
        </p>
    </div>

    <div className="flex flex-wrap items-center gap-3">
        <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-[#062F5B] shadow-sm transition hover:bg-slate-50"
        >
            <Home size={17} />
            Home
        </Link>

        {canManage && (
            <button
                type="button"
                onClick={() => {
                    setError("");
                    setSuccess("");
                    setShowUpload(true);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#062F5B] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0a427b]"
            >
                <Plus size={18} />
                Upload Document
            </button>
        )}
    </div>
</div>

                <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <SummaryCard
                        title="Total Documents"
                        value={totalDocuments}
                        icon={<FolderOpen size={20} />}
                    />

                    <SummaryCard
                        title="Available Categories"
                        value={categoryCount}
                        icon={<Filter size={20} />}
                    />
                </div>

                {error && (
                    <div className="mb-5 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600">
                        <span>{error}</span>
                        <button
                            type="button"
                            onClick={() => setError("")}
                            aria-label="Dismiss error"
                        >
                            <X size={17} />
                        </button>
                    </div>
                )}

                {success && (
                    <div className="mb-5 flex items-start justify-between gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
                        <span>{success}</span>
                        <button
                            type="button"
                            onClick={() => setSuccess("")}
                            aria-label="Dismiss success message"
                        >
                            <X size={17} />
                        </button>
                    </div>
                )}

                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 md:flex-row md:items-center">
                        <div>
                            <h2 className="font-bold text-slate-800">
                                All Documents
                            </h2>

                            <p className="mt-1 text-xs text-slate-400">
                                Search, filter, and manage accessible documents.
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
                                    placeholder="Search documents..."
                                    value={search}
                                    onChange={(event) => setSearch(event.target.value)}
                                    className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-[#062F5B] sm:w-64"
                                />
                            </div>

                            <select
                                value={category}
                                onChange={(event) => setCategory(event.target.value)}
                                className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-[#062F5B]"
                            >
                                <option value="all">All Categories</option>

                                {CATEGORIES.map((item) => (
                                    <option key={item.value} value={item.value}>
                                        {item.label}
                                    </option>
                                ))}
                            </select>

                            <button
                                type="button"
                                onClick={fetchDocuments}
                                disabled={loading}
                                title="Refresh documents"
                                className="flex items-center justify-center rounded-lg border border-slate-200 px-3 py-2.5 text-slate-500 transition hover:bg-slate-50 disabled:opacity-50"
                            >
                                <RefreshCw
                                    size={17}
                                    className={loading ? "animate-spin" : ""}
                                />
                            </button>
                        </div>
                    </div>

                    {loading ? (
                        <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-400">
                            <Loader2 size={20} className="animate-spin" />
                            Loading documents...
                        </div>
                    ) : documents.length === 0 ? (
                        <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
                            <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
                                <FolderOpen size={26} />
                            </div>

                            <h3 className="font-semibold text-slate-700">
                                No documents found
                            </h3>

                            <p className="mt-2 max-w-sm text-sm text-slate-400">
                                {search || category !== "all"
                                    ? "Try changing your search terms or category filter."
                                    : "There are no documents available in your repository yet."}
                            </p>

                            {canManage && !search && category === "all" && (
                                <button
                                    type="button"
                                    onClick={() => setShowUpload(true)}
                                    className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#F97808] px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-600"
                                >
                                    <Upload size={16} />
                                    Upload First Document
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full min-w-[1050px] text-left">
                                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-400">
                                    <tr>
                                        <th className="px-5 py-4 font-semibold">
                                            Document
                                        </th>
                                        <th className="px-5 py-4 font-semibold">
                                            Category
                                        </th>
                                        <th className="px-5 py-4 font-semibold">
                                            File Size
                                        </th>
                                        <th className="px-5 py-4 font-semibold">
                                            Uploaded By
                                        </th>
                                        <th className="px-5 py-4 font-semibold">
                                            Upload Date
                                        </th>
                                        <th className="px-5 py-4 font-semibold">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>

                                <tbody className="divide-y divide-slate-100">
                                    {documents.map((document) => {
                                        const FileIcon = getFileIcon(
                                            document.originalFilename
                                        );

                                        return (
                                            <tr
                                                key={document.id}
                                                className="transition hover:bg-slate-50/70"
                                            >
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#062F5B]">
                                                            <FileIcon size={19} />
                                                        </div>

                                                        <div className="min-w-0">
                                                            <p className="max-w-[320px] truncate text-sm font-semibold text-slate-800">
                                                                {document.title}
                                                            </p>

                                                            <p className="mt-1 max-w-[320px] truncate text-xs text-slate-400">
                                                                {document.originalFilename}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="px-5 py-4">
                                                    <span className="inline-flex rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-medium text-[#062F5B]">
                                                        {getCategoryLabel(document.category)}
                                                    </span>
                                                </td>

                                                <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">
                                                    {formatFileSize(document.sizeBytes)}
                                                </td>

                                                <td className="px-5 py-4">
                                                    <p className="text-xs font-medium text-slate-700">
                                                        {document.uploadedBy?.name || "—"}
                                                    </p>

                                                    <p className="mt-1 text-xs text-slate-400">
                                                        {document.uploadedBy?.email || ""}
                                                    </p>
                                                </td>

                                                <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">
                                                    {formatDate(document.createdAt)}
                                                </td>

                                                <td className="px-5 py-4">

                                                    <div className="flex items-center gap-2">
                                                        {/* View */}
                                                        <button
                                                            type="button"
                                                            onClick={() => handleView(document)}
                                                            disabled={downloadingId === document.id}
                                                            title="View in new tab"
                                                            className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-[#062F5B] disabled:opacity-50"
                                                        >
                                                            {downloadingId === document.id ? (
                                                                <Loader2 size={15} className="animate-spin" />
                                                            ) : (
                                                                <Eye size={15} />
                                                            )}
                                                        </button>

                                                        {/* Download */}
                                                        <button
                                                            type="button"
                                                            onClick={() => handleDownload(document)}
                                                            disabled={downloadingId === document.id}
                                                            title="Download original file"
                                                            className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:border-green-200 hover:bg-green-50 hover:text-green-700 disabled:opacity-50"
                                                        >
                                                            <Download size={15} />
                                                        </button>

                                                        <button
                                                            type="button"
                                                            onClick={() => openAssociationModal(document)}
                                                            disabled={actionLoading}
                                                            title="Manage document associations"
                                                            className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:border-purple-200 hover:bg-purple-50 hover:text-purple-700 disabled:opacity-50"
                                                        >
                                                            <Link2 size={15} />
                                                        </button>

                                                        {canManage && (
                                                            <>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditModal(document)}
                                                                    disabled={actionLoading}
                                                                    title="Edit metadata"
                                                                    className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:border-orange-200 hover:bg-orange-50 hover:text-[#F97808] disabled:opacity-50"
                                                                >
                                                                    <Pencil size={15} />
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleArchive(document)}
                                                                    disabled={actionLoading}
                                                                    title="Archive"
                                                                    className="rounded-lg border border-slate-200 p-2 text-slate-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                                                                >
                                                                    <Archive size={15} />
                                                                </button>


                                                                {userRole === "SUPER_ADMIN" && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handlePermanentDelete(document)}
                                                                        disabled={actionLoading}
                                                                        title="Permanently delete document"
                                                                        className="rounded-lg border border-red-200 p-2 text-red-600 transition hover:border-red-300 hover:bg-red-50 disabled:opacity-50"
                                                                    >
                                                                        <Trash2 size={15} />
                                                                    </button>
                                                                )}
                                                            </>
                                                        )}
                                                    </div>

                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {!loading && pagination.totalPages > 0 && (
                        <div className="flex flex-col justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
                            <p className="text-xs text-slate-400">
                                Showing {documents.length} of {pagination.total} documents
                            </p>

                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                                    disabled={page <= 1}
                                    className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    <ChevronLeft size={15} />
                                    Previous
                                </button>

                                <span className="px-2 text-xs text-slate-500">
                                    Page {pagination.page} of {pagination.totalPages}
                                </span>

                                <button
                                    type="button"
                                    onClick={() =>
                                        setPage((current) =>
                                            Math.min(pagination.totalPages, current + 1)
                                        )
                                    }
                                    disabled={page >= pagination.totalPages}
                                    className="flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                                >
                                    Next
                                    <ChevronRight size={15} />
                                </button>
                            </div>
                        </div>
                    )}
                </section>
            </main>

            {showUpload && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
                    <div className="my-auto w-full max-w-xl rounded-2xl bg-white shadow-xl">
                        <div className="flex items-center justify-between border-b border-slate-100 p-5">
                            <div>
                                <h2 className="text-lg font-bold text-[#062F5B]">
                                    Upload Document
                                </h2>
                                <p className="mt-1 text-xs text-slate-400">
                                    Add a document to the central repository.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={closeUploadModal}
                                disabled={actionLoading}
                                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <form onSubmit={handleUpload} className="space-y-5 p-5">
                            <div>
                                <label className="mb-2 block text-xs font-semibold text-slate-600">
                                    Select File *
                                </label>

                                <input
                                    type="file"
                                    required
                                    onChange={(event) =>
                                        setUploadForm((current) => ({
                                            ...current,
                                            file: event.target.files?.[0] || null,
                                            title:
                                                current.title ||
                                                event.target.files?.[0]?.name ||
                                                "",
                                        }))
                                    }
                                    className="block w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#062F5B]"
                                />

                                <p className="mt-2 text-xs text-slate-400">
                                    Maximum file size: 20 MB.
                                </p>
                            </div>

                            <div>
                                <label className="mb-2 block text-xs font-semibold text-slate-600">
                                    Document Title *
                                </label>

                                <input
                                    type="text"
                                    required
                                    maxLength={250}
                                    value={uploadForm.title}
                                    onChange={(event) =>
                                        setUploadForm((current) => ({
                                            ...current,
                                            title: event.target.value,
                                        }))
                                    }
                                    placeholder="Enter document title"
                                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                                />
                            </div>

                            <div>
                                <label className="mb-2 block text-xs font-semibold text-slate-600">
                                    Category *
                                </label>

                                <select
                                    value={uploadForm.category}
                                    onChange={(event) =>
                                        setUploadForm((current) => ({
                                            ...current,
                                            category: event.target.value,
                                        }))
                                    }
                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                                >
                                    {CATEGORIES.map((item) => (
                                        <option key={item.value} value={item.value}>
                                            {item.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-2 block text-xs font-semibold text-slate-600">
                                    Description
                                </label>

                                <textarea
                                    rows={3}
                                    maxLength={5000}
                                    value={uploadForm.description}
                                    onChange={(event) =>
                                        setUploadForm((current) => ({
                                            ...current,
                                            description: event.target.value,
                                        }))
                                    }
                                    placeholder="Optional document description"
                                    className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                                />
                            </div>

                            <div className="rounded-lg border border-blue-100 bg-blue-50 p-3">
                                <p className="text-xs leading-relaxed text-blue-800">
                                    This upload will initially be saved as a general document.
                                    You can associate it with business records through the
                                    document association management feature.
                                </p>
                            </div>

                            <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-4 sm:flex-row">
                                <button
                                    type="button"
                                    onClick={closeUploadModal}
                                    disabled={actionLoading}
                                    className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={actionLoading || !uploadForm.file}
                                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#F97808] px-5 py-2.5 text-sm font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {actionLoading ? (
                                        <Loader2 size={17} className="animate-spin" />
                                    ) : (
                                        <Upload size={17} />
                                    )}
                                    {actionLoading ? "Uploading..." : "Upload Document"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {editingDocument && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
                    <div className="my-auto w-full max-w-xl rounded-2xl bg-white shadow-xl">
                        <div className="flex items-center justify-between border-b border-slate-100 p-5">
                            <div>
                                <h2 className="text-lg font-bold text-[#062F5B]">
                                    Edit Document
                                </h2>
                                <p className="mt-1 text-xs text-slate-400">
                                    Update document metadata.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={closeEditModal}
                                disabled={actionLoading}
                                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <form onSubmit={handleEdit} className="space-y-5 p-5">
                            <div>
                                <label className="mb-2 block text-xs font-semibold text-slate-600">
                                    Document Title *
                                </label>

                                <input
                                    type="text"
                                    required
                                    maxLength={250}
                                    value={editForm.title}
                                    onChange={(event) =>
                                        setEditForm((current) => ({
                                            ...current,
                                            title: event.target.value,
                                        }))
                                    }
                                    className="w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                                />
                            </div>

                            <div>
                                <label className="mb-2 block text-xs font-semibold text-slate-600">
                                    Category
                                </label>

                                <select
                                    value={editForm.category}
                                    onChange={(event) =>
                                        setEditForm((current) => ({
                                            ...current,
                                            category: event.target.value,
                                        }))
                                    }
                                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                                >
                                    {CATEGORIES.map((item) => (
                                        <option key={item.value} value={item.value}>
                                            {item.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="mb-2 block text-xs font-semibold text-slate-600">
                                    Description
                                </label>

                                <textarea
                                    rows={3}
                                    maxLength={5000}
                                    value={editForm.description}
                                    onChange={(event) =>
                                        setEditForm((current) => ({
                                            ...current,
                                            description: event.target.value,
                                        }))
                                    }
                                    className="w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                                />
                            </div>

                            <div className="flex flex-col-reverse justify-end gap-3 border-t border-slate-100 pt-4 sm:flex-row">
                                <button
                                    type="button"
                                    onClick={closeEditModal}
                                    disabled={actionLoading}
                                    className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={actionLoading}
                                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#062F5B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0a427b] disabled:opacity-50"
                                >
                                    {actionLoading && (
                                        <Loader2 size={17} className="animate-spin" />
                                    )}
                                    Save Changes
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}


            {associationDocument && (
                <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4">
                    <div className="my-auto w-full max-w-3xl rounded-2xl bg-white shadow-xl">

                        {/* Header */}
                        <div className="flex items-center justify-between border-b border-slate-100 p-5">
                            <div>
                                <h2 className="text-lg font-bold text-[#062F5B]">
                                    Manage Associations
                                </h2>

                                <p className="mt-1 text-sm text-slate-500">
                                    {associationDocument.title}
                                </p>

                                <p className="mt-1 text-xs text-slate-400">
                                    Connect this document to customers and business records.
                                </p>
                            </div>

                            <button
                                type="button"
                                onClick={closeAssociationModal}
                                disabled={associationActionLoading}
                                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"
                            >
                                <X size={19} />
                            </button>
                        </div>

                        <div className="space-y-5 p-5">

                            {/* Association types */}
                            <div>
                                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    Record Type
                                </p>

                                <div className="flex flex-wrap gap-2">
                                    {availableAssociationTypes.map((item) => (
                                        <button
                                            key={item.value}
                                            type="button"
                                            onClick={() => {
                                                setAssociationType(item.value);
                                                setAssociationSearch("");
                                                setAssociationOptions([]);
                                                setAssociationError("");
                                            }}
                                            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${associationType === item.value
                                                ? "bg-[#062F5B] text-white"
                                                : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                                                }`}
                                        >
                                            {item.label}

                                            <span className="ml-2 opacity-75">
                                                {associationLinks[item.value]?.length || 0}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Existing associations */}
                            <div className="rounded-xl border border-slate-200">
                                <div className="border-b border-slate-100 px-4 py-3">
                                    <h3 className="text-sm font-bold text-slate-700">
                                        Existing Associations
                                    </h3>
                                </div>

                                <div className="max-h-64 overflow-y-auto p-3">
                                    {associationLoading ? (
                                        <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-400">
                                            <Loader2 size={18} className="animate-spin" />
                                            Loading associations...
                                        </div>
                                    ) : associationLinks[associationType]?.length === 0 ? (
                                        <p className="py-8 text-center text-sm text-slate-400">
                                            No records linked to this document yet.
                                        </p>
                                    ) : (
                                        <div className="space-y-2">
                                            {associationLinks[associationType]?.map((link) => {
                                                let title = "";
                                                let details = "";

                                                if (associationType === "company") {
                                                    title = `${link.companyCode} — ${link.companyName}`;
                                                    details = link.companyName;
                                                } else if (associationType === "rfq") {
                                                    title = link.reference;
                                                    details = [
                                                        link.subject,
                                                        link.companyName,
                                                        link.status,
                                                    ].filter(Boolean).join(" • ");
                                                } else if (associationType === "quotation") {
                                                    title = link.reference;
                                                    details = [
                                                        link.customerName,
                                                        link.status,
                                                        `Revision ${link.revisionNumber}`,
                                                    ].filter(Boolean).join(" • ");
                                                } else if (associationType === "operation") {
                                                    title = link.reference;
                                                    details = [
                                                        link.title,
                                                        link.companyName,
                                                        link.status,
                                                    ].filter(Boolean).join(" • ");
                                                }

                                                return (
                                                    <div
                                                        key={link.recordId}
                                                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3"
                                                    >
                                                        <div className="min-w-0">
                                                            <p className="truncate text-sm font-semibold text-slate-700">
                                                                {title}
                                                            </p>

                                                            <p className="mt-1 truncate text-xs text-slate-400">
                                                                {details}
                                                            </p>
                                                        </div>

                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleAssociationRemoval(link.recordId)
                                                            }
                                                            disabled={associationActionLoading}
                                                            title="Remove association"
                                                            className="shrink-0 rounded-lg border border-red-100 p-2 text-red-500 transition hover:bg-red-50 disabled:opacity-50"
                                                        >
                                                            {associationActionLoading ? (
                                                                <Loader2
                                                                    size={15}
                                                                    className="animate-spin"
                                                                />
                                                            ) : (
                                                                <X size={15} />
                                                            )}
                                                        </button>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Add association */}
                            <div className="rounded-xl border border-slate-200">
                                <div className="border-b border-slate-100 px-4 py-3">
                                    <h3 className="text-sm font-bold text-slate-700">
                                        Add Association
                                    </h3>

                                    <p className="mt-1 text-xs text-slate-400">
                                        Search for a record and connect it to this document.
                                    </p>
                                </div>

                                <div className="space-y-3 p-4">
                                    <div className="relative">
                                        <Search
                                            size={17}
                                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                        />

                                        <input
                                            type="text"
                                            value={associationSearch}
                                            onChange={(event) =>
                                                setAssociationSearch(event.target.value)
                                            }
                                            placeholder={`Search ${ASSOCIATION_TYPES.find(
                                                (item) => item.value === associationType
                                            )?.label || "records"
                                                }...`}
                                            maxLength={100}
                                            className="w-full rounded-lg border border-slate-200 py-3 pl-10 pr-4 text-sm outline-none transition focus:border-[#062F5B]"
                                        />
                                    </div>

                                    {associationError && (
                                        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-600">
                                            {associationError}
                                        </div>
                                    )}

                                    <div className="max-h-56 overflow-y-auto">
                                        {associationSearchLoading ? (
                                            <div className="flex items-center justify-center gap-2 py-6 text-sm text-slate-400">
                                                <Loader2 size={17} className="animate-spin" />
                                                Searching records...
                                            </div>
                                        ) : associationOptions.filter(
                                            (option) =>
                                                !associationLinks[associationType]?.some(
                                                    (link) => link.recordId === option.id
                                                )
                                        ).length === 0 ? (
                                            <p className="py-6 text-center text-sm text-slate-400">
                                                No available records found.
                                            </p>
                                        ) : (
                                            <div className="space-y-2">
                                                {associationOptions
                                                    .filter(
                                                        (option) =>
                                                            !associationLinks[associationType]?.some(
                                                                (link) => link.recordId === option.id
                                                            )
                                                    )
                                                    .map((option) => (
                                                        <div
                                                            key={option.id}
                                                            className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 p-3 transition hover:bg-slate-50"
                                                        >
                                                            <div className="min-w-0">
                                                                <p className="truncate text-sm font-semibold text-slate-700">
                                                                    {option.label}
                                                                </p>

                                                                <p className="mt-1 truncate text-xs text-slate-400">
                                                                    {option.details}
                                                                </p>
                                                            </div>

                                                            <button
                                                                type="button"
                                                                onClick={() =>
                                                                    handleAssociationSubmit(option.id)
                                                                }
                                                                disabled={associationActionLoading}
                                                                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#062F5B] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#0a427b] disabled:opacity-50"
                                                            >
                                                                <Plus size={14} />
                                                                Add
                                                            </button>
                                                        </div>
                                                    ))}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Footer */}
                            <div className="flex justify-end border-t border-slate-100 pt-4">
                                <button
                                    type="button"
                                    onClick={closeAssociationModal}
                                    disabled={associationActionLoading}
                                    className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                                >
                                    Close
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

        </div>
    );
}
