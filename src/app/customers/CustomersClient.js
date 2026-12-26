
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Search,
  Plus,
  Users,
  Building2,
  Mail,
  Phone,
  MapPin,
  Package,
  Loader2,
  RefreshCw,
  Home,
} from "lucide-react";

export default function CustomersClient() {
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function fetchCustomers() {
    try {
      setLoading(true);
      setError("");

      const params = new URLSearchParams();

      if (search.trim()) params.set("search", search.trim());
      if (status !== "all") params.set("status", status);

      const response = await fetch(`/api/customers?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load customers");
      }

      setCustomers(data.customers || []);
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchCustomers();
  }, [search, status]);

  const activeCount = customers.filter((customer) => customer.isActive).length;

  const totalOperations = customers.reduce(
    (total, customer) => total + (customer._count?.operations || 0),
    0
  );

  return (
    <div className="min-h-screen bg-[#f5f7fa]">
      <main className="mx-auto max-w-[1500px] p-5 md:p-8">
        {/* Page Header */}
       {/* Page Header */}
<div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
  <div>
    <p className="mb-1 text-sm font-medium text-slate-400">
      CRM / Customers
    </p>

    <h1 className="text-2xl font-bold text-[#062F5B] md:text-3xl">
      Customers
    </h1>

    <p className="mt-2 text-sm text-slate-500">
      Manage your customer accounts and contacts.
    </p>
  </div>

  <div className="flex flex-wrap items-center gap-3">
    <Link
      href="/"
      className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-[#062F5B] shadow-sm transition hover:bg-slate-50"
    >
      <Home size={17} />
      Home
    </Link>

    <Link
      href="/customers/new"
      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#062F5B] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0a427b]"
    >
      <Plus size={18} />
      Add Customer
    </Link>
  </div>
</div>

        {/* Summary Cards */}
        <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <SummaryCard
            title="Total Customers"
            value={customers.length}
            icon={<Building2 size={20} />}
          />
          <SummaryCard
            title="Active Customers"
            value={activeCount}
            icon={<Users size={20} />}
          />
          <SummaryCard
            title="Total Operations"
            value={totalOperations}
            icon={<Package size={20} />}
          />
        </div>

        {/* Customers Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-100 p-5 md:flex-row md:items-center">
            <div>
              <h2 className="font-bold text-slate-800">All Customers</h2>
              <p className="mt-1 text-xs text-slate-400">
                Customer directory and contact information
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative">
                <Search
                  size={17}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  placeholder="Search by ID, company or contact..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="w-full rounded-lg border border-slate-200 py-2.5 pl-10 pr-3 text-sm outline-none transition focus:border-[#062F5B] sm:w-72"
                />
              </div>

              <select
                value={status}
                onChange={(event) => setStatus(event.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-600 outline-none focus:border-[#062F5B]"
              >
                <option value="all">All Customers</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>

              <button
                type="button"
                onClick={fetchCustomers}
                disabled={loading}
                title="Refresh customers"
                className="flex items-center justify-center rounded-lg border border-slate-200 px-3 py-2.5 text-slate-500 transition hover:bg-slate-50 disabled:opacity-50"
              >
                <RefreshCw
                  size={17}
                  className={loading ? "animate-spin" : ""}
                />
              </button>
            </div>
          </div>

          {error && (
            <div className="m-5 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex min-h-64 items-center justify-center gap-3 text-sm text-slate-400">
              <Loader2 size={20} className="animate-spin" />
              Loading customers...
            </div>
          ) : customers.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-50 text-slate-400">
                <Building2 size={26} />
              </div>
              <h3 className="font-semibold text-slate-700">
                No customers found
              </h3>
              <p className="mt-2 max-w-sm text-sm text-slate-400">
                {search
                  ? "Try changing your search terms."
                  : "Start by adding your first customer."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left">
                <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="whitespace-nowrap px-5 py-4 font-semibold">
                      Customer ID
                    </th>
                    <th className="px-5 py-4 font-semibold">Company</th>
                    <th className="px-5 py-4 font-semibold">Primary Contact</th>
                    <th className="px-5 py-4 font-semibold">Contact Details</th>
                    <th className="px-5 py-4 font-semibold">Operations</th>
                    <th className="px-5 py-4 font-semibold">Status</th>
                    <th className="px-5 py-4 font-semibold">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {customers.map((customer) => {
                    const primaryContact =
                      customer.contacts?.find((contact) => contact.isPrimary) ||
                      customer.contacts?.[0];

                    return (
                      <tr
                        key={customer.id}
                        className="transition hover:bg-slate-50/70"
                      >
                        {/* Customer ID */}
                        <td className="whitespace-nowrap px-5 py-4">
                          <span className="inline-flex rounded-lg border border-blue-100 bg-blue-50 px-3 py-1.5 font-mono text-xs font-semibold text-[#062F5B]">
                            {customer.companyCode || "—"}
                          </span>
                        </td>

                        {/* Company */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#062F5B]">
                              <Building2 size={19} />
                            </div>
                            <div>
                              <p className="font-semibold text-slate-800">
                                {customer.companyName}
                              </p>
                              <p className="mt-1 flex items-center gap-1 text-xs text-slate-400">
                                <MapPin size={12} />
                                {customer.country || "Country not specified"}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Primary Contact */}
                        <td className="px-5 py-4">
                          {primaryContact ? (
                            <>
                              <p className="text-sm font-medium text-slate-700">
                                {primaryContact.fullName}
                              </p>
                              <p className="mt-1 text-xs text-slate-400">
                                {primaryContact.jobTitle || "Contact"}
                              </p>
                            </>
                          ) : (
                            <span className="text-xs text-slate-400">
                              No contact
                            </span>
                          )}
                        </td>

                        {/* Contact Details */}
                        <td className="px-5 py-4">
                          {primaryContact?.email && (
                            <p className="mb-1 flex items-center gap-2 text-xs text-slate-500">
                              <Mail size={13} />
                              {primaryContact.email}
                            </p>
                          )}
                          {primaryContact?.mobile && (
                            <p className="flex items-center gap-2 text-xs text-slate-500">
                              <Phone size={13} />
                              {primaryContact.mobile}
                            </p>
                          )}
                          {!primaryContact?.email &&
                            !primaryContact?.mobile && (
                              <span className="text-xs text-slate-400">
                                No contact details
                              </span>
                            )}
                        </td>

                        {/* Operations */}
                        <td className="px-5 py-4">
                          <span className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600">
                            {customer._count?.operations || 0}
                          </span>
                        </td>

                        {/* Status */}
                        <td className="px-5 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                              customer.isActive
                                ? "bg-green-50 text-green-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {customer.isActive ? "Active" : "Inactive"}
                          </span>
                        </td>

                        {/* Action */}
                        <td className="px-5 py-4">
                          <Link
                            href={`/customers/${customer.id}`}
                            className="text-xs font-semibold text-[#062F5B] hover:text-[#F97808]"
                          >
                            View Details
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <div className="border-t border-slate-100 px-5 py-4">
            <p className="text-xs text-slate-400">
              Showing {customers.length} customer
              {customers.length === 1 ? "" : "s"}
            </p>
          </div>
        </section>
      </main>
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
