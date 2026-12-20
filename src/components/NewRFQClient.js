
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Loader2,
  Package,
} from "lucide-react";

const serviceOptions = [
  { value: "FCL", label: "FCL" },
  { value: "LCL", label: "LCL" },
  { value: "AIR_FREIGHT", label: "Air Freight" },
  { value: "LAND_TRANSPORTATION", label: "Land Transportation" },
  { value: "CUSTOMS_CLEARANCE", label: "Customs Clearance" },
  { value: "IOR", label: "Importer of Record (IOR)" },
];

const transportOptions = [
  { value: "SEA", label: "Sea" },
  { value: "AIR", label: "Air" },
  { value: "LAND", label: "Land" },
  { value: "NOT_APPLICABLE", label: "Not Applicable" },
];

function createShipment() {
  return {
    origin: "",
    destination: "",
    transportMode: "SEA",
    services: [],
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
  };
}

function Field({ label, required, children, className = "" }) {
  return (
    <div className={className}>
      <label className="mb-1.5 block text-sm font-medium text-gray-700">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-[#062F5B] focus:ring-2 focus:ring-blue-100";

export default function NewRFQClient({ userRole }) {
  const router = useRouter();

  const [customers, setCustomers] = useState([]);
  const [customersLoading, setCustomersLoading] = useState(true);
  const [customerError, setCustomerError] = useState("");

  const [companyId, setCompanyId] = useState("");
  const [contactId, setContactId] = useState("");
  const [subject, setSubject] = useState("");
  const [customerReference, setCustomerReference] = useState("");
  const [shipments, setShipments] = useState([createShipment()]);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadCustomers() {
      try {
        const response = await fetch("/api/customers", {
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load customers.");
        }

        if (!cancelled) {
          setCustomers(data.customers || []);
        }
      } catch (err) {
        if (!cancelled) {
          setCustomerError(
            err.message || "Unable to load customers."
          );
        }
      } finally {
        if (!cancelled) {
          setCustomersLoading(false);
        }
      }
    }

    loadCustomers();

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedCustomer = customers.find(
    (customer) => customer.id === companyId
  );

  const contacts = (selectedCustomer?.contacts || []).filter(
    (contact) => contact.isActive
  );

  function updateShipment(index, field, value) {
    setShipments((current) =>
      current.map((shipment, i) =>
        i === index ? { ...shipment, [field]: value } : shipment
      )
    );
  }

  function toggleService(index, service) {
    setShipments((current) =>
      current.map((shipment, i) => {
        if (i !== index) return shipment;

        const exists = shipment.services.includes(service);

        return {
          ...shipment,
          services: exists
            ? shipment.services.filter((item) => item !== service)
            : [...shipment.services, service],
        };
      })
    );
  }

  function addShipment() {
    setShipments((current) => [...current, createShipment()]);
  }

  function removeShipment(index) {
    setShipments((current) =>
      current.filter((_, i) => i !== index)
    );
  }

  async function saveDraft(event) {
    event.preventDefault();
    setError("");

    if (!companyId) {
      setError("Please select a customer.");
      return;
    }

    if (!contactId) {
      setError("Please select a customer contact.");
      return;
    }

    if (shipments.length === 0) {
      setError("At least one shipment is required.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch("/api/rfqs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          companyId,
          contactId,
          subject,
          customerReference,
          shipments,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to save RFQ draft."
        );
      }

      if (!data.rfq?.id) {
        throw new Error("The RFQ was created but no ID was returned.");
      }

      router.push(`/rfqs/${data.rfq.id}`);
    } catch (err) {
      setError(err.message || "Unable to save RFQ draft.");
    } finally {
      setSaving(false);
    }
  }

  if (!["SUPER_ADMIN", "SALES_EXECUTIVE"].includes(userRole)) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        You do not have permission to create RFQs.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-10">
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
            Create New RFQ
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Enter the customer requirements and shipment details.
          </p>
        </div>

        <div className="rounded-lg bg-blue-50 px-4 py-2 text-sm font-semibold text-[#062F5B]">
          Draft
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {customerError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {customerError}
        </div>
      )}

      <form onSubmit={saveDraft} className="space-y-6">
        {/* Customer Information */}
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-5 text-lg font-semibold text-gray-900">
            Customer Information
          </h2>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <Field label="Customer" required>
              <select
                className={inputClass}
                value={companyId}
                disabled={customersLoading}
                onChange={(event) => {
                  setCompanyId(event.target.value);
                  setContactId("");
                }}
                required
              >
                <option value="">
                  {customersLoading
                    ? "Loading customers..."
                    : "Select customer"}
                </option>

                {customers.map((customer) => (
                  <option key={customer.id} value={customer.id}>
                    {customer.companyCode
                      ? `${customer.companyCode} - `
                      : ""}
                    {customer.companyName}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Customer Contact" required>
              <select
                className={inputClass}
                value={contactId}
                disabled={!companyId}
                onChange={(event) => setContactId(event.target.value)}
                required
              >
                <option value="">Select contact</option>

                {contacts.map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contact.fullName}
                    {contact.isPrimary ? " (Primary)" : ""}
                  </option>
                ))}
              </select>

              {companyId && contacts.length === 0 && (
                <p className="mt-1 text-xs text-red-600">
                  This customer has no active contacts.
                </p>
              )}
            </Field>

            <Field label="RFQ Subject">
              <input
                className={inputClass}
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                placeholder="e.g. Import shipment from China"
                maxLength={255}
              />
            </Field>

            <Field label="Customer Reference">
              <input
                className={inputClass}
                value={customerReference}
                onChange={(event) =>
                  setCustomerReference(event.target.value)
                }
                placeholder="Customer's internal reference"
                maxLength={255}
              />
            </Field>
          </div>
        </section>

        {/* Shipments */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Shipment Requirements
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Add one or more shipments covered by this RFQ.
              </p>
            </div>

            <button
              type="button"
              onClick={addShipment}
              className="inline-flex items-center gap-2 rounded-lg border border-[#062F5B] px-4 py-2.5 text-sm font-semibold text-[#062F5B] hover:bg-blue-50"
            >
              <Plus size={16} />
              Add Shipment
            </button>
          </div>

          {shipments.map((shipment, index) => (
            <div
              key={index}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <div className="mb-5 flex items-center justify-between border-b border-gray-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-blue-50 p-2 text-[#062F5B]">
                    <Package size={20} />
                  </div>

                  <div>
                    <h3 className="font-semibold text-gray-900">
                      Shipment {index + 1}
                    </h3>
                    <p className="text-xs text-gray-500">
                      Transport and cargo requirements
                    </p>
                  </div>
                </div>

                {shipments.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeShipment(index)}
                    className="inline-flex items-center gap-1.5 text-sm text-red-600 hover:text-red-700"
                  >
                    <Trash2 size={16} />
                    Remove
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <Field label="Origin" required>
                  <input
                    className={inputClass}
                    value={shipment.origin}
                    onChange={(event) =>
                      updateShipment(index, "origin", event.target.value)
                    }
                    placeholder="City, Country"
                    required
                  />
                </Field>

                <Field label="Destination" required>
                  <input
                    className={inputClass}
                    value={shipment.destination}
                    onChange={(event) =>
                      updateShipment(index, "destination", event.target.value)
                    }
                    placeholder="City, Country"
                    required
                  />
                </Field>

                <Field label="Transport Mode" required>
                  <select
                    className={inputClass}
                    value={shipment.transportMode}
                    onChange={(event) =>
                      updateShipment(index, "transportMode", event.target.value)
                    }
                    required
                  >
                    {transportOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Cargo Ready Date">
                  <input
                    type="date"
                    className={inputClass}
                    value={shipment.cargoReadyDate}
                    onChange={(event) =>
                      updateShipment(index, "cargoReadyDate", event.target.value)
                    }
                  />
                </Field>
              </div>

              <div className="mt-6">
                <label className="mb-3 block text-sm font-medium text-gray-700">
                  Required Services
                </label>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {serviceOptions.map((service) => (
                    <label
                      key={service.value}
                      className="flex cursor-pointer items-center gap-2 rounded-lg border border-gray-200 p-3 text-sm hover:bg-gray-50"
                    >
                      <input
                        type="checkbox"
                        checked={shipment.services.includes(service.value)}
                        onChange={() => toggleService(index, service.value)}
                        className="h-4 w-4 accent-[#062F5B]"
                      />
                      {service.label}
                    </label>
                  ))}
                </div>
              </div>

              <div className="mt-6 border-t border-gray-100 pt-5">
                <h4 className="mb-4 text-sm font-semibold text-gray-800">
                  Cargo Details
                </h4>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  <Field label="Cargo Description">
                    <input
                      className={inputClass}
                      value={shipment.cargoDescription}
                      onChange={(event) =>
                        updateShipment(index, "cargoDescription", event.target.value)
                      }
                      placeholder="Describe the cargo"
                    />
                  </Field>

                  <Field label="Commodity">
                    <input
                      className={inputClass}
                      value={shipment.commodity}
                      onChange={(event) =>
                        updateShipment(index, "commodity", event.target.value)
                      }
                      placeholder="e.g. Furniture, machinery"
                    />
                  </Field>

                  <Field label="Quantity">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      className={inputClass}
                      value={shipment.quantity}
                      onChange={(event) =>
                        updateShipment(index, "quantity", event.target.value)
                      }
                    />
                  </Field>

                  <Field label="Package Type">
                    <select
                      className={inputClass}
                      value={shipment.packageType}
                      onChange={(event) =>
                        updateShipment(index, "packageType", event.target.value)
                      }
                    >
                      <option value="">Select package type</option>
                      <option value="CARTON">Carton</option>
                      <option value="PALLET">Pallet</option>
                      <option value="CRATE">Crate</option>
                      <option value="DRUM">Drum</option>
                      <option value="OTHER">Other</option>
                    </select>
                  </Field>

                  <Field label="Number of Packages">
                    <input
                      type="number"
                      min="0"
                      step="1"
                      className={inputClass}
                      value={shipment.packageCount}
                      onChange={(event) =>
                        updateShipment(index, "packageCount", event.target.value)
                      }
                    />
                  </Field>

                  <Field label="Gross Weight (KG)">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      className={inputClass}
                      value={shipment.grossWeightKg}
                      onChange={(event) =>
                        updateShipment(index, "grossWeightKg", event.target.value)
                      }
                    />
                  </Field>

                  <Field label="Volume (CBM)">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      className={inputClass}
                      value={shipment.volumeCbm}
                      onChange={(event) =>
                        updateShipment(index, "volumeCbm", event.target.value)
                      }
                    />
                  </Field>
                </div>
              </div>

              <div className="mt-6 border-t border-gray-100 pt-5">
                <h4 className="mb-4 text-sm font-semibold text-gray-800">
                  Dimensions (CM)
                </h4>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                  {[
                    ["lengthCm", "Length"],
                    ["widthCm", "Width"],
                    ["heightCm", "Height"],
                  ].map(([field, label]) => (
                    <Field key={field} label={label}>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        className={inputClass}
                        value={shipment[field]}
                        onChange={(event) =>
                          updateShipment(index, field, event.target.value)
                        }
                      />
                    </Field>
                  ))}
                </div>
              </div>

              <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
                <Field label="Handling Instructions">
                  <textarea
                    rows={3}
                    className={inputClass}
                    value={shipment.handlingInstructions}
                    onChange={(event) =>
                      updateShipment(index, "handlingInstructions", event.target.value)
                    }
                    placeholder="Special handling requirements..."
                  />
                </Field>

                <Field label="Additional Notes">
                  <textarea
                    rows={3}
                    className={inputClass}
                    value={shipment.notes}
                    onChange={(event) =>
                      updateShipment(index, "notes", event.target.value)
                    }
                    placeholder="Any additional shipment information..."
                  />
                </Field>
              </div>
            </div>
          ))}
        </section>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">
            Saving creates a draft. You can add supporting documents and
            complete the RFQ afterwards.
          </p>

          <div className="flex items-center gap-3">
            <Link
              href="/rfqs"
              className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={saving || customersLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-[#062F5B] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0a427b] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <Loader2 size={17} className="animate-spin" />
              ) : (
                <Save size={17} />
              )}
              {saving ? "Saving..." : "Save as Draft"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
