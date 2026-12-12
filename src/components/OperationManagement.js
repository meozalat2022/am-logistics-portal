
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const serviceTypes = [
  ["FCL", "FCL"],
  ["LCL", "LCL"],
  ["AIR_FREIGHT", "Air Freight"],
  ["LAND_TRANSPORTATION", "Land Transportation"],
  ["CUSTOMS_CLEARANCE", "Customs Clearance"],
  ["IOR", "Importer of Record (IOR)"],
];

const operationStatuses = [
  "OPEN",
  "IN_PROGRESS",
  "COMPLETED",
  "ON_HOLD",
  "CANCELLED",
];

const serviceStatuses = [
  "PENDING",
  "BOOKED",
  "IN_PROGRESS",
  "ARRIVED",
  "CUSTOMS_CLEARANCE",
  "OUT_FOR_DELIVERY",
  "COMPLETED",
  "ON_HOLD",
  "CANCELLED",
];

const currencies = ["USD", "EUR", "EGP", "GBP", "AED", "SAR", "CNY"];

const emptyService = {
  serviceType: "FCL",
  assignedToId: "",
  origin: "",
  destination: "",
  carrier: "",
  carrierCompanyId: "",
  agent: "",
  agentCompanyId: "",
  bookingNumber: "",
  containerNumber: "",
  etd: "",
  eta: "",
  grossWeightKg: "",
  volumeCbm: "",
  volumetricFactor: "",
  volumetricWeightKg: "",
  chargeableWeightKg: "",
  revenue: "",
  cost: "",
  currency: "USD",
  notes: "",
};

function calculateAirFreightWeights(grossWeight, volume, factor) {
  const gross = Number(grossWeight) || 0;
  const cbm = Number(volume) || 0;
  const volumetricFactor = Number(factor) || 0;

  const volumetricWeight =
    cbm > 0 && volumetricFactor > 0
      ? cbm * volumetricFactor
      : 0;

  return {
    volumetricWeightKg:
      volumetricWeight > 0 ? volumetricWeight.toFixed(3) : "",
    chargeableWeightKg:
      gross > 0 || volumetricWeight > 0
        ? Math.max(gross, volumetricWeight).toFixed(3)
        : "",
  };
}

function dateValue(value) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

function servicePayload(service) {
  return {
    ...service,
    assignedToId: service.assignedToId || null,
    carrierCompanyId: service.carrierCompanyId || null,
    agentCompanyId: service.agentCompanyId || null,
    etd: service.etd || null,
    eta: service.eta || null,
    revenue: service.revenue === "" ? null : service.revenue,
    cost: service.cost === "" ? null : service.cost,
  };
}

