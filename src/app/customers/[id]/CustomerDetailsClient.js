
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  MapPin,
  Globe,
  FileText,
  Users,
  Package,
  Mail,
  Phone,
  MessageCircle,
  Star,
  Edit,
  Loader2,
  CalendarDays,
  Clock,
  Power,
  AlertTriangle,
  CheckCircle2,
  X,
} from "lucide-react";
import CRMActivityTimeline from "@/components/CRMActivityTimeline";


const operationStatusStyles = {
  OPEN: "bg-blue-50 text-blue-700",
  IN_PROGRESS: "bg-indigo-50 text-indigo-700",
  COMPLETED: "bg-green-50 text-green-700",
  ON_HOLD: "bg-amber-50 text-amber-700",
  CANCELLED: "bg-slate-200 text-slate-600",
};

const operationStatusLabels = {
  OPEN: "Open",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  ON_HOLD: "On Hold",
  CANCELLED: "Cancelled",
};

const serviceStatusStyles = {
  PENDING: "bg-slate-100 text-slate-600",
  IN_PROGRESS: "bg-indigo-50 text-indigo-700",
  COMPLETED: "bg-green-50 text-green-700",
  ON_HOLD: "bg-amber-50 text-amber-700",
  CANCELLED: "bg-slate-200 text-slate-600",
};

const serviceStatusLabels = {
  PENDING: "Pending",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  ON_HOLD: "On Hold",
  CANCELLED: "Cancelled",
};

const serviceTypeLabels = {
  FCL: "FCL",
  LCL: "LCL",
  AIR_FREIGHT: "Air Freight",
  LAND_TRANSPORTATION: "Land Transportation",
  CUSTOMS_CLEARANCE: "Customs Clearance",
  IOR: "Importer of Record",
};


