"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Search,
  Building2,
  FileText,
  Calculator,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

const SERVICE_TYPES = [
  { value: "FCL", label: "Full Container Load (FCL)", mode: "SEA" },
  { value: "LCL", label: "Less than Container Load (LCL)", mode: "SEA" },
  { value: "AIR_FREIGHT", label: "Air Freight", mode: "AIR" },
  { value: "LAND_TRANSPORTATION", label: "Land Transportation", mode: "LAND" },
  { value: "CUSTOMS_CLEARANCE", label: "Customs Clearance", mode: "NOT_APPLICABLE" },
  { value: "IOR", label: "Import on Behalf of Others (IOR)", mode: "NOT_APPLICABLE" },
];

const CURRENCIES = ["USD", "EUR", "EGP", "GBP", "CNY", "AED", "SAR"];

function createEmptyItem() {
  return {
    serviceType: "FCL",
    transportMode: "SEA",
    description: "",
    origin: "",
    destination: "",
    quantity: "1",
    currency: "USD",
    unitCost: "",
    unitSellingPrice: "",
    exchangeRateToCalculationCurrency: "1",
    packageType: "",
    packageCount: "",
    grossWeightKg: "",
    volumeCbm: "",
    internalNotes: "",
  };
}

function formatMoney(value, currency) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

