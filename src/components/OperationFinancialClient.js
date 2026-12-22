
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  RefreshCw,
  Plus,
  Trash2,
  Wallet,
  CalendarDays,
  Receipt,
  AlertCircle,
  CheckCircle2,
  Clock,
  Ban,
} from "lucide-react";

const CURRENCIES = ["USD", "EUR", "EGP", "GBP", "AED", "SAR", "CNY"];

const PAYMENT_METHODS = [
  { value: "BANK_TRANSFER", label: "Bank Transfer" },
  { value: "CASH", label: "Cash" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "CARD", label: "Card" },
  { value: "OTHER", label: "Other" },
];

function todayString() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function formatDate(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function formatDateTime(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function formatAmount(value, currency = "USD") {
  const amount = Number(value || 0);

  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number.isFinite(amount) ? amount : 0);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

function formatLabel(value) {
  return String(value || "")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function statusStyle(status) {
  const styles = {
    PAID: "bg-green-50 text-green-700",
    FULLY_PAID: "bg-green-50 text-green-700",
    PARTIALLY_PAID: "bg-amber-50 text-amber-700",
    UPCOMING: "bg-blue-50 text-blue-700",
    OVERDUE: "bg-red-50 text-red-700",
    UNPAID: "bg-red-50 text-red-700",
    POSTED: "bg-green-50 text-green-700",
    VOIDED: "bg-gray-100 text-gray-600",
  };

  return styles[status] || "bg-gray-100 text-gray-600";
}

function SummaryCard({ label, value, icon: Icon, description, valueClass = "" }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-gray-500">{label}</p>
          <p className={`mt-2 text-xl font-bold text-[#062F5B] ${valueClass}`}>
            {value}
          </p>
          {description && (
            <p className="mt-1 text-xs text-gray-500">{description}</p>
          )}
        </div>

        <div className="rounded-lg bg-blue-50 p-2.5 text-[#062F5B]">
          <Icon size={20} />
        </div>
      </div>
    </div>
  );
}

export default function OperationFinancialClient({
  operationId,
  userRole,
}) {
  const canManage = ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"].includes(userRole);

  const [operation, setOperation] = useState(null);
  const [financialRecord, setFinancialRecord] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showSetupForm, setShowSetupForm] = useState(false);
  const [showCollectionForm, setShowCollectionForm] = useState(false);

  // Initial financial record form
  const [totalAmountDue, setTotalAmountDue] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [financialNotes, setFinancialNotes] = useState("");
  const [installments, setInstallments] = useState([
    {
      description: "First payment",
      amount: "",
      dueDate: "",
    },
  ]);

  // Collection form
  const [collectionAmount, setCollectionAmount] = useState("");
  const [collectedAt, setCollectedAt] = useState(todayString());
  const [paymentMethod, setPaymentMethod] = useState("BANK_TRANSFER");
  const [collectionReference, setCollectionReference] = useState("");
  const [collectionNotes, setCollectionNotes] = useState("");
  const [allocations, setAllocations] = useState([]);

  const fetchFinancialRecord = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/operation-financials/${encodeURIComponent(operationId)}`,
        { cache: "no-store" }
      );

      const data = await response.json();

      if (response.status === 404) {
        setOperation(data.operation || null);
        setFinancialRecord(null);
        setShowSetupForm(canManage);
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to load the financial record."
        );
      }

      setOperation(data.operation || null);
      setFinancialRecord(data.financialRecord || null);
      setShowSetupForm(false);
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [operationId, canManage]);

  useEffect(() => {
    fetchFinancialRecord();
  }, [fetchFinancialRecord]);

  function resetMessages() {
    setError("");
    setSuccess("");
  }

  function updateInstallment(index, field, value) {
    setInstallments((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      )
    );
  }

  function addInstallment() {
    setInstallments((current) => [
      ...current,
      {
        description: "",
        amount: "",
        dueDate: "",
      },
    ]);
  }

  function removeInstallment(index) {
    setInstallments((current) =>
      current.filter((_, itemIndex) => itemIndex !== index)
    );
  }

  async function handleCreateFinancialRecord(event) {
    event.preventDefault();
    resetMessages();

    if (!totalAmountDue || Number(totalAmountDue) <= 0) {
      setError("Enter a valid total amount due.");
      return;
    }

    if (installments.length === 0) {
      setError("At least one payment installment is required.");
      return;
    }

    if (
      installments.some(
        (item) =>
          !item.amount ||
          Number(item.amount) <= 0 ||
          !item.dueDate
      )
    ) {
      setError("Complete the amount and due date for every installment.");
      return;
    }

    const installmentTotal = installments.reduce(
      (sum, item) => sum + Math.round(Number(item.amount) * 100),
      0
    );

    const expectedTotal = Math.round(Number(totalAmountDue) * 100);

    if (installmentTotal !== expectedTotal) {
      setError(
        "The total of all installments must equal the total amount due."
      );
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/operation-financials", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          operationId,
          totalAmountDue,
          currency,
          notes: financialNotes,
          installments: installments.map((item) => ({
            description: item.description,
            amount: item.amount,
            dueDate: item.dueDate,
          })),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to create the financial record."
        );
      }

      setSuccess("Financial record created successfully.");
      setShowSetupForm(false);
      await fetchFinancialRecord();
    } catch (err) {
      setError(err.message || "Failed to create the financial record.");
    } finally {
      setSaving(false);
    }
  }

  function updateAllocation(index, field, value) {
    setAllocations((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      )
    );
  }

  function addAllocation() {
    setAllocations((current) => [
      ...current,
      {
        installmentId: "",
        amount: "",
      },
    ]);
  }

  function removeAllocation(index) {
    setAllocations((current) =>
      current.filter((_, itemIndex) => itemIndex !== index)
    );
  }

  function openCollectionForm() {
    resetMessages();
    setCollectionAmount("");
    setCollectedAt(todayString());
    setPaymentMethod("BANK_TRANSFER");
    setCollectionReference("");
    setCollectionNotes("");
    setAllocations([]);
    setShowCollectionForm(true);
  }

  async function handleCreateCollection(event) {
    event.preventDefault();
    resetMessages();

    if (!collectionAmount || Number(collectionAmount) <= 0) {
      setError("Enter a valid collection amount.");
      return;
    }

    const validAllocations = allocations.filter(
      (item) => item.installmentId && item.amount
    );

    if (
      allocations.some(
        (item) => !item.installmentId || !item.amount
      )
    ) {
      setError("Complete or remove every allocation row.");
      return;
    }

    const allocationTotal = validAllocations.reduce(
      (sum, item) => sum + Math.round(Number(item.amount) * 100),
      0
    );

    const collectionTotal = Math.round(Number(collectionAmount) * 100);

    if (allocationTotal > collectionTotal) {
      setError("The allocated amount cannot exceed the collection amount.");
      return;
    }

    const duplicateInstallments = new Set(
      validAllocations.map((item) => item.installmentId)
    );

    if (duplicateInstallments.size !== validAllocations.length) {
      setError("Each installment can only appear once in a collection.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(
        `/api/operation-financials/${encodeURIComponent(operationId)}/collections`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: collectionAmount,
            collectedAt: collectedAt
              ? new Date(`${collectedAt}T12:00:00`).toISOString()
              : undefined,
            paymentMethod,
            reference: collectionReference,
            notes: collectionNotes,
            allocations: validAllocations.map((item) => ({
              installmentId: item.installmentId,
              amount: item.amount,
            })),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Failed to record the collection."
        );
      }

      setSuccess("Collection recorded successfully.");
      setShowCollectionForm(false);
      await fetchFinancialRecord();
    } catch (err) {
      setError(err.message || "Failed to record the collection.");
    } finally {
      setSaving(false);
    }
  }

  async function handleVoidCollection(collectionId) {
    resetMessages();

    const reason = window.prompt(
      "Enter the reason for voiding this collection:"
    );

    if (reason === null) return;

    if (!reason.trim()) {
      setError("A reason is required to void a collection.");
      return;
    }

    if (
      !window.confirm(
        "Are you sure you want to void this collection? This action will be recorded in the audit history."
      )
    ) {
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(
        `/api/operation-financials/${encodeURIComponent(operationId)}/collections/${encodeURIComponent(collectionId)}/void`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reason: reason.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to void the collection.");
      }

      setSuccess("Collection voided successfully.");
      await fetchFinancialRecord();
    } catch (err) {
      setError(err.message || "Failed to void the collection.");
    } finally {
      setSaving(false);
    }
  }

  const summary = financialRecord?.financialSummary;
  const recordInstallments = financialRecord?.installments || [];
  const collections = financialRecord?.collections || [];
  const recordCurrency = financialRecord?.currency || "USD";

  const allocationTotal = allocations.reduce(
    (sum, item) => sum + (Number(item.amount) || 0),
    0
  );

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-[1600px] px-4 py-12 text-center text-sm text-gray-500 sm:px-6 lg:px-8">
        Loading financial information...
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/financial-tracking"
            className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-gray-500 hover:text-[#062F5B]"
          >
            <ArrowLeft size={16} />
            Back to Financial Tracking
          </Link>

          <h1 className="text-2xl font-bold text-[#062F5B]">
            Operation Financial Details
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Manage customer receivables, payment installments, and collections.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchFinancialRecord}
          disabled={loading || saving}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      {/* Messages */}
      {error && (
        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Operation Information */}
      {operation && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 font-semibold text-gray-800">
            Operation Information
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-xs text-gray-500">Operation Reference</p>
              <p className="mt-1 font-semibold text-[#062F5B]">
                {operation.reference}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Customer</p>
              <p className="mt-1 font-medium text-gray-800">
                {operation.company?.companyName || "—"}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Customer Code</p>
              <p className="mt-1 font-medium text-gray-800">
                {operation.company?.companyCode || "—"}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Operation Title</p>
              <p className="mt-1 font-medium text-gray-800">
                {operation.title || "—"}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* No financial record */}
      {!financialRecord && !showSetupForm && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 text-amber-700" size={22} />

            <div>
              <h2 className="font-semibold text-amber-900">
                Financial record not found
              </h2>
              <p className="mt-1 text-sm text-amber-800">
                No financial record is currently available for this operation.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Initial Setup Form */}
      {!financialRecord && showSetupForm && canManage && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-[#062F5B]">
              Set Up Financial Record
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Enter the agreed customer receivable and divide it into payment installments.
            </p>
          </div>

          <form onSubmit={handleCreateFinancialRecord} className="space-y-6">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Total Amount Due *
                </label>
                <input
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={totalAmountDue}
                  onChange={(event) => setTotalAmountDue(event.target.value)}
                  required
                  placeholder="0.00"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Currency *
                </label>
                <select
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value)}
                  className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                >
                  {CURRENCIES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Notes
                </label>
                <input
                  type="text"
                  value={financialNotes}
                  onChange={(event) => setFinancialNotes(event.target.value)}
                  maxLength={2000}
                  placeholder="Optional notes"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-semibold text-gray-800">
                    Payment Installments
                  </h3>
                  <p className="text-xs text-gray-500">
                    Installment amounts must equal the total amount due.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={addInstallment}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#062F5B] px-3 py-2 text-sm font-medium text-[#062F5B] hover:bg-blue-50"
                >
                  <Plus size={16} />
                  Add Installment
                </button>
              </div>

              {installments.map((item, index) => (
                <div
                  key={index}
                  className="grid grid-cols-1 items-end gap-3 rounded-lg border border-gray-200 p-4 md:grid-cols-[1.3fr_1fr_1fr_auto]"
                >
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-600">
                      Description
                    </label>
                    <input
                      type="text"
                      value={item.description}
                      onChange={(event) =>
                        updateInstallment(index, "description", event.target.value)
                      }
                      maxLength={255}
                      placeholder="e.g. Advance payment"
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-600">
                      Amount *
                    </label>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={item.amount}
                      onChange={(event) =>
                        updateInstallment(index, "amount", event.target.value)
                      }
                      required
                      placeholder="0.00"
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-600">
                      Due Date *
                    </label>
                    <input
                      type="date"
                      value={item.dueDate}
                      onChange={(event) =>
                        updateInstallment(index, "dueDate", event.target.value)
                      }
                      required
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => removeInstallment(index)}
                    disabled={installments.length === 1}
                    title="Remove installment"
                    className="inline-flex h-10 items-center justify-center rounded-lg border border-red-200 px-3 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-gray-600">
                Installment total:{" "}
                <strong className="text-[#062F5B]">
                  {formatAmount(
                    installments.reduce(
                      (sum, item) => sum + (Number(item.amount) || 0),
                      0
                    ),
                    currency
                  )}
                </strong>
              </p>

              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#F97808] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#e66d05] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving..." : "Create Financial Record"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Financial Record */}
      {financialRecord && (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SummaryCard
              label="Total Amount Due"
              value={formatAmount(summary?.totalAmountDue, recordCurrency)}
              icon={Wallet}
              description="Agreed customer receivable"
            />

            <SummaryCard
              label="Total Collected"
              value={formatAmount(summary?.totalCollected, recordCurrency)}
              icon={Receipt}
              description="Posted collections only"
              valueClass="text-green-700"
            />

            <SummaryCard
              label="Remaining Balance"
              value={formatAmount(summary?.remainingBalance, recordCurrency)}
              icon={Clock}
              description="Outstanding customer receivable"
            />

            <SummaryCard
              label="Overdue Balance"
              value={formatAmount(summary?.overdueBalance, recordCurrency)}
              icon={AlertCircle}
              description="Outstanding overdue installments"
              valueClass="text-red-700"
            />
          </div>

          {/* Collection Progress */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="font-semibold text-gray-800">
                Collection Progress
              </h2>

              <span className="text-lg font-bold text-[#062F5B]">
                {Number(summary?.collectionPercentage || 0).toFixed(2)}%
              </span>
            </div>

            <div className="h-3 overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-[#F97808] transition-all"
                style={{
                  width: `${Math.min(
                    100,
                    Math.max(0, Number(summary?.collectionPercentage || 0))
                  )}%`,
                }}
              />
            </div>

            <div className="mt-3 flex flex-wrap justify-between gap-2 text-xs text-gray-500">
              <span>
                Allocated:{" "}
                {formatAmount(summary?.totalAllocated, recordCurrency)}
              </span>
              <span>
                Unallocated collections:{" "}
                {formatAmount(summary?.unallocatedCollections, recordCurrency)}
              </span>
            </div>
          </div>

          {/* Record Details */}
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <h2 className="mb-4 font-semibold text-gray-800">
              Financial Record Information
            </h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs text-gray-500">Currency</p>
                <p className="mt-1 font-medium text-gray-800">
                  {recordCurrency}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">Created By</p>
                <p className="mt-1 font-medium text-gray-800">
                  {financialRecord.createdBy?.name || "—"}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">Created At</p>
                <p className="mt-1 font-medium text-gray-800">
                  {formatDateTime(financialRecord.createdAt)}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">Last Updated</p>
                <p className="mt-1 font-medium text-gray-800">
                  {formatDateTime(financialRecord.updatedAt)}
                </p>
              </div>
            </div>

            {financialRecord.notes && (
              <div className="mt-4 border-t border-gray-100 pt-4">
                <p className="text-xs text-gray-500">Notes</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-gray-700">
                  {financialRecord.notes}
                </p>
              </div>
            )}
          </div>

          {/* Installments */}
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex items-center gap-2 border-b border-gray-200 px-5 py-4">
              <CalendarDays size={19} className="text-[#062F5B]" />
              <h2 className="font-semibold text-gray-800">
                Payment Installments
              </h2>
              <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-600">
                {recordInstallments.length}
              </span>
            </div>

            {recordInstallments.length === 0 ? (
              <p className="p-8 text-center text-sm text-gray-500">
                No installments found.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[850px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-5 py-3">Description</th>
                      <th className="px-5 py-3">Due Date</th>
                      <th className="px-5 py-3 text-right">Amount</th>
                      <th className="px-5 py-3 text-right">Allocated</th>
                      <th className="px-5 py-3 text-right">Outstanding</th>
                      <th className="px-5 py-3 text-right">Overdue</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {recordInstallments.map((item) => (
                      <tr key={item.id} className="hover:bg-gray-50">
                        <td className="px-5 py-4 font-medium text-gray-800">
                          {item.description || "Payment installment"}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                          {formatDate(item.dueDate)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-right text-gray-800">
                          {formatAmount(item.amount, recordCurrency)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-right text-green-700">
                          {formatAmount(item.allocatedAmount, recordCurrency)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-right font-medium text-gray-800">
                          {formatAmount(item.outstandingAmount, recordCurrency)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-right text-red-700">
                          {formatAmount(item.overdueAmount, recordCurrency)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(item.paymentStatus)}`}
                          >
                            {formatLabel(item.paymentStatus)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Collections */}
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-gray-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Receipt size={19} className="text-[#062F5B]" />
                <h2 className="font-semibold text-gray-800">
                  Collection Transactions
                </h2>
                <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-600">
                  {collections.length}
                </span>
              </div>

              {canManage && (
                <button
                  type="button"
                  onClick={openCollectionForm}
                  disabled={saving || Number(summary?.remainingBalance || 0) <= 0}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#F97808] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#e66d05] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus size={17} />
                  Record Collection
                </button>
              )}
            </div>

            {collections.length === 0 ? (
              <div className="p-10 text-center">
                <Receipt size={32} className="mx-auto mb-3 text-gray-300" />
                <p className="font-medium text-gray-700">
                  No collection transactions
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Collections recorded against this operation will appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                    <tr>
                      <th className="px-5 py-3">Collection Date</th>
                      <th className="px-5 py-3">Amount</th>
                      <th className="px-5 py-3">Payment Method</th>
                      <th className="px-5 py-3">Reference</th>
                      <th className="px-5 py-3">Allocated</th>
                      <th className="px-5 py-3">Unallocated</th>
                      <th className="px-5 py-3">Recorded By</th>
                      <th className="px-5 py-3">Status</th>
                      {canManage && (
                        <th className="px-5 py-3">Action</th>
                      )}
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {collections.map((item) => (
                      <tr key={item.id} className="hover:bg-gray-50">
                        <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                          {formatDate(item.collectedAt)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 font-semibold text-gray-800">
                          {formatAmount(item.amount, recordCurrency)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                          {formatLabel(item.paymentMethod)}
                        </td>

                        <td className="px-5 py-4 text-gray-600">
                          {item.reference || "—"}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-green-700">
                          {formatAmount(item.allocatedAmount, recordCurrency)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-gray-700">
                          {formatAmount(item.unallocatedAmount, recordCurrency)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4 text-gray-600">
                          {item.createdBy?.name || "—"}
                        </td>

                        <td className="whitespace-nowrap px-5 py-4">
                          <span
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(item.status)}`}
                          >
                            {formatLabel(item.status)}
                          </span>
                        </td>

                        {canManage && (
                          <td className="whitespace-nowrap px-5 py-4">
                            {item.status === "POSTED" ? (
                              <button
                                type="button"
                                onClick={() => handleVoidCollection(item.id)}
                                disabled={saving}
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 hover:text-red-800 disabled:opacity-50"
                              >
                                <Ban size={15} />
                                Void
                              </button>
                            ) : (
                              <span className="text-xs text-gray-400">
                                No action
                              </span>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {collections.some((item) => item.notes || item.voidReason) && (
              <div className="space-y-3 border-t border-gray-100 p-5">
                <h3 className="text-sm font-semibold text-gray-700">
                  Collection Notes and Audit Details
                </h3>

                {collections
                  .filter((item) => item.notes || item.voidReason)
                  .map((item) => (
                    <div
                      key={item.id}
                      className="rounded-lg border border-gray-100 bg-gray-50 p-3"
                    >
                      <p className="text-xs font-semibold text-gray-700">
                        {item.reference || item.id}
                      </p>

                      {item.notes && (
                        <p className="mt-1 whitespace-pre-wrap text-sm text-gray-600">
                          {item.notes}
                        </p>
                      )}

                      {item.voidReason && (
                        <div className="mt-2 border-t border-gray-200 pt-2">
                          <p className="text-xs font-semibold text-red-700">
                            Void reason
                          </p>
                          <p className="mt-1 whitespace-pre-wrap text-sm text-gray-600">
                            {item.voidReason}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            Voided by: {item.voidedBy?.name || "—"}
                            {" · "}
                            {formatDateTime(item.voidedAt)}
                          </p>
                        </div>
                      )}
                    </div>
                  ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Collection Form */}
      {showCollectionForm && canManage && financialRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
          <div className="my-auto w-full max-w-3xl rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold text-[#062F5B]">
                  Record Customer Collection
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Remaining receivable:{" "}
                  {formatAmount(summary?.remainingBalance, recordCurrency)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowCollectionForm(false)}
                className="rounded-lg px-3 py-2 text-sm text-gray-500 hover:bg-gray-100"
              >
                Close
              </button>
            </div>

            <form
              onSubmit={handleCreateCollection}
              className="max-h-[75vh] space-y-5 overflow-y-auto p-5"
            >
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Collection Amount ({recordCurrency}) *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    max={summary?.remainingBalance || undefined}
                    value={collectionAmount}
                    onChange={(event) => setCollectionAmount(event.target.value)}
                    required
                    placeholder="0.00"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Collection Date *
                  </label>
                  <input
                    type="date"
                    value={collectedAt}
                    onChange={(event) => setCollectedAt(event.target.value)}
                    required
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Payment Method *
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(event) => setPaymentMethod(event.target.value)}
                    className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                  >
                    {PAYMENT_METHODS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Transaction Reference
                  </label>
                  <input
                    type="text"
                    value={collectionReference}
                    onChange={(event) => setCollectionReference(event.target.value)}
                    maxLength={255}
                    placeholder="Bank or receipt reference"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">
                  Notes
                </label>
                <textarea
                  value={collectionNotes}
                  onChange={(event) => setCollectionNotes(event.target.value)}
                  rows={2}
                  maxLength={2000}
                  placeholder="Optional collection notes"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                />
              </div>

              <div className="space-y-3 border-t border-gray-100 pt-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-800">
                      Installment Allocation
                    </h3>
                    <p className="text-xs text-gray-500">
                      Optional. You may leave part or all of this collection unallocated.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={addAllocation}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#062F5B] px-3 py-2 text-sm font-medium text-[#062F5B] hover:bg-blue-50"
                  >
                    <Plus size={15} />
                    Add Allocation
                  </button>
                </div>

                {allocations.map((item, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-1 items-end gap-3 rounded-lg border border-gray-200 p-3 sm:grid-cols-[1.5fr_1fr_auto]"
                  >
                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-600">
                        Installment
                      </label>
                      <select
                        value={item.installmentId}
                        onChange={(event) =>
                          updateAllocation(index, "installmentId", event.target.value)
                        }
                        required
                        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                      >
                        <option value="">Select installment</option>

                        {recordInstallments
                          .filter(
                            (installment) =>
                              Number(installment.outstandingAmount) > 0 &&
                              !allocations.some(
                                (allocation, allocationIndex) =>
                                  allocationIndex !== index &&
                                  allocation.installmentId === installment.id
                              )
                          )
                          .map((installment) => (
                            <option key={installment.id} value={installment.id}>
                              {installment.description || "Installment"}
                              {" · "}
                              {formatDate(installment.dueDate)}
                              {" · Remaining: "}
                              {formatAmount(
                                installment.outstandingAmount,
                                recordCurrency
                              )}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-medium text-gray-600">
                        Allocation Amount
                      </label>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={item.amount}
                        onChange={(event) =>
                          updateAllocation(index, "amount", event.target.value)
                        }
                        required
                        placeholder="0.00"
                        className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]"
                      />
                    </div>

                    <button
                      type="button"
                      onClick={() => removeAllocation(index)}
                      title="Remove allocation"
                      className="inline-flex h-10 items-center justify-center rounded-lg border border-red-200 px-3 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}

                <div className="flex flex-wrap justify-between gap-2 rounded-lg bg-gray-50 p-3 text-sm">
                  <span className="text-gray-600">
                    Total allocated
                  </span>
                  <strong className="text-[#062F5B]">
                    {formatAmount(allocationTotal, recordCurrency)}
                  </strong>
                </div>
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-gray-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setShowCollectionForm(false)}
                  className="rounded-lg border border-gray-200 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-[#F97808] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#e66d05] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? "Recording..." : "Record Collection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Finance read-only notice */}
      {!canManage && financialRecord && (
        <div className="rounded-lg border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800">
          You have read-only access to this financial record. Contact an authorized administrator or Operations Specialist for changes.
        </div>
      )}
    </div>
  );
}
