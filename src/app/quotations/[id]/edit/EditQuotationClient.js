
"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Loader2,
  Search,
} from "lucide-react";

const CURRENCIES = ["USD", "EUR", "EGP", "GBP", "CNY", "AED", "SAR"];

const SERVICE_TYPES = [
  { value: "FCL", label: "FCL – Sea Freight" },
  { value: "LCL", label: "LCL – Sea Freight" },
  { value: "AIR_FREIGHT", label: "Air Freight" },
  { value: "LAND_TRANSPORTATION", label: "Land Transportation" },
  { value: "CUSTOMS_CLEARANCE", label: "Customs Clearance" },
  { value: "IOR", label: "Import on Behalf of Others (IOR)" },
];

function createEmptyItem(calculationCurrency = "USD") {
  return {
    serviceType: "FCL",
    transportMode: "SEA",
    description: "",
    origin: "",
    destination: "",
    quantity: "1",
    currency: calculationCurrency,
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

function formatMoney(value) {
  return Number(value || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getTransportMode(serviceType) {
  if (serviceType === "FCL" || serviceType === "LCL") return "SEA";
  if (serviceType === "AIR_FREIGHT") return "AIR";
  if (serviceType === "LAND_TRANSPORTATION") return "LAND";
  return "NOT_APPLICABLE";
}

function Field({ label, children, className = "" }) {
  return (
    <div className={className}>
      <label className="mb-1.5 block text-sm font-medium text-gray-700">
        {label}
      </label>
      {children}
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

const selectClass = inputClass;

export default function EditQuotationClient({ initialData }) {
  const router = useRouter();

  const [selectedCustomer, setSelectedCustomer] = useState(
    initialData.company
  );
  const [contacts, setContacts] = useState(initialData.contacts || []);
  const [selectedContactId, setSelectedContactId] = useState(
    initialData.contact?.id || ""
  );

  const [customerSearch, setCustomerSearch] = useState("");
  const [customerResults, setCustomerResults] = useState([]);
  const [showCustomerResults, setShowCustomerResults] = useState(false);
  const [searchingCustomers, setSearchingCustomers] = useState(false);

  const [calculationCurrency, setCalculationCurrency] = useState(
    initialData.calculationCurrency || "USD"
  );

  const [items, setItems] = useState(
    initialData.items?.length
      ? initialData.items.map((item) => ({ ...item }))
      : [createEmptyItem(initialData.calculationCurrency || "USD")]
  );

  const [discountAmount, setDiscountAmount] = useState(
    initialData.discountAmount || "0"
  );
  const [taxAmount, setTaxAmount] = useState(initialData.taxAmount || "0");

  const [paymentTerms, setPaymentTerms] = useState(
    initialData.paymentTerms || ""
  );
  const [customerTerms, setCustomerTerms] = useState(
    initialData.customerTerms || ""
  );
  const [internalNotes, setInternalNotes] = useState(
    initialData.internalNotes || ""
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!customerSearch.trim()) {
      setCustomerResults([]);
      setShowCustomerResults(false);
      return;
    }

    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        setSearchingCustomers(true);

        const response = await fetch(
          `/api/customers?status=active&search=${encodeURIComponent(
            customerSearch.trim()
          )}`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to search customers");
        }

        if (!cancelled) {
          setCustomerResults(data.customers || []);
          setShowCustomerResults(true);
        }
      } catch (err) {
        if (!cancelled) {
          setCustomerResults([]);
          setError(err.message);
        }
      } finally {
        if (!cancelled) setSearchingCustomers(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [customerSearch]);

  const totals = useMemo(() => {
    let totalCost = 0;
    let subtotal = 0;

    for (const item of items) {
      const quantity = Number(item.quantity || 0);
      const cost = Number(item.unitCost || 0);
      const selling = Number(item.unitSellingPrice || 0);
      const rate = Number(
        item.currency === calculationCurrency
          ? 1
          : item.exchangeRateToCalculationCurrency || 0
      );

      totalCost += quantity * cost * rate;
      subtotal += quantity * selling * rate;
    }

    const discount = Number(discountAmount || 0);
    const tax = Number(taxAmount || 0);
    const grossProfit = subtotal - totalCost;
    const total = subtotal - discount + tax;

    return {
      totalCost,
      subtotal,
      discount,
      tax,
      grossProfit,
      total,
      margin: subtotal > 0 ? (grossProfit / subtotal) * 100 : 0,
    };
  }, [
    items,
    calculationCurrency,
    discountAmount,
    taxAmount,
  ]);

  function selectCustomer(customer) {
    setSelectedCustomer(customer);
    setContacts(customer.contacts || []);
    setSelectedContactId("");
    setCustomerSearch("");
    setCustomerResults([]);
    setShowCustomerResults(false);
    setError("");
  }

  function updateItem(index, field, value) {
    setItems((current) =>
      current.map((item, itemIndex) => {
        if (itemIndex !== index) return item;

        const updated = { ...item, [field]: value };

        if (field === "serviceType") {
          updated.transportMode = getTransportMode(value);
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
    setItems((current) => [
      ...current,
      createEmptyItem(calculationCurrency),
    ]);
  }

  function removeItem(index) {
    setItems((current) => current.filter((_, i) => i !== index));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!selectedCustomer?.id) {
      setError("Please select a customer.");
      return;
    }

    if (items.length === 0) {
      setError("At least one quotation item is required.");
      return;
    }

    for (let i = 0; i < items.length; i++) {
      const item = items[i];

      if (!item.description.trim()) {
        setError(`Please enter a description for item ${i + 1}.`);
        return;
      }

      if (!Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0) {
        setError(`Item ${i + 1}: quantity must be greater than zero.`);
        return;
      }

      if (
        !Number.isFinite(Number(item.unitCost)) ||
        !Number.isFinite(Number(item.unitSellingPrice)) ||
        Number(item.unitCost) < 0 ||
        Number(item.unitSellingPrice) < 0
      ) {
        setError(`Item ${i + 1}: enter valid cost and selling prices.`);
        return;
      }

      if (
        item.currency !== calculationCurrency &&
        (!Number.isFinite(
          Number(item.exchangeRateToCalculationCurrency)
        ) ||
          Number(item.exchangeRateToCalculationCurrency) <= 0)
      ) {
        setError(`Item ${i + 1}: enter a valid exchange rate.`);
        return;
      }
    }

    if (
      !Number.isFinite(Number(discountAmount)) ||
      !Number.isFinite(Number(taxAmount)) ||
      Number(discountAmount) < 0 ||
      Number(taxAmount) < 0
    ) {
      setError("Enter valid non-negative discount and tax amounts.");
      return;
    }

    if (Number(discountAmount) > totals.subtotal) {
      setError("Discount cannot exceed the quotation subtotal.");
      return;
    }

    const payload = {
      companyId: selectedCustomer.id,
      contactId: selectedContactId || null,
      calculationCurrency,
      discountAmount: discountAmount || "0",
      taxAmount: taxAmount || "0",
      paymentTerms: paymentTerms.trim() || null,
      customerTerms: customerTerms.trim() || null,
      internalNotes: internalNotes.trim() || null,

      items: items.map((item) => ({
        serviceType: item.serviceType,
        transportMode: getTransportMode(item.serviceType),
        description: item.description.trim(),
        origin: item.origin.trim() || null,
        destination: item.destination.trim() || null,
        quantity: item.quantity,
        currency: item.currency,
        unitCost: item.unitCost || "0",
        unitSellingPrice: item.unitSellingPrice || "0",

        exchangeRateToCalculationCurrency:
          item.currency === calculationCurrency
            ? "1"
            : item.exchangeRateToCalculationCurrency,

        packageType: item.packageType || null,
        packageCount: item.packageCount || null,
        grossWeightKg: item.grossWeightKg || null,
        volumeCbm: item.volumeCbm || null,
        internalNotes: item.internalNotes.trim() || null,
      })),
    };

    try {
      setSaving(true);

      const response = await fetch(
        `/api/quotations/${initialData.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to update quotation."
        );
      }

      router.push(`/quotations/${initialData.id}`);
      router.refresh();
    } catch (err) {
      setError(err.message || "An unexpected error occurred.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href={`/quotations/${initialData.id}`}
            className="mb-3 inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800"
          >
            <ArrowLeft size={16} />
            Back to Quotation
          </Link>

          <h1 className="text-2xl font-semibold text-gray-900">
            Edit Quotation
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Reference: {initialData.reference}
          </p>
        </div>

        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">
          DRAFT
        </span>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Customer */}
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Customer Information
          </h2>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Search / Change Customer">
              <div className="relative">
                <div className="relative">
                  <Search
                    size={17}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    className={`${inputClass} pl-9`}
                    value={customerSearch}
                    onChange={(e) => setCustomerSearch(e.target.value)}
                    placeholder="Search customer by name..."
                  />
                </div>

                {showCustomerResults && (
                  <div className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg">
                    {searchingCustomers && (
                      <p className="p-3 text-sm text-gray-500">
                        Searching...
                      </p>
                    )}

                    {!searchingCustomers &&
                      customerResults.length === 0 && (
                        <p className="p-3 text-sm text-gray-500">
                          No customers found.
                        </p>
                      )}

                    {customerResults.map((customer) => (
                      <button
                        key={customer.id}
                        type="button"
                        onClick={() => selectCustomer(customer)}
                        className="block w-full border-b border-gray-100 px-3 py-3 text-left hover:bg-gray-50"
                      >
                        <span className="block text-sm font-medium text-gray-900">
                          {customer.companyName}
                        </span>
                        <span className="text-xs text-gray-500">
                          {customer.companyCode || ""}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </Field>

            <Field label="Selected Customer">
              <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2.5">
                <p className="text-sm font-semibold text-gray-900">
                  {selectedCustomer?.companyName || "No customer selected"}
                </p>
                <p className="mt-0.5 text-xs text-gray-500">
                  {selectedCustomer?.companyCode || ""}
                </p>
              </div>
            </Field>

            <Field label="Contact Person">
              <select
                className={selectClass}
                value={selectedContactId}
                onChange={(e) => setSelectedContactId(e.target.value)}
              >
                <option value="">No contact selected</option>
                {contacts.map((contact) => (
                  <option key={contact.id} value={contact.id}>
                    {contact.fullName}
                    {contact.jobTitle ? ` – ${contact.jobTitle}` : ""}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Calculation Currency">
              <select
                className={selectClass}
                value={calculationCurrency}
                onChange={(e) => changeCalculationCurrency(e.target.value)}
              >
                {CURRENCIES.map((currency) => (
                  <option key={currency} value={currency}>
                    {currency}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </section>

        {/* Quotation Items */}
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Quotation Items
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Edit the services, costs, selling prices and shipment details.
              </p>
            </div>

            <button
              type="button"
              onClick={addItem}
              disabled={items.length >= 50}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Plus size={16} />
              Add Item
            </button>
          </div>

          <div className="space-y-5">
            {items.map((item, index) => (
              <div
                key={index}
                className="rounded-xl border border-gray-200 bg-gray-50 p-4"
              >
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-semibold text-gray-800">
                    Item {index + 1}
                  </h3>

                  <button
                    type="button"
                    onClick={() => removeItem(index)}
                    disabled={items.length === 1}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-sm text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-30"
                  >
                    <Trash2 size={15} />
                    Remove
                  </button>
                </div>

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  <Field label="Service Type">
                    <select
                      className={selectClass}
                      value={item.serviceType}
                      onChange={(e) =>
                        updateItem(index, "serviceType", e.target.value)
                      }
                    >
                      {SERVICE_TYPES.map((service) => (
                        <option key={service.value} value={service.value}>
                          {service.label}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Description">
                    <input
                      className={inputClass}
                      value={item.description}
                      onChange={(e) =>
                        updateItem(index, "description", e.target.value)
                      }
                      placeholder="Service description"
                      required
                    />
                  </Field>

                  <Field label="Quantity">
                    <input
                      type="number"
                      min="0.001"
                      step="0.001"
                      className={inputClass}
                      value={item.quantity}
                      onChange={(e) =>
                        updateItem(index, "quantity", e.target.value)
                      }
                      required
                    />
                  </Field>

                  <Field label="Origin">
                    <input
                      className={inputClass}
                      value={item.origin}
                      onChange={(e) =>
                        updateItem(index, "origin", e.target.value)
                      }
                      placeholder="Origin"
                    />
                  </Field>

                  <Field label="Destination">
                    <input
                      className={inputClass}
                      value={item.destination}
                      onChange={(e) =>
                        updateItem(index, "destination", e.target.value)
                      }
                      placeholder="Destination"
                    />
                  </Field>

                  <Field label="Currency">
                    <select
                      className={selectClass}
                      value={item.currency}
                      onChange={(e) =>
                        updateItem(index, "currency", e.target.value)
                      }
                    >
                      {CURRENCIES.map((currency) => (
                        <option key={currency} value={currency}>
                          {currency}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <Field label="Unit Cost">
                    <input
                      type="number"
                      min="0"
                      step="0.0001"
                      className={inputClass}
                      value={item.unitCost}
                      onChange={(e) =>
                        updateItem(index, "unitCost", e.target.value)
                      }
                    />
                  </Field>

                  <Field label="Unit Selling Price">
                    <input
                      type="number"
                      min="0"
                      step="0.0001"
                      className={inputClass}
                      value={item.unitSellingPrice}
                      onChange={(e) =>
                        updateItem(index, "unitSellingPrice", e.target.value)
                      }
                    />
                  </Field>

                  <Field label={`Exchange Rate to ${calculationCurrency}`}>
                    <input
                      type="number"
                      min="0.00000001"
                      step="0.00000001"
                      className={`${inputClass} disabled:bg-gray-100`}
                      value={
                        item.currency === calculationCurrency
                          ? "1"
                          : item.exchangeRateToCalculationCurrency
                      }
                      disabled={item.currency === calculationCurrency}
                      onChange={(e) =>
                        updateItem(
                          index,
                          "exchangeRateToCalculationCurrency",
                          e.target.value
                        )
                      }
                    />
                  </Field>

                  <Field label="Package Type">
                    <input
                      className={inputClass}
                      value={item.packageType}
                      onChange={(e) =>
                        updateItem(index, "packageType", e.target.value)
                      }
                      placeholder="Carton, Pallet, Crate..."
                    />
                  </Field>

                  <Field label="Package Count">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      className={inputClass}
                      value={item.packageCount}
                      onChange={(e) =>
                        updateItem(index, "packageCount", e.target.value)
                      }
                    />
                  </Field>

                  <Field label="Gross Weight (kg)">
                    <input
                      type="number"
                      min="0"
                      step="0.001"
                      className={inputClass}
                      value={item.grossWeightKg}
                      onChange={(e) =>
                        updateItem(index, "grossWeightKg", e.target.value)
                      }
                    />
                  </Field>

                  <Field label="Volume (CBM)">
                    <input
                      type="number"
                      min="0"
                      step="0.0001"
                      className={inputClass}
                      value={item.volumeCbm}
                      onChange={(e) =>
                        updateItem(index, "volumeCbm", e.target.value)
                      }
                    />
                  </Field>

                  <Field label="Item Internal Notes" className="md:col-span-2">
                    <input
                      className={inputClass}
                      value={item.internalNotes}
                      onChange={(e) =>
                        updateItem(index, "internalNotes", e.target.value)
                      }
                      placeholder="Internal notes"
                    />
                  </Field>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Financial Summary */}
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Financial Summary
          </h2>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label={`Discount (${calculationCurrency})`}>
              <input
                type="number"
                min="0"
                step="0.01"
                className={inputClass}
                value={discountAmount}
                onChange={(e) => setDiscountAmount(e.target.value)}
              />
            </Field>

            <Field label={`Tax (${calculationCurrency})`}>
              <input
                type="number"
                min="0"
                step="0.01"
                className={inputClass}
                value={taxAmount}
                onChange={(e) => setTaxAmount(e.target.value)}
              />
            </Field>
          </div>

          <div className="mt-5 grid gap-3 rounded-lg bg-gray-50 p-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <p className="text-sm text-gray-500">Total Cost</p>
              <p className="mt-1 text-lg font-semibold text-gray-900">
                {formatMoney(totals.totalCost)} {calculationCurrency}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Subtotal</p>
              <p className="mt-1 text-lg font-semibold text-gray-900">
                {formatMoney(totals.subtotal)} {calculationCurrency}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Gross Profit</p>
              <p className="mt-1 text-lg font-semibold text-gray-900">
                {formatMoney(totals.grossProfit)} {calculationCurrency}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Gross Profit Margin</p>
              <p className="mt-1 text-lg font-semibold text-gray-900">
                {totals.margin.toFixed(2)}%
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Discount</p>
              <p className="mt-1 text-lg font-semibold text-gray-900">
                {formatMoney(totals.discount)} {calculationCurrency}
              </p>
            </div>

            <div>
              <p className="text-sm text-gray-500">Tax</p>
              <p className="mt-1 text-lg font-semibold text-gray-900">
                {formatMoney(totals.tax)} {calculationCurrency}
              </p>
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <div className="mt-2 rounded-lg bg-blue-50 p-4">
                <p className="text-sm font-medium text-blue-700">
                  Quotation Total
                </p>
                <p className="mt-1 text-2xl font-bold text-blue-900">
                  {formatMoney(totals.total)} {calculationCurrency}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Terms and Notes */}
        <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">
            Terms and Notes
          </h2>

          <div className="space-y-4">
            <Field label="Payment Terms">
              <textarea
                rows={2}
                className={inputClass}
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
              />
            </Field>

            <Field label="Customer Terms">
              <textarea
                rows={3}
                className={inputClass}
                value={customerTerms}
                onChange={(e) => setCustomerTerms(e.target.value)}
              />
            </Field>

            <Field label="Internal Notes">
              <textarea
                rows={3}
                className={inputClass}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
              />
            </Field>
          </div>
        </section>

        {/* Actions */}
        <div className="flex flex-wrap justify-end gap-3 pb-6">
          <Link
            href={`/quotations/${initialData.id}`}
            className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save size={17} />
                Save Changes
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
