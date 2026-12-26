
"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  Search,
  RefreshCw,
  Users,
  BriefcaseBusiness,
  AlertCircle,
  Plus,
  X,
  Home,
  Pencil,
  Trash2,
  ArrowLeft,
} from "lucide-react";
import Link from "next/link";

const emptyCompany = {
  companyName: "",
  address: "",
  country: "",
  taxNumber: "",
  website: "",
  notes: "",
};

const emptyContact = {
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
  isActive: true,
};


export default function CompanyDirectoryClient({ config }) {
  const [companies, setCompanies] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState("create");
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [companyForm, setCompanyForm] = useState(emptyCompany);
  const [contacts, setContacts] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState(null);

  const [existingSearch, setExistingSearch] = useState("");
  const [availableCompanies, setAvailableCompanies] = useState([]);
  const [searchingExisting, setSearchingExisting] = useState(false);

  const fetchCompanies = useCallback(async (showRefresh = false) => {
    if (showRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const params = new URLSearchParams();

      if (search.trim()) params.set("search", search.trim());
      if (status !== "all") params.set("status", status);

      const query = params.toString();
      const url = `/api/company-directory/${config.type}${query ? `?${query}` : ""}`;

      const response = await fetch(url);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to load companies.");
      }

      setCompanies(data.companies || []);
    } catch (err) {
      setError(err.message || "Unable to load companies.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [config.type, search, status]);

  useEffect(() => {
    fetchCompanies();
  }, [fetchCompanies]);

  // Search for companies already registered under other classifications.
  useEffect(() => {
    if (!modalOpen || modalMode !== "existing") return;

    const term = existingSearch.trim();

    if (term.length < 2) {
      setAvailableCompanies([]);
      setSearchingExisting(false);
      return;
    }

    const controller = new AbortController();

    const timer = setTimeout(async () => {
      setSearchingExisting(true);

      try {
        const response = await fetch(
          `/api/company-directory/${config.type}/available?search=${encodeURIComponent(term)}`,
          { signal: controller.signal }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Company search failed.");
        }

        setAvailableCompanies(data.companies || []);
      } catch (err) {
        if (err.name !== "AbortError") {
          setFormError(err.message || "Unable to search companies.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearchingExisting(false);
        }
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [existingSearch, modalOpen, modalMode, config.type]);

  const openCreateModal = () => {
    setModalMode("create");
    setCompanyForm({ ...emptyCompany });
    setContacts([]);
    setSelectedCompany(null);
    setExistingSearch("");
    setAvailableCompanies([]);
    setFormError("");
    setModalOpen(true);
  };

  const openExistingModal = () => {
    setModalMode("existing");
    setCompanyForm({ ...emptyCompany });
    setContacts([]);
    setSelectedCompany(null);
    setExistingSearch("");
    setAvailableCompanies([]);
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (company) => {
    setModalMode("edit");
    setCompanyForm({
      companyName: company.companyName || "",
      address: company.address || "",
      country: company.country || "",
      taxNumber: company.taxNumber || "",
      website: company.website || "",
      notes: company.notes || "",
    });

    setContacts(
      (company.contacts || []).map((contact) => ({
        ...contact,
        isActive: true,
      }))
    );

    setSelectedCompany(company);
    setFormError("");
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;
    setModalOpen(false);
    setFormError("");
  };

  const updateCompanyField = (field, value) => {
    setCompanyForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const addContact = () => {
    setContacts((current) => [
      ...current,
      { ...emptyContact },
    ]);
  };

  const updateContact = (index, field, value) => {
    setContacts((current) =>
      current.map((contact, i) => {
        if (i !== index) return contact;

        if (field === "isPrimary" && value) {
          return { ...contact, isPrimary: true };
        }

        return { ...contact, [field]: value };
      }).map((contact, i) => {
        if (field === "isPrimary" && value && i !== index) {
          return { ...contact, isPrimary: false };
        }
        return contact;
      })
    );
  };

  const removeContact = (index) => {
    setContacts((current) => {
      const updated = current.filter((_, i) => i !== index);

      if (!updated.some((contact) => contact.isPrimary) && updated.length) {
        updated[0] = { ...updated[0], isPrimary: true };
      }

      return updated;
    });
  };

  const selectExistingCompany = (company) => {
    setSelectedCompany(company);
    setAvailableCompanies([]);
    setExistingSearch("");
    setFormError("");
  };

  const submitCompany = async (event) => {
    event.preventDefault();
    setFormError("");

    if (modalMode === "existing" && !selectedCompany) {
      setFormError("Please select an existing company.");
      return;
    }

    if (modalMode !== "existing" && !companyForm.companyName.trim()) {
      setFormError("Company name is required.");
      return;
    }

    const submittedContacts = contacts.map((contact) => ({
      ...contact,
      fullName: contact.fullName.trim(),
    }));

    if (submittedContacts.some((contact) => !contact.fullName)) {
      setFormError("Please enter a full name for every contact, or remove the empty contact.");
      return;
    }

    if (
      submittedContacts.filter(
        (contact) => contact.isActive !== false && contact.isPrimary
      ).length > 1
    ) {
      setFormError("Only one active primary contact is allowed.");
      return;
    }

    setSaving(true);

    try {
      let url;
      let method;
      let body;

      if (modalMode === "edit") {
        url = `/api/company-directory/${config.type}/${selectedCompany.id}`;
        method = "PUT";
        body = {
          ...companyForm,
          contacts: submittedContacts,
        };
      } else {
        url = `/api/company-directory/${config.type}`;
        method = "POST";

        if (modalMode === "existing") {
          body = {
            companyId: selectedCompany.id,
            ...(submittedContacts.length > 0
              ? { contacts: submittedContacts }
              : {}),
          };
        } else {
          body = {
            ...companyForm,
            contacts: submittedContacts,
          };
        }
      }

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save company.");
      }

      setModalOpen(false);
      await fetchCompanies(true);
    } catch (err) {
      setFormError(err.message || "Unable to save company.");
    } finally {
      setSaving(false);
    }
  };

  const totalCompanies = companies.length;

  const activeCompanies = companies.filter(
    (company) => company.isActive
  ).length;

  const totalContacts = companies.reduce(
    (total, company) => total + (company.contacts?.length || 0),
    0
  );

  const totalOperations = companies.reduce(
    (total, company) => total + (company._count?.operations || 0),
    0
  );

  const getPrimaryContact = (company) => {
    const contacts = company.contacts || [];

    return (
      contacts.find((contact) => contact.isPrimary && contact.isActive) ||
      contacts.find((contact) => contact.isActive) ||
      null
    );
  };

  return (
    <div className="space-y-6 p-6 lg:p-8">
      {/* Page Header */}
      {/* Page Header */}
<div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
  <div>
    <div className="mb-2 text-sm text-gray-500">
      Company Directories / {config.title}
    </div>

    <h1 className="text-2xl font-bold text-[#062F5B]">
      {config.title}
    </h1>

    <p className="mt-1 text-sm text-gray-500">
      {config.description}
    </p>
  </div>

  <div className="flex flex-wrap gap-2">
    <Link
      href="/"
      className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-[#062F5B] transition hover:bg-gray-50"
    >
      <Home size={16} />
      Home
    </Link>

    <button
      type="button"
      onClick={openExistingModal}
      className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#062F5B] bg-white px-4 py-2.5 text-sm font-medium text-[#062F5B] transition hover:bg-blue-50"
    >
      <Search size={16} />
      Add Existing
    </button>

    <button
      type="button"
      onClick={openCreateModal}
      className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#062F5B] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#0a427a]"
    >
      <Plus size={17} />
      Add New Company
    </button>

    <button
      type="button"
      onClick={() => fetchCompanies(true)}
      disabled={loading || refreshing}
      className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
    >
      <RefreshCw
        size={16}
        className={refreshing ? "animate-spin" : ""}
      />
      Refresh
    </button>
  </div>
</div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard title="Total Companies" value={totalCompanies} icon={Building2} />
        <SummaryCard title="Active Companies" value={activeCompanies} icon={Users} />
        <SummaryCard title="Total Contacts" value={totalContacts} icon={Users} />
        <SummaryCard title="Related Operations" value={totalOperations} icon={BriefcaseBusiness} />
      </div>

      {/* Directory Table */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by company name, code, or contact..."
              className="w-full rounded-lg border border-gray-200 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-[#062F5B] focus:ring-2 focus:ring-[#062F5B]/10"
            />
          </div>

          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-[#062F5B]"
          >
            <option value="all">All Companies</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>

        {error && (
          <div className="m-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1150px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-5 py-4 font-semibold">Company</th>
                <th className="px-5 py-4 font-semibold">Company ID</th>
                <th className="px-5 py-4 font-semibold">Primary Contact</th>
                <th className="px-5 py-4 font-semibold">Contact Details</th>
                <th className="px-5 py-4 text-center font-semibold">Contacts</th>
                <th className="px-5 py-4 text-center font-semibold">Operations</th>
                <th className="px-5 py-4 text-center font-semibold">Status</th>
                <th className="px-5 py-4 text-right font-semibold">Action</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-gray-500">
                    Loading companies...
                  </td>
                </tr>
              ) : companies.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-gray-500">
                    {error ? "Companies could not be loaded." : "No companies found in this directory."}
                  </td>
                </tr>
              ) : (
                companies.map((company) => {
                  const primaryContact = getPrimaryContact(company);
                  const activeContactCount = (company.contacts || []).filter(
                    (contact) => contact.isActive
                  ).length;

                  return (
                    <tr key={company.id} className="transition hover:bg-gray-50">
                      <td className="px-5 py-4">
                        <Link
                          href={`/company-directory/${config.type}/${company.id}`}
                          className="font-semibold text-[#062F5B] hover:text-blue-700 hover:underline"
                        >
                          {company.companyName}
                        </Link>                        {company.country && (
                          <div className="mt-1 text-xs text-gray-500">{company.country}</div>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        <span className="font-mono text-xs font-medium text-[#062F5B]">
                          {company.companyCode || "—"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        {primaryContact ? (
                          <>
                            <div className="font-medium text-gray-800">{primaryContact.fullName}</div>
                            {primaryContact.jobTitle && (
                              <div className="mt-1 text-xs text-gray-500">{primaryContact.jobTitle}</div>
                            )}
                          </>
                        ) : (
                          <span className="text-gray-400">No contact assigned</span>
                        )}
                      </td>

                      <td className="px-5 py-4">
                        {primaryContact ? (
                          <div className="space-y-1 text-xs text-gray-600">
                            <div>{primaryContact.email || "—"}</div>
                            <div>{primaryContact.mobile || primaryContact.phone || "—"}</div>
                          </div>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>

                      <td className="px-5 py-4 text-center text-gray-700">{activeContactCount}</td>
                      <td className="px-5 py-4 text-center text-gray-700">{company._count?.operations || 0}</td>

                      <td className="px-5 py-4 text-center">
                        <span className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${company.isActive
                            ? "bg-green-50 text-green-700"
                            : "bg-gray-100 text-gray-500"
                          }`}>
                          {company.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(company)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-[#062F5B] transition hover:bg-blue-50"
                        >
                          <Pencil size={14} />
                          Edit
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {!loading && companies.length > 0 && (
          <div className="border-t border-gray-100 px-5 py-3 text-xs text-gray-500">
            Showing {companies.length} companies
          </div>
        )}
      </div>

      {/* Company Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:p-8">
          <div className="my-auto w-full max-w-3xl overflow-hidden rounded-xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
              <div>
                <h2 className="text-lg font-bold text-[#062F5B]">
                  {modalMode === "edit"
                    ? "Edit Company"
                    : modalMode === "existing"
                      ? "Add Existing Company"
                      : "Create New Company"}
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  {modalMode === "edit"
                    ? "Update company information and contact persons."
                    : modalMode === "existing"
                      ? "Register an existing company in this directory."
                      : "Create a new company record in the unified Company Master."}
                </p>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={submitCompany}>
              <div className="max-h-[70vh] space-y-6 overflow-y-auto p-6">
                {modalMode === "existing" ? (
                  <section className="space-y-4">
                    <div>
                      <label className="mb-2 block text-sm font-medium text-gray-700">
                        Search Existing Company
                      </label>

                      <div className="relative">
                        <Search
                          size={18}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                        />
                        <input
                          value={existingSearch}
                          onChange={(event) => {
                            setExistingSearch(event.target.value);
                            setSelectedCompany(null);
                            setFormError("");
                          }}
                          placeholder="Enter at least 2 characters of company name or ID..."
                          className="w-full rounded-lg border border-gray-200 py-3 pl-10 pr-4 text-sm outline-none focus:border-[#062F5B]"
                        />
                      </div>
                    </div>

                    {searchingExisting && (
                      <p className="text-sm text-gray-500">Searching companies...</p>
                    )}

                    {availableCompanies.length > 0 && (
                      <div className="overflow-hidden rounded-lg border border-gray-200">
                        {availableCompanies.map((company) => (
                          <button
                            key={company.id}
                            type="button"
                            onClick={() => selectExistingCompany(company)}
                            className="flex w-full items-center justify-between border-b border-gray-100 px-4 py-3 text-left last:border-b-0 hover:bg-blue-50"
                          >
                            <div>
                              <div className="font-medium text-gray-800">{company.companyName}</div>
                              <div className="mt-1 text-xs text-gray-500">
                                {company.companyCode} {company.country ? `• ${company.country}` : ""}
                              </div>
                            </div>
                            <span className="text-xs font-medium text-[#062F5B]">Select</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {existingSearch.trim().length >= 2 &&
                      !searchingExisting &&
                      availableCompanies.length === 0 &&
                      !selectedCompany && (
                        <p className="text-sm text-gray-500">
                          No eligible companies found.
                        </p>
                      )}

                    {selectedCompany && (
                      <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
                        <div className="text-xs font-medium uppercase text-blue-700">
                          Selected company
                        </div>
                        <div className="mt-1 font-semibold text-[#062F5B]">
                          {selectedCompany.companyName}
                        </div>
                        <div className="mt-1 text-sm text-gray-600">
                          {selectedCompany.companyCode}
                          {selectedCompany.country ? ` • ${selectedCompany.country}` : ""}
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedCompany(null)}
                          className="mt-3 text-xs font-medium text-blue-700 underline"
                        >
                          Change selection
                        </button>
                      </div>
                    )}
                  </section>
                ) : (
                  <section className="space-y-4">
                    {modalMode === "edit" && selectedCompany && (
                      <div className="rounded-lg bg-gray-50 px-4 py-3">
                        <div className="text-xs text-gray-500">Permanent Company ID</div>
                        <div className="mt-1 font-mono font-semibold text-[#062F5B]">
                          {selectedCompany.companyCode}
                        </div>
                      </div>
                    )}

                    <h3 className="text-sm font-semibold text-gray-800">Company Information</h3>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <FormField label="Company Name" required>
                        <input
                          required
                          value={companyForm.companyName}
                          onChange={(event) => updateCompanyField("companyName", event.target.value)}
                          className={fieldClass}
                          placeholder="Company legal or trading name"
                        />
                      </FormField>

                      <FormField label="Country">
                        <input
                          value={companyForm.country}
                          onChange={(event) => updateCompanyField("country", event.target.value)}
                          className={fieldClass}
                          placeholder="Country"
                        />
                      </FormField>

                      <FormField label="Address">
                        <input
                          value={companyForm.address}
                          onChange={(event) => updateCompanyField("address", event.target.value)}
                          className={fieldClass}
                          placeholder="Company address"
                        />
                      </FormField>

                      <FormField label="Tax Number">
                        <input
                          value={companyForm.taxNumber}
                          onChange={(event) => updateCompanyField("taxNumber", event.target.value)}
                          className={fieldClass}
                          placeholder="Tax registration number"
                        />
                      </FormField>

                      <FormField label="Website">
                        <input
                          value={companyForm.website}
                          onChange={(event) => updateCompanyField("website", event.target.value)}
                          className={fieldClass}
                          placeholder="https://example.com"
                        />
                      </FormField>
                    </div>

                    <FormField label="Notes">
                      <textarea
                        rows={3}
                        value={companyForm.notes}
                        onChange={(event) => updateCompanyField("notes", event.target.value)}
                        className={fieldClass}
                        placeholder="Additional company information..."
                      />
                    </FormField>
                  </section>
                )}

                {/* Contacts */}
                {modalMode !== "existing" || selectedCompany ? (
                  <section className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-gray-800">Contact Persons</h3>
                        <p className="mt-1 text-xs text-gray-500">
                          Add one or more contacts. A primary contact is optional.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={addContact}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#062F5B] px-3 py-2 text-xs font-medium text-[#062F5B] hover:bg-blue-50"
                      >
                        <Plus size={14} />
                        Add Contact
                      </button>
                    </div>

                    {contacts.length === 0 && (
                      <div className="rounded-lg border border-dashed border-gray-300 py-6 text-center text-sm text-gray-500">
                        No contact persons added.
                      </div>
                    )}

                    {contacts.map((contact, index) => (
                      <div key={contact.id || `new-${index}`} className="space-y-4 rounded-lg border border-gray-200 p-4">
                        <div className="flex items-center justify-between">
                          <div className="text-sm font-semibold text-gray-700">
                            Contact {index + 1}
                          </div>

                          <button
                            type="button"
                            onClick={() => removeContact(index)}
                            className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-700"
                          >
                            <Trash2 size={14} />
                            Remove
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                          <FormField label="Full Name" required>
                            <input
                              required
                              value={contact.fullName}
                              onChange={(event) => updateContact(index, "fullName", event.target.value)}
                              className={fieldClass}
                              placeholder="Contact full name"
                            />
                          </FormField>

                          <FormField label="Job Title">
                            <input
                              value={contact.jobTitle || ""}
                              onChange={(event) => updateContact(index, "jobTitle", event.target.value)}
                              className={fieldClass}
                              placeholder="Job title"
                            />
                          </FormField>

                          <FormField label="Department">
                            <input
                              value={contact.department || ""}
                              onChange={(event) => updateContact(index, "department", event.target.value)}
                              className={fieldClass}
                              placeholder="Department"
                            />
                          </FormField>

                          <FormField label="Email">
                            <input
                              type="email"
                              value={contact.email || ""}
                              onChange={(event) => updateContact(index, "email", event.target.value)}
                              className={fieldClass}
                              placeholder="email@example.com"
                            />
                          </FormField>

                          <FormField label="Phone">
                            <input
                              value={contact.phone || ""}
                              onChange={(event) => updateContact(index, "phone", event.target.value)}
                              className={fieldClass}
                              placeholder="Phone number"
                            />
                          </FormField>

                          <FormField label="Mobile">
                            <input
                              value={contact.mobile || ""}
                              onChange={(event) => updateContact(index, "mobile", event.target.value)}
                              className={fieldClass}
                              placeholder="Mobile number"
                            />
                          </FormField>

                          <FormField label="WhatsApp">
                            <input
                              value={contact.whatsapp || ""}
                              onChange={(event) => updateContact(index, "whatsapp", event.target.value)}
                              className={fieldClass}
                              placeholder="WhatsApp number"
                            />
                          </FormField>

                          <FormField label="Notes">
                            <input
                              value={contact.notes || ""}
                              onChange={(event) => updateContact(index, "notes", event.target.value)}
                              className={fieldClass}
                              placeholder="Contact notes"
                            />
                          </FormField>
                        </div>

                        <label className="flex items-center gap-2 text-sm text-gray-700">
                          <input
                            type="checkbox"
                            checked={Boolean(contact.isPrimary)}
                            onChange={(event) => updateContact(index, "isPrimary", event.target.checked)}
                            className="h-4 w-4 rounded border-gray-300 text-[#062F5B]"
                          />
                          Primary contact
                        </label>
                      </div>
                    ))}
                  </section>
                ) : null}

                {formError && (
                  <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col-reverse gap-3 border-t border-gray-100 bg-gray-50 px-6 py-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving || (modalMode === "existing" && !selectedCompany)}
                  className="rounded-lg bg-[#062F5B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0a427a] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving
                    ? "Saving..."
                    : modalMode === "edit"
                      ? "Save Changes"
                      : modalMode === "existing"
                        ? "Add to Directory"
                        : "Create Company"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

const fieldClass =
  "w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-[#062F5B] focus:ring-2 focus:ring-[#062F5B]/10";

function FormField({ label, required = false, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-gray-600">
        {label}
        {required && <span className="ml-1 text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}

function SummaryCard({ title, value, icon: Icon }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-[#062F5B]">
            {value.toLocaleString()}
          </p>
        </div>

        <div className="rounded-lg bg-blue-50 p-3 text-[#062F5B]">
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}
