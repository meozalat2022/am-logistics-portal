
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  UserRound,
  Plus,
  Trash2,
  Save,
  Loader2,
  Star,
} from "lucide-react";

const emptyContact = () => ({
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

export default function NewCustomerClient() {
  const router = useRouter();

  const [company, setCompany] = useState({
    companyName: "",
    country: "",
    address: "",
    taxNumber: "",
    website: "",
    notes: "",
  });

  const [contacts, setContacts] = useState([
    { ...emptyContact(), isPrimary: true },
  ]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function updateCompany(field, value) {
    setCompany((previous) => ({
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
    setContacts((previous) => [...previous, emptyContact()]);
  }

  function removeContact(index) {
    setContacts((previous) => {
      if (previous.length === 1) return previous;

      const updated = previous.filter((_, i) => i !== index);

      if (!updated.some((contact) => contact.isPrimary)) {
        updated[0].isPrimary = true;
      }

      return updated;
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

    if (!company.companyName.trim()) {
      setError("Company name is required.");
      return;
    }

    if (contacts.length === 0) {
      setError("Please add at least one contact person.");
      return;
    }

    for (let i = 0; i < contacts.length; i++) {
      const contact = contacts[i];
      const contactNumber = i + 1;

      if (!contact.fullName.trim()) {
        setError(
          `Contact Person ${contactNumber}: Full Name is required.`
        );
        return;
      }

      if (!contact.jobTitle.trim()) {
        setError(
          `Contact Person ${contactNumber}: Job Title is required.`
        );
        return;
      }

      if (!contact.email.trim()) {
        setError(
          `Contact Person ${contactNumber}: Email is required.`
        );
        return;
      }

      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailPattern.test(contact.email.trim())) {
        setError(
          `Contact Person ${contactNumber}: Please enter a valid email address.`
        );
        return;
      }

      if (!contact.mobile.trim()) {
        setError(
          `Contact Person ${contactNumber}: Mobile Number is required.`
        );
        return;
      }
    }

    setLoading(true);

    try {
      const response = await fetch("/api/customers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...company,
          contacts,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to create customer.");
      }

      router.push("/customers");
      router.refresh();
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <main className="mx-auto max-w-[1100px] p-5 md:p-8">
        {/* Header */}
        <div className="mb-7">
          <Link
            href="/customers"
            className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-[#062F5B]"
          >
            <ArrowLeft size={17} />
            Back to Customers
          </Link>

          <p className="mb-1 text-sm text-slate-400">
            CRM / Customers / New Customer
          </p>

          <h1 className="text-2xl font-bold text-[#062F5B] md:text-3xl">
            Add New Customer
          </h1>

          <p className="mt-2 text-sm text-slate-500">
            Register a company and its contact persons.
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

            <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2">
              <Field label="Company Name" required>
                <input
                  type="text"
                  required
                  value={company.companyName}
                  onChange={(e) =>
                    updateCompany("companyName", e.target.value)
                  }
                  placeholder="Enter company name"
                  className="form-input"
                />
              </Field>

              <Field label="Country">
                <input
                  type="text"
                  value={company.country}
                  onChange={(e) => updateCompany("country", e.target.value)}
                  placeholder="e.g. Egypt"
                  className="form-input"
                />
              </Field>

              <Field label="Address">
                <input
                  type="text"
                  value={company.address}
                  onChange={(e) => updateCompany("address", e.target.value)}
                  placeholder="Company address"
                  className="form-input"
                />
              </Field>

              <Field label="Tax Number">
                <input
                  type="text"
                  value={company.taxNumber}
                  onChange={(e) => updateCompany("taxNumber", e.target.value)}
                  placeholder="Tax registration number"
                  className="form-input"
                />
              </Field>

              <Field label="Website">
                <input
                  type="text"
                  value={company.website}
                  onChange={(e) => updateCompany("website", e.target.value)}
                  placeholder="www.company.com"
                  className="form-input"
                />
              </Field>

              <div className="md:col-span-2">
                <Field label="Company Notes">
                  <textarea
                    rows={3}
                    value={company.notes}
                    onChange={(e) => updateCompany("notes", e.target.value)}
                    placeholder="Additional information about this company..."
                    className="form-input resize-y"
                  />
                </Field>
              </div>
            </div>
          </section>

          {/* Contact Persons */}
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-orange-50 p-2.5 text-[#F97808]">
                  <UserRound size={20} />
                </div>

                <div>
                  <h2 className="font-bold text-slate-800">
                    Contact Persons
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Add one or more people associated with this company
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

            <div className="space-y-5 p-5">
              {contacts.map((contact, index) => (
                <div
                  key={index}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 md:p-5"
                >
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#062F5B] text-xs font-bold text-white">
                        {index + 1}
                      </span>

                      <h3 className="text-sm font-bold text-slate-700">
                        Contact Person {index + 1}
                      </h3>

                      {contact.isPrimary && (
                        <span className="rounded-full bg-orange-50 px-2.5 py-1 text-[10px] font-semibold text-[#F97808]">
                          Primary Contact
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      {!contact.isPrimary && (
                        <button
                          type="button"
                          onClick={() => setPrimaryContact(index)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 transition hover:text-[#F97808]"
                        >
                          <Star size={14} />
                          Set as Primary
                        </button>
                      )}

                      {contacts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeContact(index)}
                          title="Remove contact"
                          className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <Field label="Full Name" required>
                      <input
                        type="text"
                        required
                        value={contact.fullName}
                        onChange={(e) =>
                          updateContact(index, "fullName", e.target.value)
                        }
                        placeholder="Contact full name"
                        className="form-input"
                      />
                    </Field>

                    <Field label="Job Title" required>
                      <input
                        type="text"
                        required
                        value={contact.jobTitle}
                        onChange={(e) =>
                          updateContact(index, "jobTitle", e.target.value)
                        }
                        placeholder="e.g. Operations Manager"
                        className="form-input"
                      />
                    </Field>

                    <Field label="Department">
                      <input
                        type="text"
                        value={contact.department}
                        onChange={(e) =>
                          updateContact(index, "department", e.target.value)
                        }
                        placeholder="e.g. Operations"
                        className="form-input"
                      />
                    </Field>

                    <Field label="Email" required>
                      <input
                        type="email"
                        required
                        value={contact.email}
                        onChange={(e) =>
                          updateContact(index, "email", e.target.value)
                        }
                        placeholder="name@company.com"
                        className="form-input"
                      />
                    </Field>

                    <Field label="Phone">
                      <input
                        type="tel"
                        value={contact.phone}
                        onChange={(e) =>
                          updateContact(index, "phone", e.target.value)
                        }
                        placeholder="Office phone"
                        className="form-input"
                      />
                    </Field>

                    <Field label="Mobile" required>
                      <input
                        type="tel"
                        required
                        value={contact.mobile}
                        onChange={(e) =>
                          updateContact(index, "mobile", e.target.value)
                        }
                        placeholder="+20..."
                        className="form-input"
                      />
                    </Field>

                    <Field label="WhatsApp">
                      <input
                        type="tel"
                        value={contact.whatsapp}
                        onChange={(e) =>
                          updateContact(index, "whatsapp", e.target.value)
                        }
                        placeholder="+20..."
                        className="form-input"
                      />
                    </Field>

                    <Field label="Contact Notes">
                      <input
                        type="text"
                        value={contact.notes}
                        onChange={(e) =>
                          updateContact(index, "notes", e.target.value)
                        }
                        placeholder="Additional contact information"
                        className="form-input"
                      />
                    </Field>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Error */}
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col-reverse justify-end gap-3 sm:flex-row">
            <Link
              href="/customers"
              className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
            >
              Cancel
            </Link>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#062F5B] px-7 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0a427b] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  Saving Customer...
                </>
              ) : (
                <>
                  <Save size={17} />
                  Save Customer
                </>
              )}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}

function Field({ label, required, children }) {
  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-slate-600">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}
