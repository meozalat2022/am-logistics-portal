
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Package,
  Building2,
  Ship,
  Plane,
  Truck,
  MapPin,
  CalendarDays,
  DollarSign,
  FileText,
  Loader2,
  Save,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

const initialForm = {
  reference: "",
  customerId: "",
  mode: "SEA",
  origin: "",
  destination: "",
  carrier: "",
  agent: "",
  bookingNumber: "",
  containerNumber: "",
  etd: "",
  eta: "",
  revenue: "",
  cost: "",
  currency: "USD",
  notes: "",
};

const currencies = ["USD", "EUR", "EGP", "GBP", "AED", "SAR", "CNY"];

export default function NewShipmentPage() {
  const router = useRouter();

  const [form, setForm] = useState(initialForm);
  const [customers, setCustomers] = useState([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchCustomers() {
      try {
        setLoadingCustomers(true);

        const response = await fetch("/api/customers?status=active");
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load customers");
        }

        setCustomers(data.customers || []);
      } catch (err) {
        setError(err.message || "Unable to load customers");
      } finally {
        setLoadingCustomers(false);
      }
    }

    fetchCustomers();
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");

      const response = await fetch("/api/shipments", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(form),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to create shipment");
      }

      router.push("/shipments");
      router.refresh();
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <main className="mx-auto max-w-[1100px] p-5 md:p-8">
        {/* Header */}
        <div className="mb-7">
          <Link
            href="/shipments"
            className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-[#062F5B]"
          >
            <ArrowLeft size={17} />
            Back to Shipments
          </Link>

          <p className="mb-2 text-sm text-slate-400">
            Operations / Shipments / New Shipment
          </p>

          <h1 className="text-3xl font-bold text-[#062F5B]">
            Create Shipment
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Enter the shipment details to create a new freight record.
          </p>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Basic Information */}
          <FormSection
            title="Basic Information"
            description="Shipment identification and customer details"
            icon={<Package size={20} />}
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <FormField label="Shipment Reference" required>
                <input
                  name="reference"
                  value={form.reference}
                  onChange={handleChange}
                  required
                  placeholder="e.g. AML-2026-001"
                  className="form-input"
                />
              </FormField>

              <FormField label="Customer" required>
                <select
                  name="customerId"
                  value={form.customerId}
                  onChange={handleChange}
                  required
                  disabled={loadingCustomers}
                  className="form-input"
                >
                  <option value="">
                    {loadingCustomers
                      ? "Loading customers..."
                      : "Select customer"}
                  </option>

                  {customers.map((customer) => (
                    <option key={customer.id} value={customer.id}>
                      {customer.companyName}
                    </option>
                  ))}
                </select>

                {!loadingCustomers && customers.length === 0 && (
                  <p className="mt-2 text-xs text-amber-600">
                    No active customers found. Add or activate a customer first.
                  </p>
                )}
              </FormField>

              <FormField label="Freight Mode" required>
                <select
                  name="mode"
                  value={form.mode}
                  onChange={handleChange}
                  required
                  className="form-input"
                >
                  <option value="SEA">Sea Freight</option>
                  <option value="AIR">Air Freight</option>
                  <option value="LAND">Land Freight</option>
                </select>
              </FormField>
            </div>
          </FormSection>

          {/* Route Details */}
          <FormSection
            title="Route Details"
            description="Origin, destination and service providers"
            icon={<MapPin size={20} />}
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <FormField label="Origin" required>
                <input
                  name="origin"
                  value={form.origin}
                  onChange={handleChange}
                  required
                  placeholder="e.g. Shanghai, China"
                  className="form-input"
                />
              </FormField>

              <FormField label="Destination" required>
                <input
                  name="destination"
                  value={form.destination}
                  onChange={handleChange}
                  required
                  placeholder="e.g. Alexandria, Egypt"
                  className="form-input"
                />
              </FormField>

              <FormField label="Carrier">
                <input
                  name="carrier"
                  value={form.carrier}
                  onChange={handleChange}
                  placeholder="e.g. Maersk, CMA CGM"
                  className="form-input"
                />
              </FormField>

              <FormField label="Agent">
                <input
                  name="agent"
                  value={form.agent}
                  onChange={handleChange}
                  placeholder="Enter destination or origin agent"
                  className="form-input"
                />
              </FormField>
            </div>
          </FormSection>

          {/* Booking Details */}
          <FormSection
            title="Booking Details"
            description="Booking and container identification"
            icon={<Building2 size={20} />}
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <FormField label="Booking Number">
                <input
                  name="bookingNumber"
                  value={form.bookingNumber}
                  onChange={handleChange}
                  placeholder="Enter booking number"
                  className="form-input"
                />
              </FormField>

              <FormField label="Container Number">
                <input
                  name="containerNumber"
                  value={form.containerNumber}
                  onChange={handleChange}
                  placeholder="e.g. ABCD1234567"
                  className="form-input"
                />
              </FormField>
            </div>
          </FormSection>

          {/* Schedule */}
          <FormSection
            title="Shipment Schedule"
            description="Estimated departure and arrival dates"
            icon={<CalendarDays size={20} />}
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <FormField label="ETD">
                <input
                  type="date"
                  name="etd"
                  value={form.etd}
                  onChange={handleChange}
                  className="form-input"
                />
              </FormField>

              <FormField label="ETA">
                <input
                  type="date"
                  name="eta"
                  value={form.eta}
                  onChange={handleChange}
                  className="form-input"
                />
              </FormField>
            </div>
          </FormSection>

          {/* Financial Details */}
          <FormSection
            title="Financial Details"
            description="Shipment revenue and cost"
            icon={<DollarSign size={20} />}
          >
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <FormField label="Revenue">
                <input
                  type="number"
                  name="revenue"
                  value={form.revenue}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  className="form-input"
                />
              </FormField>

              <FormField label="Cost">
                <input
                  type="number"
                  name="cost"
                  value={form.cost}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  className="form-input"
                />
              </FormField>

              <FormField label="Currency">
                <select
                  name="currency"
                  value={form.currency}
                  onChange={handleChange}
                  className="form-input"
                >
                  {currencies.map((currency) => (
                    <option key={currency} value={currency}>
                      {currency}
                    </option>
                  ))}
                </select>
              </FormField>
            </div>
          </FormSection>

          {/* Additional Information */}
          <FormSection
            title="Additional Information"
            description="Internal shipment notes"
            icon={<FileText size={20} />}
          >
            <FormField label="Notes">
              <textarea
                name="notes"
                value={form.notes}
                onChange={handleChange}
                rows={4}
                placeholder="Enter any additional shipment information..."
                className="form-input resize-y"
              />
            </FormField>
          </FormSection>

          {/* Actions */}
          <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
            <Link
              href="/shipments"
              className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={saving || loadingCustomers || customers.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#F97808] px-7 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Save size={18} />
              )}
              {saving ? "Creating Shipment..." : "Create Shipment"}
            </button>
          </div>
        </form>
      </main>

      <style jsx global>{`
        .form-input {
          width: 100%;
          border: 1px solid #e2e8f0;
          border-radius: 0.75rem;
          background: white;
          padding: 0.75rem 0.9rem;
          font-size: 0.875rem;
          color: #334155;
          outline: none;
          transition: border-color 0.2s, box-shadow 0.2s;
        }

        .form-input:focus {
          border-color: #062f5b;
          box-shadow: 0 0 0 3px rgba(6, 47, 91, 0.08);
        }

        .form-input::placeholder {
          color: #94a3b8;
        }
      `}</style>
    </div>
  );
}

function FormSection({ title, description, icon, children }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-3 border-b border-slate-100 p-5">
        <div className="rounded-xl bg-blue-50 p-2.5 text-[#062F5B]">
          {icon}
        </div>

        <div>
          <h2 className="font-bold text-slate-800">{title}</h2>
          <p className="mt-1 text-xs text-slate-400">{description}</p>
        </div>
      </div>

      <div className="p-5 md:p-6">{children}</div>
    </section>
  );
}

function FormField({ label, required, children }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-semibold text-slate-700">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}
