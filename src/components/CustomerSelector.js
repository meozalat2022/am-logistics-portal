
"use client";

import { useEffect, useState } from "react";
import { Search, Check, ChevronDown, Building2 } from "lucide-react";

export default function CustomerSelector({
  value,
  onChange,
}) {
  const [search, setSearch] = useState("");
  const [customers, setCustomers] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!value) {
      setSelectedCustomer(null);
      return;
    }

    let cancelled = false;

    async function fetchSelectedCustomer() {
      try {
        const response = await fetch(
          `/api/customers?status=active&search=`
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load customer.");
        }

        const customer = (data.customers || []).find(
          (item) => item.id === value
        );

        if (!cancelled) {
          setSelectedCustomer(customer || null);
        }
      } catch {
        if (!cancelled) {
          setSelectedCustomer(null);
        }
      }
    }

    fetchSelectedCustomer();

    return () => {
      cancelled = true;
    };
  }, [value]);

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams({
          status: "active",
          search: search.trim(),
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
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [search, isOpen]);

  function handleSelect(customer) {
    setSelectedCustomer(customer);
    onChange(customer);
    setIsOpen(false);
    setSearch("");
  }

  return (
    <div className="relative">
      <label className="mb-2 block text-sm font-medium text-gray-700">
        Customer <span className="text-red-500">*</span>
      </label>

      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center justify-between rounded-lg border border-gray-300 bg-white px-3 py-3 text-left text-sm outline-none hover:border-[#062F5B] focus:border-[#062F5B]"
      >
        <span className="flex min-w-0 items-center gap-3">
          <Building2 size={18} className="shrink-0 text-gray-400" />

          {selectedCustomer ? (
            <span className="truncate font-medium text-gray-800">
              {selectedCustomer.companyName}
            </span>
          ) : (
            <span className="text-gray-400">
              Search and select a customer
            </span>
          )}
        </span>

        <ChevronDown
          size={18}
          className={`shrink-0 text-gray-400 transition-transform ${
            isOpen ? "rotate-180" : ""
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute z-30 mt-2 w-full overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg">
          <div className="border-b border-gray-100 p-3">
            <div className="relative">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                type="text"
                autoFocus
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search company or contact..."
                className="w-full rounded-lg border border-gray-200 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#062F5B]"
              />
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto">
            {loading ? (
              <p className="p-4 text-center text-sm text-gray-500">
                Searching customers...
              </p>
            ) : error ? (
              <p className="p-4 text-center text-sm text-red-600">
                {error}
              </p>
            ) : customers.length === 0 ? (
              <p className="p-4 text-center text-sm text-gray-500">
                No active customers found.
              </p>
            ) : (
              customers.map((customer) => (
                <button
                  key={customer.id}
                  type="button"
                  onClick={() => handleSelect(customer)}
                  className="flex w-full items-center justify-between border-b border-gray-50 px-4 py-3 text-left hover:bg-blue-50"
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-gray-800">
                      {customer.companyName}
                    </span>

                    <span className="mt-1 block text-xs text-gray-500">
                      {customer.country || "Country not specified"}
                      {customer.contacts?.length > 0 &&
                        ` · ${customer.contacts[0].fullName}`}
                    </span>
                  </span>

                  {value === customer.id && (
                    <Check size={17} className="shrink-0 text-green-600" />
                  )}
                </button>
              ))
            )}
          </div>

          <div className="border-t border-gray-100 bg-gray-50 p-3">
            <a
              href="/customers/new?returnTo=/operations/new"
              className="block text-center text-sm font-semibold text-[#062F5B] hover:underline"
            >
              + Add New Customer
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