export default function OperationManagement({ operation }) {
  const router = useRouter();

  const [users, setUsers] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(true);

  const [agents, setAgents] = useState([]);
  const [loadingAgents, setLoadingAgents] = useState(true);
  const [carriers, setCarriers] = useState([]);
  const [loadingCarriers, setLoadingCarriers] = useState(true);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [editingOperation, setEditingOperation] = useState(false);
  const [operationForm, setOperationForm] = useState({
    reference: operation.reference || "",
    title: operation.title || "",
    description: operation.description || "",
    notes: operation.notes || "",
    status: operation.status || "OPEN",
  });

  const [editingServiceId, setEditingServiceId] = useState(null);
  const [serviceForm, setServiceForm] = useState(emptyService);
  const [addingService, setAddingService] = useState(false);

  const [statusService, setStatusService] = useState(null);
  const [newStatus, setNewStatus] = useState("PENDING");
  const [statusNote, setStatusNote] = useState("");

  const [archiveService, setArchiveService] = useState(null);
  const [recordingInteractionId, setRecordingInteractionId] = useState(null);
  const [interactionNotes, setInteractionNotes] = useState("");

  useEffect(() => {
    async function loadUsers() {
      try {
        const response = await fetch("/api/users");
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load employees.");
        }

        setUsers(Array.isArray(data.users) ? data.users : []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoadingUsers(false);
      }
    }

    loadUsers();
  }, []);

  useEffect(() => {
    async function loadAgents() {
      try {
        const response = await fetch(
          "/api/company-directory/agents?status=active"
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load registered Agents.");
        }

        setAgents(Array.isArray(data.companies) ? data.companies : []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoadingAgents(false);
      }
    }

    loadAgents();
  }, []);

  useEffect(() => {
    async function loadCarriers() {
      try {
        const response = await fetch(
          "/api/company-directory/carriers?status=active"
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || "Unable to load registered Carriers.");
        }

        setCarriers(Array.isArray(data.companies) ? data.companies : []);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoadingCarriers(false);
      }
    }

    loadCarriers();
  }, []);

  function clearMessages() {
    setError("");
    setMessage("");
  }

  async function request(url, options) {
    const response = await fetch(url, {
      ...options,
      headers: {
        "Content-Type": "application/json",
        ...options?.headers,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "The request could not be completed.");
    }

    return data;
  }

  async function saveOperation(event) {
    event.preventDefault();
    clearMessages();
    setSaving(true);

    try {
      await request(`/api/operations/${operation.id}`, {
        method: "PATCH",
        body: JSON.stringify(operationForm),
      });

      setEditingOperation(false);
      setMessage("Operation information updated successfully.");
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function startServiceEdit(service) {
    clearMessages();

    setAddingService(false);
    setEditingServiceId(service.id);

    setServiceForm({
      serviceType: service.serviceType,
      assignedToId: service.assignedToId || "",
      origin: service.origin || "",
      destination: service.destination || "",
      carrier: service.carrier || "",
      carrierCompanyId: service.carrierCompanyId || "",
      agent: service.agent || "",
      agentCompanyId: service.agentCompanyId || "",
      bookingNumber: service.bookingNumber || "",
      containerNumber: service.containerNumber || "",
      etd: dateValue(service.etd),
      eta: dateValue(service.eta),
      grossWeightKg: service.grossWeightKg ?? "",
      volumeCbm: service.volumeCbm ?? "",
      volumetricFactor:
        service.volumetricFactor ??
        (service.serviceType === "AIR_FREIGHT" ? "167" : ""),
      volumetricWeightKg: service.volumetricWeightKg ?? "",
      chargeableWeightKg: service.chargeableWeightKg ?? "",
      revenue: service.revenue ?? "",
      cost: service.cost ?? "",
      currency: service.currency || "USD",
      notes: service.notes || "",
    });
  }

  async function saveService(event) {
    event.preventDefault();
    clearMessages();
    setSaving(true);

    try {
      const payload = servicePayload(serviceForm);

      if (addingService) {
        await request(`/api/operations/${operation.id}/services`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
      } else {
        await request(
          `/api/operations/${operation.id}/services/${editingServiceId}`,
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          }
        );
      }

      setEditingServiceId(null);
      setAddingService(false);
      setServiceForm(emptyService);
      setMessage("Service saved successfully.");
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(event) {
    event.preventDefault();
    clearMessages();
    setSaving(true);

    try {
      await request(
        `/api/operations/${operation.id}/services/${statusService.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: newStatus,
            statusNote,
          }),
        }
      );

      setStatusService(null);
      setStatusNote("");
      setMessage("Service status updated and recorded in history.");
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function confirmArchive() {
    if (!archiveService) return;

    clearMessages();
    setSaving(true);

    try {
      await request(
        `/api/operations/${operation.id}/services/${archiveService.id}`,
        { method: "DELETE" }
      );

      setArchiveService(null);
      setMessage("Service archived successfully.");
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }



  async function recordQuotationResponse(service) {
    if (!service.agentCompanyId) {
      setError("This service has no registered Agent.");
      return;
    }

    clearMessages();
    setSaving(true);

    try {
      await request(
        `/api/operations/${operation.id}/services/${service.id}/agent-interactions`,
        {
          method: "POST",
          body: JSON.stringify({
            notes: interactionNotes,
          }),
        }
      );

      setRecordingInteractionId(null);
      setInteractionNotes("");
      setMessage(
        "Quotation response recorded. Agent evaluation is now pending."
      );
      router.refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }



  function updateServiceField(field, value) {
    setServiceForm((current) => {
      const updated = {
        ...current,
        [field]: value,
      };

      if (field === "serviceType") {
        if (value === "AIR_FREIGHT") {
          updated.volumetricFactor =
            current.volumetricFactor || "167";
        } else {
          updated.volumetricFactor = "";
          updated.volumetricWeightKg = "";
          updated.chargeableWeightKg = "";
        }
      }

      if (
        updated.serviceType === "AIR_FREIGHT" &&
        [
          "serviceType",
          "grossWeightKg",
          "volumeCbm",
          "volumetricFactor",
        ].includes(field)
      ) {
        Object.assign(
          updated,
          calculateAirFreightWeights(
            updated.grossWeightKg,
            updated.volumeCbm,
            updated.volumetricFactor
          )
        );
      }

      return updated;
    });
  }


  const inputClass =
    "mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 outline-none focus:border-[#062F5B] focus:ring-1 focus:ring-[#062F5B]";

  const labelClass = "block text-sm font-medium text-gray-700";

  const buttonClass =
    "rounded-lg bg-[#062F5B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0a477f] disabled:opacity-50";

  return (
    <section className="space-y-5">
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700">
          {message}
        </div>
      )}

      {/* Operation management */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#062F5B]">
              Operation Management
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Edit operation information and overall status.
            </p>
          </div>

          <button
            type="button"
            className={buttonClass}
            onClick={() => {
              clearMessages();
              setEditingOperation((value) => !value);
            }}
          >
            {editingOperation ? "Close Editor" : "Edit Operation"}
          </button>
        </div>

        {editingOperation && (
          <form onSubmit={saveOperation} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>
                Operation Reference
                <input
                  className={inputClass}
                  value={operationForm.reference}
                  maxLength={50}
                  required
                  onChange={(e) =>
                    setOperationForm({
                      ...operationForm,
                      reference: e.target.value,
                    })
                  }
                />
              </label>

              <label className={labelClass}>
                Operation Title
                <input
                  className={inputClass}
                  value={operationForm.title}
                  maxLength={255}
                  onChange={(e) =>
                    setOperationForm({
                      ...operationForm,
                      title: e.target.value,
                    })
                  }
                />
              </label>

              <label className={labelClass}>
                Overall Status
                <select
                  className={inputClass}
                  value={operationForm.status}
                  onChange={(e) =>
                    setOperationForm({
                      ...operationForm,
                      status: e.target.value,
                    })
                  }
                >
                  {operationStatuses.map((status) => (
                    <option key={status} value={status}>
                      {status.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className={labelClass}>
              Description
              <textarea
                className={inputClass}
                rows={3}
                maxLength={2000}
                value={operationForm.description}
                onChange={(e) =>
                  setOperationForm({
                    ...operationForm,
                    description: e.target.value,
                  })
                }
              />
            </label>

            <label className={labelClass}>
              Internal Notes
              <textarea
                className={inputClass}
                rows={3}
                maxLength={5000}
                value={operationForm.notes}
                onChange={(e) =>
                  setOperationForm({
                    ...operationForm,
                    notes: e.target.value,
                  })
                }
              />
            </label>

            <button disabled={saving} className={buttonClass}>
              {saving ? "Saving..." : "Save Operation"}
            </button>
          </form>
        )}
      </div>

      {/* Service management */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#062F5B]">
              Service Management
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Edit, update, add, or archive individual services.
            </p>
          </div>

          <button
            type="button"
            className={buttonClass}
            onClick={() => {
              clearMessages();
              setEditingServiceId(null);
              setServiceForm(emptyService);
              setAddingService((value) => !value);
            }}
          >
            {addingService ? "Close Form" : "+ Add Service"}
          </button>
        </div>

        {addingService && (
          <ServiceEditor
            title="Add New Service"
            form={serviceForm}
            users={users}
            loadingUsers={loadingUsers}
            agents={agents}
            loadingAgents={loadingAgents}
            carriers={carriers}
            loadingCarriers={loadingCarriers}
            onChange={updateServiceField}
            onSubmit={saveService}
            onCancel={() => setAddingService(false)}
            saving={saving}
            inputClass={inputClass}
            labelClass={labelClass}
            buttonClass={buttonClass}
          />
        )}

        <div className="mt-5 space-y-4">
          {operation.services.map((service, index) => (
            <div
              key={service.id}
              className="rounded-lg border border-gray-200 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-gray-500">
                    Service {index + 1}
                  </p>
                  <h3 className="font-semibold text-[#062F5B]">
                    {service.serviceType.replaceAll("_", " ")}
                  </h3>
                  <p className="mt-1 text-sm text-gray-600">
                    Status: {service.status.replaceAll("_", " ")}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium hover:bg-gray-50"
                    onClick={() => startServiceEdit(service)}
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    className="rounded-lg border border-blue-200 px-3 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50"
                    onClick={() => {
                      setStatusService(service);
                      setNewStatus(service.status);
                      setStatusNote("");
                      clearMessages();
                    }}
                  >
                    Update Status
                  </button>



                  {service.agentCompanyId && (
                    <button
                      type="button"
                      className="rounded-lg border border-orange-200 px-3 py-2 text-sm font-medium text-orange-700 hover:bg-orange-50 disabled:opacity-50"
                      onClick={() => {
                        clearMessages();
                        setRecordingInteractionId(service.id);
                        setInteractionNotes("");
                      }}
                      disabled={saving}
                    >
                      Record Quotation Response
                    </button>
                  )}

                  <button
                    type="button"
                    className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                    onClick={() => {
                      setArchiveService(service);
                      clearMessages();
                    }}
                  >
                    Archive
                  </button>
                </div>
              </div>

              {["FCL", "LCL", "AIR_FREIGHT"].includes(service.serviceType) && (
                <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50/50 p-4">
                  <h4 className="mb-3 text-sm font-semibold text-[#062F5B]">
                    Cargo Measurements
                  </h4>

                  <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
                    <div>
                      <p className="text-xs text-gray-500">Gross Weight</p>
                      <p className="mt-1 text-sm font-semibold text-gray-800">
                        {service.grossWeightKg != null
                          ? `${Number(service.grossWeightKg).toLocaleString()} KG`
                          : "—"}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs text-gray-500">Volume</p>
                      <p className="mt-1 text-sm font-semibold text-gray-800">
                        {service.volumeCbm != null
                          ? `${Number(service.volumeCbm).toLocaleString()} CBM`
                          : "—"}
                      </p>
                    </div>

                    {service.serviceType === "AIR_FREIGHT" && (
                      <>
                        <div>
                          <p className="text-xs text-gray-500">Volumetric Factor</p>
                          <p className="mt-1 text-sm font-semibold text-gray-800">
                            {service.volumetricFactor != null
                              ? `${Number(service.volumetricFactor)} KG/CBM`
                              : "—"}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-gray-500">Volumetric Weight</p>
                          <p className="mt-1 text-sm font-semibold text-gray-800">
                            {service.volumetricWeightKg != null
                              ? `${Number(service.volumetricWeightKg).toFixed(3)} KG`
                              : "—"}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-gray-500">Chargeable Weight</p>
                          <p className="mt-1 text-sm font-bold text-[#062F5B]">
                            {service.chargeableWeightKg != null
                              ? `${Number(service.chargeableWeightKg).toFixed(3)} KG`
                              : "—"}
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}


              {recordingInteractionId === service.id && (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    recordQuotationResponse(service);
                  }}
                  className="mt-4 space-y-3 rounded-lg border border-orange-200 bg-orange-50 p-4"
                >
                  <h4 className="font-semibold text-[#062F5B]">
                    Record Agent Quotation Response
                  </h4>

                  <p className="text-sm text-gray-600">
                    Agent: {service.agentCompany?.companyCode || ""}
                    {" — "}
                    {service.agentCompany?.companyName || "Registered Agent"}
                  </p>

                  <label className={labelClass}>
                    Interaction Notes (Optional)
                    <textarea
                      className={inputClass}
                      rows={3}
                      maxLength={2000}
                      value={interactionNotes}
                      onChange={(e) => setInteractionNotes(e.target.value)}
                      placeholder="Record details about the quotation response..."
                    />
                  </label>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="submit"
                      className={buttonClass}
                      disabled={saving}
                    >
                      {saving ? "Recording..." : "Record Response"}
                    </button>

                    <button
                      type="button"
                      className="rounded-lg border border-gray-300 px-4 py-2 text-sm"
                      onClick={() => {
                        setRecordingInteractionId(null);
                        setInteractionNotes("");
                      }}
                      disabled={saving}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {editingServiceId === service.id && (
                <ServiceEditor
                  title="Edit Service"
                  form={serviceForm}
                  users={users}
                  loadingUsers={loadingUsers}
                  agents={agents}
                  loadingAgents={loadingAgents}
                  carriers={carriers}
                  loadingCarriers={loadingCarriers}
                  onChange={updateServiceField}
                  onSubmit={saveService}
                  onCancel={() => setEditingServiceId(null)}
                  saving={saving}
                  inputClass={inputClass}
                  labelClass={labelClass}
                  buttonClass={buttonClass}
                />
              )}

              {statusService?.id === service.id && (
                <form
                  onSubmit={updateStatus}
                  className="mt-4 space-y-3 rounded-lg bg-gray-50 p-4"
                >
                  <h4 className="font-semibold text-[#062F5B]">
                    Update Service Status
                  </h4>

                  <label className={labelClass}>
                    New Status
                    <select
                      className={inputClass}
                      value={newStatus}
                      onChange={(e) => setNewStatus(e.target.value)}
                    >
                      {serviceStatuses.map((status) => (
                        <option key={status} value={status}>
                          {status.replaceAll("_", " ")}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className={labelClass}>
                    Status Update Note
                    <textarea
                      className={inputClass}
                      rows={2}
                      maxLength={2000}
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder="Enter an optional update note..."
                    />
                  </label>

                  <div className="flex gap-2">
                    <button disabled={saving} className={buttonClass}>
                      {saving ? "Saving..." : "Save Status"}
                    </button>
                    <button
                      type="button"
                      className="rounded-lg border border-gray-300 px-4 py-2 text-sm"
                      onClick={() => setStatusService(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Archive confirmation */}
      {archiveService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-[#062F5B]">
              Archive Service?
            </h3>
            <p className="mt-3 text-sm text-gray-600">
              You are about to archive{" "}
              <strong>
                {archiveService.serviceType.replaceAll("_", " ")}
              </strong>
              . It will no longer appear among active services or contribute
              to the active financial summary. Its history will be preserved.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm"
                onClick={() => setArchiveService(null)}
                disabled={saving}
              >
                Cancel
              </button>
              <button
                type="button"
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                onClick={confirmArchive}
                disabled={saving}
              >
                {saving ? "Archiving..." : "Confirm Archive"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function ServiceEditor({
  title,
  form,
  users,
  loadingUsers,
  agents,
  loadingAgents,
  carriers,
  loadingCarriers,
  onChange,
  onSubmit,
  onCancel,
  saving,
  inputClass,
  labelClass,
  buttonClass,
}) {

  const agentSelection =
    form.agentCompanyId || (form.agent ? "OTHER" : "");

  const carrierSelection =
    form.carrierCompanyId || (form.carrier ? "OTHER" : "");
  const transportRequired = [
    "FCL",
    "LCL",
    "AIR_FREIGHT",
    "LAND_TRANSPORTATION",
  ].includes(form.serviceType);

  return (
    <form
      onSubmit={onSubmit}
      className="mt-5 space-y-4 rounded-lg bg-gray-50 p-4"
    >
      <h4 className="font-semibold text-[#062F5B]">{title}</h4>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className={labelClass}>
          Service Type
          <select
            className={inputClass}
            value={form.serviceType}
            onChange={(e) => onChange("serviceType", e.target.value)}
          >
            {serviceTypes.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>

        <label className={labelClass}>
          Assigned Employee
          <select
            className={inputClass}
            value={form.assignedToId}
            onChange={(e) => onChange("assignedToId", e.target.value)}
          >
            <option value="">Unassigned</option>
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name}
              </option>
            ))}
          </select>
          {loadingUsers && (
            <span className="mt-1 block text-xs text-gray-500">
              Loading employees...
            </span>
          )}
        </label>

        <label className={labelClass}>
          Currency
          <select
            className={inputClass}
            value={form.currency}
            onChange={(e) => onChange("currency", e.target.value)}
          >
            {currencies.map((currency) => (
              <option key={currency} value={currency}>
                {currency}
              </option>
            ))}
          </select>
        </label>

        {transportRequired && (
          <>
            {[
              ["origin", "Origin"],
              ["destination", "Destination"],
              ["bookingNumber", "Booking Number"],
            ].map(([field, label]) => (
              <label key={field} className={labelClass}>
                {label}
                <input
                  className={inputClass}
                  value={form[field]}
                  onChange={(e) => onChange(field, e.target.value)}
                />
              </label>
            ))}

                      <label className={labelClass}>
              Agent
              <select
                className={inputClass}
                value={agentSelection}
                onChange={(e) => {
                  const value = e.target.value;

                  if (value === "OTHER") {
                    onChange("agentCompanyId", "");
                  } else {
                    onChange("agentCompanyId", value);
                    onChange("agent", "");
                  }
                }}
              >
                <option value="">No Agent selected</option>
                {agents.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.companyCode} — {agent.companyName}
                  </option>
                ))}
                <option value="OTHER">Other / Not Listed</option>
              </select>

              {agentSelection === "OTHER" && (
                <input
                  className={inputClass}
                  value={form.agent}
                  maxLength={255}
                  onChange={(e) => onChange("agent", e.target.value)}
                  placeholder="Enter Agent company name"
                />
              )}

              {loadingAgents && (
                <span className="mt-1 block text-xs text-gray-500">
                  Loading registered Agents...
                </span>
              )}
            </label>

            <label className={labelClass}>
              Carrier
              <select
                className={inputClass}
                value={carrierSelection}
                onChange={(e) => {
                  const value = e.target.value;

                  if (value === "OTHER") {
                    onChange("carrierCompanyId", "");
                  } else {
                    onChange("carrierCompanyId", value);
                    onChange("carrier", "");
                  }
                }}
              >
                <option value="">No Carrier selected</option>
                {carriers.map((carrier) => (
                  <option key={carrier.id} value={carrier.id}>
                    {carrier.companyCode} — {carrier.companyName}
                  </option>
                ))}
                <option value="OTHER">Other / Not Listed</option>
              </select>

              {carrierSelection === "OTHER" && (
                <input
                  className={inputClass}
                  value={form.carrier}
                  maxLength={255}
                  onChange={(e) => onChange("carrier", e.target.value)}
                  placeholder="Enter Carrier company name"
                />
              )}

              {loadingCarriers && (
                <span className="mt-1 block text-xs text-gray-500">
                  Loading registered Carriers...
                </span>
              )}
            </label>

            {["FCL"].includes(form.serviceType) && (
              <label className={labelClass}>
                Container Number
                <input
                  className={inputClass}
                  value={form.containerNumber}
                  onChange={(e) =>
                    onChange("containerNumber", e.target.value)
                  }
                />
              </label>
            )}

            <label className={labelClass}>
              ETD
              <input
                type="date"
                className={inputClass}
                value={form.etd}
                onChange={(e) => onChange("etd", e.target.value)}
              />
            </label>

            <label className={labelClass}>
              ETA
              <input
                type="date"
                className={inputClass}
                value={form.eta}
                onChange={(e) => onChange("eta", e.target.value)}
              />
            </label>
          </>
        )}


                {["FCL", "LCL", "AIR_FREIGHT"].includes(form.serviceType) && (
          <div className="sm:col-span-2 lg:col-span-3 rounded-lg border border-blue-100 bg-blue-50/50 p-4">
            <h5 className="mb-3 text-sm font-semibold text-[#062F5B]">
              Cargo Measurements
            </h5>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <label className={labelClass}>
                Gross Weight (KG)
                <input
                  type="number"
                  min="0"
                  step="0.001"
                  className={inputClass}
                  value={form.grossWeightKg}
                  onChange={(e) =>
                    onChange("grossWeightKg", e.target.value)
                  }
                />
              </label>

              <label className={labelClass}>
                Volume (CBM)
                <input
                  type="number"
                  min="0"
                  step="0.0001"
                  className={inputClass}
                  value={form.volumeCbm}
                  onChange={(e) =>
                    onChange("volumeCbm", e.target.value)
                  }
                />
              </label>

              {form.serviceType === "AIR_FREIGHT" && (
                <>
                  <label className={labelClass}>
                    Volumetric Factor (KG/CBM)
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      className={inputClass}
                      value={form.volumetricFactor}
                      onChange={(e) =>
                        onChange("volumetricFactor", e.target.value)
                      }
                    />
                  </label>

                  <div>
                    <p className={labelClass}>Volumetric Weight</p>
                    <p className="mt-2 text-sm font-semibold text-gray-800">
                      {form.volumetricWeightKg
                        ? `${Number(form.volumetricWeightKg).toFixed(3)} KG`
                        : "—"}
                    </p>
                  </div>

                  <div>
                    <p className={labelClass}>Chargeable Weight</p>
                    <p className="mt-2 text-sm font-bold text-[#062F5B]">
                      {form.chargeableWeightKg
                        ? `${Number(form.chargeableWeightKg).toFixed(3)} KG`
                        : "—"}
                    </p>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        <label className={labelClass}>
          Revenue
          <input
            type="number"
            min="0"
            step="0.01"
            className={inputClass}
            value={form.revenue}
            onChange={(e) => onChange("revenue", e.target.value)}
          />
        </label>

        <label className={labelClass}>
          Cost
          <input
            type="number"
            min="0"
            step="0.01"
            className={inputClass}
            value={form.cost}
            onChange={(e) => onChange("cost", e.target.value)}
          />
        </label>
      </div>

      <label className={labelClass}>
        Service Notes
        <textarea
          className={inputClass}
          rows={3}
          value={form.notes}
          onChange={(e) => onChange("notes", e.target.value)}
        />
      </label>

      <div className="flex flex-wrap gap-2">
        <button disabled={saving} className={buttonClass}>
          {saving ? "Saving..." : "Save Service"}
        </button>
        <button
          type="button"
          className="rounded-lg border border-gray-300 px-4 py-2 text-sm"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
