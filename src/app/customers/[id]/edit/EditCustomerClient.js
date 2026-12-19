
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  Users,
  Plus,
  Trash2,
  Star,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";

const emptyContact = () => ({
  id: null,
  fullName: "",
  jobTitle: "",
  department: "",
  email: "",
  phone: "",
  mobile: "",
  whatsapp: "",
  notes: "",
  isPrimary: false,
});

export default function EditCustomerClient({ customerId }) {
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [form, setForm] = useState({
    companyName: "",
    country: "",
    address: "",
    taxNumber: "",
    website: "",
    notes: "",
    isActive: true,
  });

  const [contacts, setContacts] = useState([]);

  useEffect(() => {
    let cancelled = false;

    async function loadCustomer() {
      try {
        const response = await fetch(`/api/customers/${customerId}`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load customer");
        }

        if (cancelled) return;

        const customer = data.customer;

        setForm({
          companyName: customer.companyName || "",
          country: customer.country || "",
          address: customer.address || "",
          taxNumber: customer.taxNumber || "",
          website: customer.website || "",
          notes: customer.notes || "",
          isActive: customer.isActive,
        });

        const activeContacts = customer.contacts
          .filter((contact) => contact.isActive)
          .map((contact) => ({
            id: contact.id,
            fullName: contact.fullName || "",
            jobTitle: contact.jobTitle || "",
            department: contact.department || "",
            email: contact.email || "",
            phone: contact.phone || "",
            mobile: contact.mobile || "",
            whatsapp: contact.whatsapp || "",
            notes: contact.notes || "",
            isPrimary: contact.isPrimary,
          }));

        if (activeContacts.length > 0) {
          if (!activeContacts.some((contact) => contact.isPrimary)) {
            activeContacts[0].isPrimary = true;
          }

          setContacts(activeContacts);
        } else {
          setContacts([{ ...emptyContact(), isPrimary: true }]);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Unable to load customer");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadCustomer();

    return () => {
      cancelled = true;
    };
  }, [customerId]);

  function updateCompany(field, value) {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));
  }

  function updateContact(index, field, value) {
    setContacts((previous) =>
      previous.map((contact, i) =>
        i === index ? { ...contact, [field]: value } : contact
      )
    );
  }

  function addContact() {
    setContacts((previous) => [
      ...previous,
      emptyContact(),
    ]);
  }

  function removeContact(index) {
    setContacts((previous) => {
      const remaining = previous.filter((_, i) => i !== index);

      if (remaining.length > 0 && !remaining.some((c) => c.isPrimary)) {
        remaining[0].isPrimary = true;
      }

      return remaining;
    });
  }

  function setPrimaryContact(index) {
    setContacts((previous) =>
      previous.map((contact, i) => ({
        ...contact,
        isPrimary: i === index,
      }))
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!form.companyName.trim()) {
      setError("Company name is required.");
      return;
    }

    if (contacts.length === 0) {
      setError("At least one contact person is required.");
      return;
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    for (let i = 0; i < contacts.length; i++) {
      const contact = contacts[i];
      const contactNumber = i + 1;

      if (!contact.fullName.trim()) {
        setError(`Contact Person ${contactNumber}: Full Name is required.`);
        return;
      }

      if (!contact.jobTitle.trim()) {
        setError(`Contact Person ${contactNumber}: Job Title is required.`);
        return;
      }

      if (!contact.email.trim()) {
        setError(`Contact Person ${contactNumber}: Email is required.`);
        return;
      }

      if (!emailPattern.test(contact.email.trim())) {
        setError(`Contact Person ${contactNumber}: Please enter a valid email address.`);
        return;
      }

      if (!contact.mobile.trim()) {
        setError(`Contact Person ${contactNumber}: Mobile Number is required.`);
        return;
      }
    }

    if (!contacts.some((contact) => contact.isPrimary)) {
      setError("Please select a primary contact.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(`/api/customers/${customerId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          contacts,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update customer");
      }

      setSuccess("Customer updated successfully.");

      router.push(`/customers/${customerId}`);
      router.refresh();
    } catch (err) {
      setError(err.message || "Something went wrong while saving.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-3 bg-[#f5f7fa] text-sm text-slate-500">
        <Loader2 size={20} className="animate-spin" />
        Loading customer information...
      </div>
    );
  }

  if (error && contacts.length === 0 && !form.companyName) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f7fa] p-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <AlertCircle size={30} className="mx-auto mb-3 text-red-500" />
          <p className="font-semibold text-slate-800">{error}</p>
          <Link
            href="/customers"
            className="mt-5 inline-block rounded-lg bg-[#062F5B] px-5 py-2.5 text-sm font-semibold text-white"
          >
            Back to Customers
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <main className="mx-auto max-w-[1200px] p-5 md:p-8">
        {/* Header */}
        <div className="mb-7">
          <Link
            href={`/customers/${customerId}`}
            className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-[#062F5B]"
          >
            <ArrowLeft size={17} />
            Back to Customer Profile
          </Link>

          <p className="mb-1 text-sm text-slate-400">
            CRM / Customers / Edit Customer
          </p>

          <h1 className="text-2xl font-bold text-[#062F5B] md:text-3xl">
            Edit Customer
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Update company information and manage contact persons.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Company Information */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center gap-3 border-b border-slate-100 p-5">
              <div className="rounded-xl bg-blue-50 p-2.5 text-[#062F5B]">
                <Building2 size={20} />
              </div>
              <div>
                <h2 className="font-bold text-slate-800">
                  Company Information
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Basic details about the customer company
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2 md:p-6">
              <Field
                label="Company Name"
                required
                value={form.companyName}
                onChange={(value) => updateCompany("companyName", value)}
                placeholder="Company name"
              />

              <Field
                label="Country"
                value={form.country}
                onChange={(value) => updateCompany("country", value)}
                placeholder="e.g. Egypt"
              />

              <Field
                label="Address"
                value={form.address}
                onChange={(value) => updateCompany("address", value)}
                placeholder="Company address"
              />

              <Field
                label="Tax Number"
                value={form.taxNumber}
                onChange={(value) => updateCompany("taxNumber", value)}
                placeholder="Tax registration number"
              />

              <Field
                label="Website"
                value={form.website}
                onChange={(value) => updateCompany("website", value)}
                placeholder="www.company.com"
              />

              <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-4">
                <input
                  id="isActive"
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => updateCompany("isActive", e.target.checked)}
                  className="h-4 w-4 accent-[#062F5B]"
                />
                <label htmlFor="isActive" className="cursor-pointer">
                  <span className="block text-sm font-semibold text-slate-700">
                    Active Customer
                  </span>
                  <span className="mt-1 block text-xs text-slate-400">
                    Enable or deactivate this customer account
                  </span>
                </label>
              </div>

              <div className="md:col-span-2">
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  Company Notes
                </label>
                <textarea
                  value={form.notes}
                  onChange={(e) => updateCompany("notes", e.target.value)}
                  rows={4}
                  placeholder="Additional information about this company..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-3 text-sm outline-none transition focus:border-[#062F5B] focus:ring-2 focus:ring-blue-50"
                />
              </div>
            </div>
          </section>

          {/* Contacts */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-orange-50 p-2.5 text-[#F97808]">
                  <Users size={20} />
                </div>
                <div>
                  <h2 className="font-bold text-slate-800">
                    Contact Persons
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Manage the people associated with this company
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={addContact}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#062F5B] px-4 py-2.5 text-sm font-semibold text-[#062F5B] transition hover:bg-blue-50"
              >
                <Plus size={16} />
                Add Contact
              </button>
            </div>

            <div className="space-y-5 p-5 md:p-6">
              {contacts.map((contact, index) => (
                <div
                  key={contact.id || `new-${index}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 md:p-5"
                >
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#062F5B] text-xs font-bold text-white">
                        {index + 1}
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-slate-800">
                          Contact Person {index + 1}
                        </h3>
                        {contact.isPrimary && (
                          <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-orange-600">
                            <Star size={11} />
                            Primary Contact
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {!contact.isPrimary && (
                        <button
                          type="button"
                          onClick={() => setPrimaryContact(index)}
                          className="rounded-lg border border-orange-200 px-3 py-2 text-xs font-semibold text-orange-700 hover:bg-orange-50"
                        >
                          Set as Primary
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => removeContact(index)}
                        disabled={contacts.length === 1}
                        title="Remove contact"
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field
                      label="Full Name"
                      required
                      value={contact.fullName}
                      onChange={(value) =>
                        updateContact(index, "fullName", value)
                      }
                      placeholder="Contact full name"
                    />

                    <Field
                      label="Job Title"
                      required
                      value={contact.jobTitle}
                      onChange={(value) =>
                        updateContact(index, "jobTitle", value)
                      }
                      placeholder="e.g. Operations Manager"
                    />

                    <Field
                      label="Department"
                      value={contact.department}
                      onChange={(value) =>
                        updateContact(index, "department", value)
                      }
                      placeholder="e.g. Operations"
                    />

                    <Field
                      label="Email"
                      type="email"
                      required
                      value={contact.email}
                      onChange={(value) =>
                        updateContact(index, "email", value)
                      }
                      placeholder="name@company.com"
                    />

                    <Field
                      label="Phone"
                      value={contact.phone}
                      onChange={(value) =>
                        updateContact(index, "phone", value)
                      }
                      placeholder="Office phone"
                    />

                    <Field
                      label="Mobile"
                      type="tel"
                      required
                      value={contact.mobile}
                      onChange={(value) =>
                        updateContact(index, "mobile", value)
                      }
                      placeholder="+20..."
                    />

                    <Field
                      label="WhatsApp"
                      value={contact.whatsapp}
                      onChange={(value) =>
                        updateContact(index, "whatsapp", value)
                      }
                      placeholder="+20..."
                    />

                    <div className="md:col-span-2">
                      <label className="mb-2 block text-xs font-semibold text-slate-700">
                        Contact Notes
                      </label>
                      <textarea
                        value={contact.notes}
                        onChange={(e) =>
                          updateContact(index, "notes", e.target.value)
                        }
                        rows={2}
                        placeholder="Additional contact information..."
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none focus:border-[#062F5B] focus:ring-2 focus:ring-blue-50"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Messages */}
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <AlertCircle size={18} className="shrink-0" />
              {error}
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-700">
              <CheckCircle2 size={18} />
              {success}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col-reverse justify-end gap-3 pb-8 sm:flex-row">
            <Link
              href={`/customers/${customerId}`}
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#062F5B] px-7 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0a427b] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  Saving Changes...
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
      </main>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false,
}) {
  return (
    <div>
      <label className="mb-2 block text-xs font-semibold text-slate-700">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>

      <input
        type={type}
        required={required}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-[#062F5B] focus:ring-2 focus:ring-blue-50"
      />
    </div>
  );
}