function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function CustomerDetailsClient({ customerId, userRole }) {
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [showStatusConfirm, setShowStatusConfirm] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const canManageSalesAssignments = [
    "SUPER_ADMIN",
    "OPERATIONS_MANAGER",
  ].includes(userRole);

  const [assignments, setAssignments] = useState([]);
  const [salesExecutives, setSalesExecutives] = useState([]);
  const [selectedSalesExecutive, setSelectedSalesExecutive] = useState("");
  const [assignmentsLoading, setAssignmentsLoading] = useState(false);
  const [assignmentSaving, setAssignmentSaving] = useState(false);
  const [assignmentError, setAssignmentError] = useState("");
  const [assignmentMessage, setAssignmentMessage] = useState("");

  async function handleStatusChange() {
    try {
      setStatusUpdating(true);
      setError("");
      setStatusMessage("");

      const response = await fetch(`/api/customers/${customerId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          isActive: !customer.isActive,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update customer status");
      }

      setCustomer((current) => ({
        ...current,
        isActive: data.customer.isActive,
        updatedAt: data.customer.updatedAt,
      }));

      setStatusMessage(data.message);
      setShowStatusConfirm(false);
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setStatusUpdating(false);
    }
  }


  async function loadSalesAssignments() {
    try {
      setAssignmentsLoading(true);
      setAssignmentError("");

      const response = await fetch(
        `/api/customers/${customerId}/sales-assignments`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load Sales Executive assignments."
        );
      }

      setAssignments(data.assignments || []);
      setSalesExecutives(data.salesExecutives || []);
    } catch (err) {
      setAssignmentError(
        err.message || "Unable to load Sales Executive assignments."
      );
    } finally {
      setAssignmentsLoading(false);
    }
  }

  useEffect(() => {
    if (canManageSalesAssignments) {
      loadSalesAssignments();
    }
  }, [customerId, canManageSalesAssignments]);

  async function handleAssignSalesExecutive() {
    if (!selectedSalesExecutive) {
      setAssignmentError("Please select a Sales Executive.");
      return;
    }

    try {
      setAssignmentSaving(true);
      setAssignmentError("");
      setAssignmentMessage("");

      const response = await fetch(
        `/api/customers/${customerId}/sales-assignments`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            salesExecutiveId: selectedSalesExecutive,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to assign Sales Executive."
        );
      }

      setSelectedSalesExecutive("");
      setAssignmentMessage("Sales Executive assigned successfully.");

      await loadSalesAssignments();
    } catch (err) {
      setAssignmentError(
        err.message || "Unable to assign Sales Executive."
      );
    } finally {
      setAssignmentSaving(false);
    }
  }

  async function handleUnassignSalesExecutive(salesExecutiveId) {
    const confirmed = window.confirm(
      "Are you sure you want to remove this Sales Executive assignment?"
    );

    if (!confirmed) return;

    try {
      setAssignmentSaving(true);
      setAssignmentError("");
      setAssignmentMessage("");

      const response = await fetch(
        `/api/customers/${customerId}/sales-assignments`,
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ salesExecutiveId }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to remove Sales Executive assignment."
        );
      }

      setAssignmentMessage("Sales Executive assignment removed.");
      await loadSalesAssignments();
    } catch (err) {
      setAssignmentError(
        err.message || "Unable to remove Sales Executive assignment."
      );
    } finally {
      setAssignmentSaving(false);
    }
  }


  useEffect(() => {
    let cancelled = false;

    async function fetchCustomer() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`/api/customers/${customerId}`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load customer details");
        }

        if (!cancelled) {
          setCustomer(data.customer);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Something went wrong");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchCustomer();

    return () => {
      cancelled = true;
    };
  }, [customerId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-3 bg-[#f5f7fa] text-sm text-slate-400">
        <Loader2 size={21} className="animate-spin" />
        Loading customer profile...
      </div>
    );
  }

  if (error || !customer) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f7fa] p-5">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <Building2 size={32} className="mx-auto mb-4 text-slate-300" />
          <h2 className="font-bold text-slate-800">
            Unable to load customer
          </h2>
          <p className="mt-2 text-sm text-slate-500">
            {error || "Customer not found"}
          </p>
          <Link
            href="/customers"
            className="mt-5 inline-flex rounded-lg bg-[#062F5B] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Back to Customers
          </Link>
        </div>
      </div>
    );
  }

  const activeContacts = customer.contacts.filter(
    (contact) => contact.isActive
  );

  const primaryContact =
    activeContacts.find((contact) => contact.isPrimary) ||
    activeContacts[0];

  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <main className="mx-auto max-w-[1400px] p-5 md:p-8">
        {/* Header */}
        <div className="mb-7">
          <Link
            href="/customers"
            className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-[#062F5B]"
          >
            <ArrowLeft size={17} />
            Back to Customers
          </Link>

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="mb-1 text-sm text-slate-400">
                CRM / Customers / Customer Profile
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-bold text-[#062F5B] md:text-3xl">
                  {customer.companyName}
                </h1>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${customer.isActive
                    ? "bg-green-50 text-green-700"
                    : "bg-slate-100 text-slate-500"
                    }`}
                >
                  {customer.isActive ? "Active" : "Inactive"}
                </span>
              </div>

              <p className="mt-2 text-sm text-slate-500">
                Customer account overview and business contacts.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href={`/customers/${customer.id}/edit`}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#062F5B] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0a427b]"
              >
                <Edit size={16} />
                Edit Customer
              </Link>

              <button
                onClick={() => {
                  setStatusMessage("");
                  setShowStatusConfirm(true);
                }}
                disabled={statusUpdating}
                className={`inline-flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${customer.isActive
                  ? "bg-red-50 text-red-700 hover:bg-red-100"
                  : "bg-green-50 text-green-700 hover:bg-green-100"
                  }`}
              >
                <Power size={16} />
                {customer.isActive ? "Deactivate Customer" : "Activate Customer"}
              </button>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <SummaryCard
            title="Total Operations"
            value={customer._count?.operations || 0}
            icon={<Package size={20} />}
          />

          <SummaryCard
            title="Contact Persons"
            value={activeContacts.length}
            icon={<Users size={20} />}
          />

          <SummaryCard
            title="Customer Since"
            value={formatDate(customer.createdAt)}
            icon={<CalendarDays size={20} />}
          />
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Company Overview */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-2">
            <SectionHeader
              icon={<Building2 size={20} />}
              title="Company Information"
              description="Registered customer details"
            />

            <div className="grid grid-cols-1 gap-6 p-5 sm:grid-cols-2 md:p-6">
              <InfoItem label="Company Name" value={customer.companyName} />

              <InfoItem label="Country" value={customer.country} />

              <InfoItem label="Address" value={customer.address} />

              <InfoItem label="Tax Number" value={customer.taxNumber} />

              <InfoItem
                label="Website"
                value={customer.website}
                icon={<Globe size={15} />}
                isWebsite
              />

              <InfoItem
                label="Registration Date"
                value={formatDate(customer.createdAt)}
                icon={<CalendarDays size={15} />}
              />

              <div className="sm:col-span-2">
                <InfoItem
                  label="Company Notes"
                  value={customer.notes}
                  icon={<FileText size={15} />}
                />
              </div>
            </div>
          </section>

          {/* Primary Contact */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <SectionHeader
              icon={<Star size={20} />}
              title="Primary Contact"
              description="Main customer representative"
            />

            {primaryContact ? (
              <div className="p-5">
                <div className="mb-5 flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-lg font-bold text-[#062F5B]">
                    {primaryContact.fullName.charAt(0).toUpperCase()}
                  </div>

                  <div>
                    <p className="font-bold text-slate-800">
                      {primaryContact.fullName}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {primaryContact.jobTitle || "Contact"}
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  <ContactInfo
                    icon={<Mail size={16} />}
                    label="Email"
                    value={primaryContact.email}
                  />
                  <ContactInfo
                    icon={<Phone size={16} />}
                    label="Mobile"
                    value={primaryContact.mobile || primaryContact.phone}
                  />
                  <ContactInfo
                    icon={<MessageCircle size={16} />}
                    label="WhatsApp"
                    value={primaryContact.whatsapp}
                  />
                </div>
              </div>
            ) : (
              <p className="p-5 text-sm text-slate-400">
                No active contact available.
              </p>
            )}
          </section>
        </div>

        {/* All Contacts */}
        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <SectionHeader
            icon={<Users size={20} />}
            title="Contact Persons"
            description={`${customer.contacts.length} registered contact(s)`}
          />

          {customer.contacts.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">
              No contact persons registered.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
              {customer.contacts.map((contact) => (
                <div
                  key={contact.id}
                  className={`rounded-xl border p-4 ${contact.isPrimary
                    ? "border-orange-200 bg-orange-50/30"
                    : "border-slate-200 bg-white"
                    }`}
                >
                  <div className="mb-4 flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-slate-800">
                        {contact.fullName}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {contact.jobTitle || "Contact"}
                      </p>
                      {contact.department && (
                        <p className="mt-1 text-xs text-slate-400">
                          {contact.department}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-1">
                      {contact.isPrimary && (
                        <span className="rounded-full bg-orange-100 px-2 py-1 text-[10px] font-semibold text-orange-700">
                          Primary
                        </span>
                      )}

                      {!contact.isActive && (
                        <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-500">
                          Inactive
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    {contact.email && (
                      <p className="flex items-center gap-2 break-all text-xs text-slate-500">
                        <Mail size={13} className="shrink-0" />
                        {contact.email}
                      </p>
                    )}

                    {contact.phone && (
                      <p className="flex items-center gap-2 text-xs text-slate-500">
                        <Phone size={13} className="shrink-0" />
                        {contact.phone}
                      </p>
                    )}

                    {contact.mobile && (
                      <p className="flex items-center gap-2 text-xs text-slate-500">
                        <Phone size={13} className="shrink-0" />
                        {contact.mobile}
                      </p>
                    )}

                    {contact.whatsapp && (
                      <p className="flex items-center gap-2 text-xs text-slate-500">
                        <MessageCircle size={13} className="shrink-0" />
                        {contact.whatsapp}
                      </p>
                    )}

                    {!contact.email &&
                      !contact.phone &&
                      !contact.mobile &&
                      !contact.whatsapp && (
                        <p className="text-xs text-slate-400">
                          No contact details available
                        </p>
                      )}
                  </div>

                  {contact.notes && (
                    <p className="mt-3 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-500">
                      {contact.notes}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Sales Executive Assignments */}
        {canManageSalesAssignments && (
          <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <SectionHeader
              icon={<Users size={20} />}
              title="Sales Executive Assignments"
              description="Manage the Sales Executives assigned to this customer."
            />

            <div className="space-y-5 p-5">
              {assignmentError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {assignmentError}
                </div>
              )}

              {assignmentMessage && (
                <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
                  {assignmentMessage}
                </div>
              )}

              <div className="flex flex-col gap-3 sm:flex-row">
                <select
                  value={selectedSalesExecutive}
                  onChange={(e) => setSelectedSalesExecutive(e.target.value)}
                  disabled={assignmentSaving || assignmentsLoading}
                  className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 outline-none focus:border-[#062F5B]"
                >
                  <option value="">Select a Sales Executive</option>
                  {salesExecutives.map((executive) => (
                    <option key={executive.id} value={executive.id}>
                      {executive.name} ({executive.email})
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleAssignSalesExecutive}
                  disabled={
                    !selectedSalesExecutive ||
                    assignmentSaving ||
                    assignmentsLoading
                  }
                  className="rounded-xl bg-[#062F5B] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0a427b] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {assignmentSaving ? "Processing..." : "Assign"}
                </button>
              </div>

              {assignmentsLoading ? (
                <div className="flex items-center gap-2 py-5 text-sm text-slate-400">
                  <Loader2 size={17} className="animate-spin" />
                  Loading assignments...
                </div>
              ) : assignments.length === 0 ? (
                <div className="rounded-xl bg-slate-50 p-5 text-center text-sm text-slate-400">
                  No assignment history available for this customer.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[650px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-400">
                        <th className="px-3 py-3 font-semibold">Sales Executive</th>
                        <th className="px-3 py-3 font-semibold">Assigned By</th>
                        <th className="px-3 py-3 font-semibold">Assigned Date</th>
                        <th className="px-3 py-3 font-semibold">Status</th>
                        <th className="px-3 py-3 text-right font-semibold">Action</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100">
                      {assignments.map((assignment) => {
                        const isActive = !assignment.unassignedAt;

                        return (
                          <tr key={assignment.id}>
                            <td className="px-3 py-4">
                              <p className="font-semibold text-slate-800">
                                {assignment.salesExecutive?.name || "—"}
                              </p>
                              <p className="mt-1 text-xs text-slate-400">
                                {assignment.salesExecutive?.email || ""}
                              </p>
                            </td>

                            <td className="px-3 py-4 text-slate-600">
                              {assignment.assignedBy?.name || "—"}
                            </td>

                            <td className="px-3 py-4 text-slate-600">
                              {formatDate(assignment.assignedAt)}
                            </td>

                            <td className="px-3 py-4">
                              <span
                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                                  isActive
                                    ? "bg-green-50 text-green-700"
                                    : "bg-slate-100 text-slate-500"
                                }`}
                              >
                                {isActive ? "Active" : "Unassigned"}
                              </span>

                              {!isActive && (
                                <p className="mt-1 text-xs text-slate-400">
                                  Removed: {formatDate(assignment.unassignedAt)}
                                </p>
                              )}
                            </td>

                            <td className="px-3 py-4 text-right">
                              {isActive && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUnassignSalesExecutive(
                                      assignment.salesExecutiveId
                                    )
                                  }
                                  disabled={assignmentSaving}
                                  className="text-xs font-semibold text-red-600 hover:text-red-800 disabled:opacity-50"
                                >
                                  Unassign
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="text-xs leading-5 text-slate-400">
                Assignment history is retained. Removing an assignment does not
                delete the Sales Executive's previous CRM activities or customer
                records.
              </p>
            </div>
          </section>
        )}

        {/* CRM Activity Timeline */}
        <CRMActivityTimeline customerId={customer.id} />

        {/* Operation History */}
        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <SectionHeader
            icon={<Package size={20} />}
            title="Operation History"
            description={`${customer._count?.operations || 0} associated operation(s)`}
          />

          {!customer.operations || customer.operations.length === 0 ? (
            <div className="flex min-h-44 flex-col items-center justify-center px-5 text-center">
              <Package size={28} className="mb-3 text-slate-300" />
              <h3 className="font-semibold text-slate-700">
                No operations yet
              </h3>
              <p className="mt-2 text-sm text-slate-400">
                Operations associated with this customer will appear here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {customer.operations.map((operation) => (
                <div key={operation.id} className="p-5">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <Link
                        href={`/operations/${operation.id}`}
                        className="font-bold text-[#062F5B] hover:underline"
                      >
                        {operation.reference}
                      </Link>
                      {operation.title && (
                        <p className="mt-1 text-sm text-slate-500">
                          {operation.title}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-slate-400">
                        Created: {formatDate(operation.createdAt)}
                      </p>
                    </div>

                    <span
                      className={`w-fit rounded-full px-3 py-1 text-xs font-semibold ${operationStatusStyles[operation.status] ||
                        "bg-slate-100 text-slate-600"
                        }`}
                    >
                      {operationStatusLabels[operation.status] ||
                        operation.status}
                    </span>
                  </div>

                  <div className="mt-4 border-t border-slate-100 pt-4">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Services ({operation.services?.length || 0})
                    </p>

                    {!operation.services?.length ? (
                      <p className="text-sm text-slate-400">
                        No active services.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {operation.services.map((service) => (
                          <div
                            key={service.id}
                            className="rounded-xl border border-slate-100 bg-slate-50 p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <p className="text-sm font-semibold text-slate-800">
                                {serviceTypeLabels[service.serviceType] ||
                                  service.serviceType}
                              </p>

                              <span
                                className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${serviceStatusStyles[service.status] ||
                                  "bg-slate-100 text-slate-600"
                                  }`}
                              >
                                {serviceStatusLabels[service.status] ||
                                  service.status}
                              </span>
                            </div>

                            <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
                              <div>
                                <p className="text-slate-400">Origin</p>
                                <p className="mt-1 font-medium text-slate-700">
                                  {service.origin || "—"}
                                </p>
                              </div>

                              <div>
                                <p className="text-slate-400">Destination</p>
                                <p className="mt-1 font-medium text-slate-700">
                                  {service.destination || "—"}
                                </p>
                              </div>

                              <div>
                                <p className="text-slate-400">ETD</p>
                                <p className="mt-1 font-medium text-slate-700">
                                  {formatDate(service.etd)}
                                </p>
                              </div>

                              <div>
                                <p className="text-slate-400">ETA</p>
                                <p className="mt-1 font-medium text-slate-700">
                                  {formatDate(service.eta)}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-4 text-right">
                    <Link
                      href={`/operations/${operation.id}`}
                      className="text-xs font-semibold text-[#062F5B] hover:underline"
                    >
                      View Operation Details →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>



        {/* Account Information */}
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2">
            <Clock size={14} />
            Created: {formatDate(customer.createdAt)}
          </p>
          <p>Last Updated: {formatDate(customer.updatedAt)}</p>
          <p className="break-all">Customer ID: {customer.id}</p>
        </div>
      </main>

      {showStatusConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div
              className={`mb-4 flex h-12 w-12 items-center justify-center rounded-xl ${customer.isActive
                ? "bg-red-50 text-red-600"
                : "bg-green-50 text-green-600"
                }`}
            >
              <AlertTriangle size={22} />
            </div>

            <h2 className="text-xl font-bold text-slate-900">
              {customer.isActive
                ? "Deactivate Customer?"
                : "Activate Customer?"}
            </h2>

            <p className="mt-3 text-sm leading-6 text-slate-600">

              {customer.isActive
                ? "This customer will no longer be available for new operations. Existing customer information, contacts, and operation history will remain intact."
                : "This customer will become available for new operations again. All existing customer information and operation history will be preserved."}

            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                onClick={() => setShowStatusConfirm(false)}
                disabled={statusUpdating}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                <X size={16} />
                Cancel
              </button>

              <button
                onClick={handleStatusChange}
                disabled={statusUpdating}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60 ${customer.isActive
                  ? "bg-red-600 hover:bg-red-700"
                  : "bg-green-600 hover:bg-green-700"
                  }`}
              >
                {statusUpdating ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <Power size={16} />
                )}

                {statusUpdating
                  ? "Processing..."
                  : customer.isActive
                    ? "Deactivate"
                    : "Activate"}
              </button>
            </div>
          </div>
        </div>
      )}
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

function SectionHeader({ icon, title, description }) {
  return (
    <div className="flex items-center gap-3 border-b border-slate-100 p-5">
      <div className="rounded-xl bg-blue-50 p-2.5 text-[#062F5B]">
        {icon}
      </div>
      <div>
        <h2 className="font-bold text-slate-800">{title}</h2>
        <p className="mt-1 text-xs text-slate-400">{description}</p>
      </div>
    </div>
  );
}

function InfoItem({ label, value, icon, isWebsite }) {
  return (
    <div>
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </p>
      <div className="flex items-start gap-2 text-sm text-slate-700">
        {icon && <span className="mt-0.5 text-slate-400">{icon}</span>}
        {isWebsite && value ? (
          <a
            href={
              value.startsWith("http://") || value.startsWith("https://")
                ? value
                : `https://${value}`
            }
            target="_blank"
            rel="noopener noreferrer"
            className="break-all text-[#062F5B] hover:underline"
          >
            {value}
          </a>
        ) : (
          <span className="break-words">{value || "—"}</span>
        )}
      </div>
    </div>
  );
}

function ContactInfo({ icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 text-slate-400">{icon}</span>
      <div className="min-w-0">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          {label}
        </p>
        <p className="mt-1 break-all text-xs text-slate-700">
          {value || "Not provided"}
        </p>
      </div>
    </div>
  );
}