export default function NewQuotationClient() {
  const router = useRouter();

  const [customerSearch, setCustomerSearch] = useState("");
  const [customers, setCustomers] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [selectedContactId, setSelectedContactId] = useState("");
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false);
  const [customerLoading, setCustomerLoading] = useState(false);

  const [calculationCurrency, setCalculationCurrency] = useState("USD");
  const [items, setItems] = useState([createEmptyItem()]);

  const [paymentTerms, setPaymentTerms] = useState("");
  const [customerTerms, setCustomerTerms] = useState("");
  const [internalNotes, setInternalNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");


  const [sourceRFQId, setSourceRFQId] = useState("");
const [sourceRFQ, setSourceRFQ] = useState(null);
const [sourceRFQLoading, setSourceRFQLoading] = useState(false);

useEffect(() => {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("rfqId");

  if (id) {
    setSourceRFQId(id);
  }
}, []);

useEffect(() => {
  if (!sourceRFQId) return;

  let cancelled = false;

  async function loadSourceRFQ() {
    setSourceRFQLoading(true);
    setError("");

    try {
      const response = await fetch(`/api/rfqs/${sourceRFQId}`, {
        cache: "no-store",
        credentials: "include",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load source RFQ.");
      }

      const rfq = data.rfq;

      if (rfq.status !== "READY_FOR_QUOTATION") {
        throw new Error(
          "A quotation can only be created from an RFQ with Ready for Quotation status."
        );
      }

      const quotationItems = [];

      for (const shipment of rfq.shipments || []) {
        for (const service of shipment.services || []) {
          quotationItems.push({
            ...createEmptyItem(),
            rfqShipmentServiceId: service.id,
            serviceType: service.serviceType,
            transportMode: shipment.transportMode || "NOT_APPLICABLE",
            description:
              service.notes ||
              shipment.cargoDescription ||
              `${service.serviceType} - ${shipment.origin} to ${shipment.destination}`,
            origin: shipment.origin || "",
            destination: shipment.destination || "",
            quantity: shipment.quantity?.toString() || "1",
            packageType: shipment.packageType || "",
            packageCount: shipment.packageCount?.toString() || "",
            grossWeightKg: shipment.grossWeightKg?.toString() || "",
            volumeCbm: shipment.volumeCbm?.toString() || "",
          });
        }
      }

      if (quotationItems.length === 0) {
        throw new Error(
          "This RFQ has no shipment services available for quotation."
        );
      }

      if (!cancelled) {
        setSourceRFQ(rfq);

        setSelectedCustomer({
          ...rfq.company,
          contacts: rfq.contact ? [rfq.contact] : [],
        });

        setSelectedContactId(rfq.contactId || "");

        setItems(quotationItems);
        setCustomerDropdownOpen(false);
      }
    } catch (err) {
      if (!cancelled) {
        setError(err.message || "Unable to load source RFQ.");
      }
    } finally {
      if (!cancelled) {
        setSourceRFQLoading(false);
      }
    }
  }

  loadSourceRFQ();

  return () => {
    cancelled = true;
  };
}, [sourceRFQId]);

  useEffect(() => {
    if (!customerDropdownOpen) return;

    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        setCustomerLoading(true);

        const params = new URLSearchParams({
          status: "active",
          search: customerSearch.trim(),
        });

        const response = await fetch(`/api/customers?${params}`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load customers.");
        }

        if (!cancelled) {
          setCustomers(data.customers || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load customers.");
          setCustomers([]);
        }
      } finally {
        if (!cancelled) setCustomerLoading(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [customerSearch, customerDropdownOpen]);

  const selectedContact = useMemo(() => {
    return (
      selectedCustomer?.contacts?.find(
        (contact) => contact.id === selectedContactId
      ) || null
    );
  }, [selectedCustomer, selectedContactId]);

  const totals = useMemo(() => {
    return items.reduce(
      (result, item) => {
        const quantity = Number(item.quantity) || 0;
        const unitCost = Number(item.unitCost) || 0;
        const unitSellingPrice = Number(item.unitSellingPrice) || 0;
        const exchangeRate =
          Number(item.exchangeRateToCalculationCurrency) || 0;

        const cost = quantity * unitCost;
        const revenue = quantity * unitSellingPrice;

        result.cost += cost * exchangeRate;
        result.revenue += revenue * exchangeRate;

        return result;
      },
      { cost: 0, revenue: 0 }
    );
  }, [items]);

  const grossProfit = totals.revenue - totals.cost;
  const grossProfitMargin =
    totals.revenue > 0 ? (grossProfit / totals.revenue) * 100 : 0;

  function selectCustomer(customer) {
    setSelectedCustomer(customer);
    setSelectedContactId("");
    setCustomerSearch("");
    setCustomerDropdownOpen(false);
    setError("");
  }

  function updateItem(index, field, value) {
    setItems((current) =>
      current.map((item, itemIndex) => {
        if (itemIndex !== index) return item;

        const updated = { ...item, [field]: value };

        if (field === "serviceType") {
          const service = SERVICE_TYPES.find(
            (option) => option.value === value
          );

          updated.transportMode = service?.mode || "NOT_APPLICABLE";
        }

        if (field === "currency") {
          updated.exchangeRateToCalculationCurrency =
            value === calculationCurrency ? "1" : "";
        }

        return updated;
      })
    );
  }

  function changeCalculationCurrency(value) {
    setCalculationCurrency(value);

    setItems((current) =>
      current.map((item) => ({
        ...item,
        exchangeRateToCalculationCurrency:
          item.currency === value ? "1" : "",
      }))
    );
  }

function addItem() {
  if (sourceRFQId) return;

  setItems((current) => [...current, createEmptyItem()]);
}

function removeItem(index) {
  if (sourceRFQId || items.length === 1) return;

  setItems((current) =>
    current.filter((_, itemIndex) => itemIndex !== index)
  );
}

  function validateForm() {
    if (!selectedCustomer) {
      return "Please select a customer.";
    }

    if (items.length === 0) {
      return "Add at least one service item.";
    }

    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      const line = index + 1;

      if (!item.description.trim()) {
        return `Enter a description for service line ${line}.`;
      }

      if (!item.quantity || Number(item.quantity) <= 0) {
        return `Enter a valid quantity for service line ${line}.`;
      }

      if (item.unitCost === "" || Number(item.unitCost) < 0) {
        return `Enter a valid unit cost for service line ${line}.`;
      }

      if (
        item.unitSellingPrice === "" ||
        Number(item.unitSellingPrice) < 0
      ) {
        return `Enter a valid selling price for service line ${line}.`;
      }

      if (
        item.currency !== calculationCurrency &&
        (!item.exchangeRateToCalculationCurrency ||
          Number(item.exchangeRateToCalculationCurrency) <= 0)
      ) {
        return `Enter a positive exchange rate for service line ${line}.`;
      }
    }

    return "";
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    const validationError = validateForm();

    if (validationError) {
      setError(validationError);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

  const payload = {
  rfqId: sourceRFQId || null,
  companyId: selectedCustomer.id,
  contactId: selectedContactId || null,
  calculationCurrency,
  paymentTerms: paymentTerms.trim() || null,
  customerTerms: customerTerms.trim() || null,
  internalNotes: internalNotes.trim() || null,
  items: items.map((item) => ({
    rfqShipmentServiceId: item.rfqShipmentServiceId || null,
    serviceType: item.serviceType,
    transportMode: item.transportMode,
    description: item.description.trim(),
    origin: item.origin.trim() || null,
    destination: item.destination.trim() || null,
    quantity: item.quantity,
    currency: item.currency,
    unitCost: item.unitCost,
    unitSellingPrice: item.unitSellingPrice,
    packageType: item.packageType.trim() || null,
    packageCount: item.packageCount || null,
    grossWeightKg: item.grossWeightKg || null,
    volumeCbm: item.volumeCbm || null,
    internalNotes: item.internalNotes.trim() || null,
    exchangeRateToCalculationCurrency:
      item.currency === calculationCurrency
        ? "1"
        : item.exchangeRateToCalculationCurrency,
  })),
};

    try {
      setSaving(true);

      const response = await fetch("/api/quotations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to create the quotation."
        );
      }

      const quotation = data.quotation || data.data?.quotation;

      if (!quotation?.id) {
        throw new Error("Quotation was created but its ID was not returned.");
      }

      router.push(`/quotations/${quotation.id}`);
      router.refresh();
    } catch (err) {
      setError(err.message || "Something went wrong.");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSaving(false);
    }
  }
    return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <main className="mx-auto max-w-[1500px] p-5 md:p-8">
        <div className="mb-7">
          <Link
            href="/quotations"
            className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#062F5B]"
          >
            <ArrowLeft size={17} />
            Back to Quotations
          </Link>

          <p className="mb-1 text-sm font-medium text-slate-400">
            Commercial / Quotations / New
          </p>

          <h1 className="text-2xl font-bold text-[#062F5B] md:text-3xl">
            Create New Quotation
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Prepare a commercial quotation for your customer.
          </p>
        </div>



{sourceRFQLoading && (
  <div className="mb-6 flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
    <Loader2 size={18} className="animate-spin" />
    Loading RFQ details and shipment services...
  </div>
)}

{sourceRFQ && (
  <div className="mb-6 rounded-xl border border-blue-200 bg-blue-50 p-5">
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">
          Source RFQ
        </p>
        <h2 className="mt-1 text-lg font-bold text-[#062F5B]">
          {sourceRFQ.reference}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {sourceRFQ.subject || "RFQ shipment requirements"}
        </p>
      </div>

      <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold text-green-700">
        Ready for Quotation
      </span>
    </div>

    <p className="mt-3 text-sm text-slate-600">
      Customer and shipment services have been loaded from this RFQ.
      Each RFQ service is represented by a separate quotation line.
    </p>
  </div>
)}


        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
            <SectionHeading
              icon={<Building2 size={19} />}
              title="Customer Information"
              description="Select the customer and the contact person receiving the quotation."
            />

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Customer <span className="text-red-500">*</span>
                </label>

                {selectedCustomer ? (
                  <div className="flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-4 py-3">
                    <div>
                      <p className="font-semibold text-[#062F5B]">
                        {selectedCustomer.companyName}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {selectedCustomer.companyCode || ""}
                        {selectedCustomer.country
                          ? ` · ${selectedCustomer.country}`
                          : ""}
                      </p>
                    </div>

                    

                    {!sourceRFQId && (
  <button
    type="button"
    onClick={() => {
      setSelectedCustomer(null);
      setSelectedContactId("");
      setCustomerDropdownOpen(true);
    }}
    className="text-xs font-semibold text-[#062F5B] hover:text-[#F97808]"
  >
    Change
  </button>
)}
                  </div>
                ) : (
                  <div className="relative">
                    <div className="relative">
                      <Search
                        size={17}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                      />

                      <input
                        value={customerSearch}
                        onFocus={() => setCustomerDropdownOpen(true)}
                        onChange={(event) =>
                          setCustomerSearch(event.target.value)
                        }
                        placeholder="Search customer by name or ID..."
                        className="w-full rounded-lg border border-slate-200 py-3 pl-10 pr-3 text-sm outline-none focus:border-[#062F5B]"
                      />
                    </div>

                    {customerDropdownOpen && (
                      <div className="absolute z-30 mt-2 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg">
                        {customerLoading ? (
                          <p className="p-4 text-center text-sm text-slate-400">
                            Searching customers...
                          </p>
                        ) : customers.length === 0 ? (
                          <p className="p-4 text-center text-sm text-slate-400">
                            No active customers found.
                          </p>
                        ) : (
                          customers.map((customer) => (
                            <button
                              key={customer.id}
                              type="button"
                              onClick={() => selectCustomer(customer)}
                              className="w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-blue-50"
                            >
                              <p className="text-sm font-semibold text-slate-700">
                                {customer.companyName}
                              </p>
                              <p className="mt-1 text-xs text-slate-400">
                                {customer.companyCode || ""}
                                {customer.country
                                  ? ` · ${customer.country}`
                                  : ""}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Contact Person
                </label>

                <select
                  value={selectedContactId}
                  onChange={(event) =>
                    setSelectedContactId(event.target.value)
                  }
                  disabled={!selectedCustomer || Boolean(sourceRFQId)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-[#062F5B] disabled:bg-slate-50 disabled:text-slate-400"
                >
                  <option value="">No contact selected</option>
                  {(selectedCustomer?.contacts || [])
                    .filter((contact) => contact.isActive)
                    .map((contact) => (
                      <option key={contact.id} value={contact.id}>
                        {contact.fullName}
                        {contact.jobTitle ? ` — ${contact.jobTitle}` : ""}
                      </option>
                    ))}
                </select>

                {selectedContact && (
                  <p className="mt-2 text-xs text-slate-500">
                    {selectedContact.email || "No email available"}
                    {selectedContact.mobile
                      ? ` · ${selectedContact.mobile}`
                      : ""}
                  </p>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <SectionHeading
                icon={<FileText size={19} />}
                title="Quotation Details"
                description="Choose the currency used for consolidated financial calculations."
              />

              <div className="w-full sm:w-48">
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Calculation Currency
                </label>

                <select
                  value={calculationCurrency}
                  onChange={(event) =>
                    changeCalculationCurrency(event.target.value)
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm font-semibold text-[#062F5B] outline-none focus:border-[#062F5B]"
                >
                  {CURRENCIES.map((currency) => (
                    <option key={currency} value={currency}>
                      {currency}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <SectionHeading
                icon={<FileText size={19} />}
                title="Services & Pricing"
                description="Add one or more services to this quotation."
              />

              <button
                type="button"
                onClick={addItem}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#062F5B] px-4 py-2.5 text-sm font-semibold text-[#062F5B] transition hover:bg-blue-50"
              >
                <Plus size={17} />
                Add Service
              </button>
            </div>

            <div className="mt-6 space-y-6">
              {items.map((item, index) => {
                const quantity = Number(item.quantity) || 0;
                const cost =
                  quantity * (Number(item.unitCost) || 0);
                const revenue =
                  quantity * (Number(item.unitSellingPrice) || 0);
                const rate =
                  Number(item.exchangeRateToCalculationCurrency) || 0;

                return (
                  <div
                    key={index}
                    className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 md:p-5"
                  >
                    <div className="mb-5 flex items-center justify-between">
                      <h3 className="font-bold text-[#062F5B]">
                        Service Line {index + 1}
                      </h3>

                      <button
                        type="button"
                        onClick={() => removeItem(index)}
                        disabled={sourceRFQId || items.length === 1}
                        title="Remove service"
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>

                    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                      <Field label="Service Type" required>
                        <select
                          value={item.serviceType}
                          disabled={Boolean(sourceRFQId)}
                          onChange={(event) =>
                            updateItem(
                              index,
                              "serviceType",
                              event.target.value
                            )
                          }
                          className="form-field"
                        >
                          {SERVICE_TYPES.map((service) => (
                            <option
                              key={service.value}
                              value={service.value}
                            >
                              {service.label}
                            </option>
                          ))}
                        </select>
                      </Field>

                      <Field label="Transport Mode">
                        <select
                          value={item.transportMode}
                          onChange={(event) =>
                            updateItem(
                              index,
                              "transportMode",
                              event.target.value
                            )
                          }
                          className="form-field"
                        >
                          <option value="SEA">Sea</option>
                          <option value="AIR">Air</option>
                          <option value="LAND">Land</option>
                          <option value="NOT_APPLICABLE">
                            Not Applicable
                          </option>
                        </select>
                      </Field>

                      <Field label="Quantity" required>
                        <input
                          type="number"
                          min="0.000001"
                          step="any"
                          value={item.quantity}
                          onChange={(event) =>
                            updateItem(index, "quantity", event.target.value)
                          }
                          className="form-field"
                        />
                      </Field>

                      <Field label="Origin">
                        <input
                          value={item.origin}
                          onChange={(event) =>
                            updateItem(index, "origin", event.target.value)
                          }
                          placeholder="e.g. Shanghai, China"
                          className="form-field"
                        />
                      </Field>

                      <Field label="Destination">
                        <input
                          value={item.destination}
                          onChange={(event) =>
                            updateItem(
                              index,
                              "destination",
                              event.target.value
                            )
                          }
                          placeholder="e.g. Alexandria, Egypt"
                          className="form-field"
                        />
                      </Field>

                      <Field label="Description" required>
                        <input
                          value={item.description}
                          onChange={(event) =>
                            updateItem(
                              index,
                              "description",
                              event.target.value
                            )
                          }
                          placeholder="Describe the service..."
                          className="form-field"
                        />
                      </Field>

                      <Field label="Currency" required>
                        <select
                          value={item.currency}
                          onChange={(event) =>
                            updateItem(index, "currency", event.target.value)
                          }
                          className="form-field"
                        >
                          {CURRENCIES.map((currency) => (
                            <option key={currency} value={currency}>
                              {currency}
                            </option>
                          ))}
                        </select>
                      </Field>

                      <Field label="Unit Cost" required>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={item.unitCost}
                          onChange={(event) =>
                            updateItem(index, "unitCost", event.target.value)
                          }
                          placeholder="0.00"
                          className="form-field"
                        />
                      </Field>

                      <Field label="Unit Selling Price" required>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={item.unitSellingPrice}
                          onChange={(event) =>
                            updateItem(
                              index,
                              "unitSellingPrice",
                              event.target.value
                            )
                          }
                          placeholder="0.00"
                          className="form-field"
                        />
                      </Field>
                                            <Field label="Package Type">
                        <input
                          value={item.packageType}
                          onChange={(event) =>
                            updateItem(index, "packageType", event.target.value)
                          }
                          placeholder="e.g. CARTON, PALLET, CRATE"
                          className="form-field"
                        />
                      </Field>

                      <Field label="Package Count">
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={item.packageCount}
                          onChange={(event) =>
                            updateItem(index, "packageCount", event.target.value)
                          }
                          placeholder="Optional"
                          className="form-field"
                        />
                      </Field>

                      <Field label="Gross Weight (kg)">
                        <input
                          type="number"
                          min="0.001"
                          step="any"
                          value={item.grossWeightKg}
                          onChange={(event) =>
                            updateItem(index, "grossWeightKg", event.target.value)
                          }
                          placeholder="Optional"
                          className="form-field"
                        />
                      </Field>

                      <Field label="Volume (CBM)">
                        <input
                          type="number"
                          min="0.0001"
                          step="any"
                          value={item.volumeCbm}
                          onChange={(event) =>
                            updateItem(index, "volumeCbm", event.target.value)
                          }
                          placeholder="Optional"
                          className="form-field"
                        />
                      </Field>

                      <Field label="Item Internal Notes">
                        <textarea
                          rows={2}
                          value={item.internalNotes}
                          onChange={(event) =>
                            updateItem(index, "internalNotes", event.target.value)
                          }
                          placeholder="Internal notes for this service line..."
                          className="form-field resize-y"
                        />
                      </Field>

                      {item.currency !== calculationCurrency && (
                        <Field
                          label={`Exchange Rate (${item.currency} → ${calculationCurrency})`}
                          required
                        >
                          <input
                            type="number"
                            min="0.00000001"
                            step="any"
                            value={item.exchangeRateToCalculationCurrency}
                            onChange={(event) =>
                              updateItem(
                                index,
                                "exchangeRateToCalculationCurrency",
                                event.target.value
                              )
                            }
                            placeholder="Enter exchange rate"
                            className="form-field"
                          />
                        </Field>
                      )}
                    </div>

                    <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-200 pt-4 sm:grid-cols-3">
                      <LineTotal
                        label="Line Cost"
                        value={formatMoney(cost, item.currency)}
                      />
                      <LineTotal
                        label="Line Revenue"
                        value={formatMoney(revenue, item.currency)}
                      />
                      <LineTotal
                        label={`GP in ${calculationCurrency}`}
                        value={formatMoney(
                          (revenue - cost) * rate,
                          calculationCurrency
                        )}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
            <SectionHeading
              icon={<Calculator size={19} />}
              title="Financial Summary"
              description={`Consolidated totals in ${calculationCurrency}.`}
            />

            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <FinancialCard
                label="Total Cost"
                value={formatMoney(totals.cost, calculationCurrency)}
              />
              <FinancialCard
                label="Total Revenue"
                value={formatMoney(totals.revenue, calculationCurrency)}
              />
              <FinancialCard
                label="Gross Profit"
                value={formatMoney(grossProfit, calculationCurrency)}
                highlight
              />
              <FinancialCard
                label="GP Margin"
                value={`${grossProfitMargin.toFixed(2)}%`}
                highlight
              />
            </div>

            <p className="mt-4 text-xs text-slate-400">
              These are preliminary form calculations. The server recalculates
              and validates all quotation amounts when saving.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm md:p-6">
            <SectionHeading
              icon={<FileText size={19} />}
              title="Terms & Notes"
              description="Add commercial terms and internal information."
            />

            <div className="mt-6 grid gap-5 md:grid-cols-2">
              <Field label="Payment Terms">
                <textarea
                  rows={3}
                  value={paymentTerms}
                  onChange={(event) => setPaymentTerms(event.target.value)}
                  placeholder="e.g. 50% advance, balance before delivery..."
                  className="form-field resize-y"
                />
              </Field>

              <Field label="Customer Terms">
                <textarea
                  rows={3}
                  value={customerTerms}
                  onChange={(event) => setCustomerTerms(event.target.value)}
                  placeholder="Terms and conditions visible to the customer..."
                  className="form-field resize-y"
                />
              </Field>

              <div className="md:col-span-2">
                <Field label="Internal Notes">
                  <textarea
                    rows={3}
                    value={internalNotes}
                    onChange={(event) => setInternalNotes(event.target.value)}
                    placeholder="Internal notes (not intended for the customer)..."
                    className="form-field resize-y"
                  />
                </Field>
              </div>
            </div>
          </section>

          <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
            <Link
              href="/quotations"
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#062F5B] px-7 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0a427b] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  Saving Draft...
                </>
              ) : (
                <>
                  <Save size={18} />
                  Save as Draft
                </>
              )}
            </button>
          </div>
        </form>
      </main>

      <style jsx global>{`
        .form-field {
          width: 100%;
          border: 1px solid #e2e8f0;
          border-radius: 8px;
          background: white;
          padding: 11px 12px;
          font-size: 13px;
          color: #334155;
          outline: none;
          transition: border-color 150ms;
        }

        .form-field:focus {
          border-color: #062f5b;
        }

        .form-field:disabled {
          background: #f8fafc;
          color: #94a3b8;
        }
      `}</style>
    </div>
  );
}

function SectionHeading({ icon, title, description }) {
  return (
    <div className="flex items-start gap-3">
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

function Field({ label, required, children }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}

function LineTotal({ label, value }) {
  return (
    <div>
      <p className="text-xs text-slate-400">{label}</p>
      <p className="mt-1 text-sm font-semibold text-slate-700">{value}</p>
    </div>
  );
}

function FinancialCard({ label, value, highlight }) {
  return (
    <div
      className={`rounded-xl border p-4 ${
        highlight
          ? "border-blue-100 bg-blue-50/60"
          : "border-slate-100 bg-slate-50"
      }`}
    >
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-2 text-xl font-bold text-[#062F5B]">{value}</p>
    </div>
  );
}