
import { redirect, notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import PrintQuotationButton from "./PrintQuotationButton";

export const instant = false;

function formatDate(value) {
  if (!value) return "—";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

function formatAmount(value, currency) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const amount = Number(value);

  if (!Number.isFinite(amount)) return "—";

  return `${currency || ""} ${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`.trim();
}

function formatLabel(value) {
  if (!value) return "—";

  return String(value)
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default async function QuotationPdfPage({ params }) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  const allowedRoles = [
    "SUPER_ADMIN",
    "SALES_EXECUTIVE",
    "OPERATIONS_SPECIALIST",
    "FINANCE",
  ];

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/dashboard");
  }

  const { id } = await params;

  const snapshot = await prisma.quotationSnapshot.findUnique({
    where: {
      quotationId: id,
    },
    select: {
      snapshotData: true,
      snapshotVersion: true,
      generatedAt: true,
    },
  });

  if (!snapshot?.snapshotData) {
    notFound();
  }

  const data = snapshot.snapshotData;
  const customer = data.customerSnapshot || {};
  const contact = data.contact || {};
  const financials = data.financials || {};
  const items = Array.isArray(data.items) ? data.items : [];
  const currency = data.calculationCurrency || "USD";

  return (
    <main className="min-h-screen bg-gray-100 px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-[210mm]">
        <PrintQuotationButton />

        <article className="quotation-document relative mx-auto min-h-[297mm] overflow-hidden bg-white px-10 pb-12 pt-8 shadow-lg print:min-h-0 print:shadow-none">

          {/* Background watermark */}
          <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center">
            <img
              src="/am-logistics-logo.webp"
              alt=""
              aria-hidden="true"
              className="w-[78%] max-w-[570px] object-contain opacity-[0.055]"
            />
          </div>

          {/* All document content stays above the watermark */}
          <div className="relative z-10">

            {/* Company letterhead */}
            <header className="border-b-[3px] border-[#123B5D] pb-5">
              <div className="flex items-center gap-6">
                <img
                  src="/am-logistics-logo.webp"
                  alt="AM Logistics Logo"
                  className="h-24 w-32 object-contain"
                />

                <div>
                  <h1 className="text-2xl font-bold tracking-wide text-[#123B5D]">
                    AM LOGISTICS
                  </h1>

                  <p className="mt-1 text-sm font-bold uppercase tracking-wide text-[#F97808]">
                    Global Freight Solutions You Can Rely On
                  </p>
                </div>

                <div className="ml-auto text-right">
                  <h2 className="text-xl font-bold uppercase text-[#123B5D]">
                    Quotation
                  </h2>

                  <p className="mt-2 text-sm font-semibold text-gray-700">
                    {data.reference}
                  </p>

                  {data.revisionNumber > 1 && (
                    <p className="mt-1 text-xs text-gray-500">
                      Revision {data.revisionNumber}
                    </p>
                  )}
                </div>
              </div>
            </header>

            {/* Customer and quotation information */}
            <section className="mt-8 grid grid-cols-2 gap-8">
              <div>
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-500">
                  Prepared For
                </h3>

                <p className="text-base font-bold text-gray-900">
                  {customer.name || "—"}
                </p>

                {customer.address && (
                  <p className="mt-1 whitespace-pre-line text-sm text-gray-600">
                    {customer.address}
                  </p>
                )}

                {(customer.contactName || contact.fullName) && (
                  <p className="mt-3 text-sm text-gray-700">
                    <span className="font-semibold">Attention:</span>{" "}
                    {customer.contactName || contact.fullName}
                  </p>
                )}

                {(customer.contactEmail || contact.email) && (
                  <p className="mt-1 break-all text-sm text-gray-700">
                    {customer.contactEmail || contact.email}
                  </p>
                )}

                {contact.phone && (
                  <p className="mt-1 text-sm text-gray-700">
                    {contact.phone}
                  </p>
                )}

                {contact.mobile && (
                  <p className="mt-1 text-sm text-gray-700">
                    {contact.mobile}
                  </p>
                )}
              </div>

              <div className="rounded-lg bg-gray-50/90 p-5">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-gray-500">
                  Quotation Details
                </h3>

                <div className="space-y-3 text-sm">
                  <div className="flex justify-between gap-4">
                    <span className="text-gray-500">Issue Date</span>
                    <span className="font-semibold text-gray-900">
                      {formatDate(data.issuedAt)}
                    </span>
                  </div>

                  <div className="flex justify-between gap-4">
                    <span className="text-gray-500">Valid Until</span>
                    <span className="font-semibold text-gray-900">
                      {formatDate(data.validUntil)}
                    </span>
                  </div>

                  <div className="flex justify-between gap-4">
                    <span className="text-gray-500">Validity</span>
                    <span className="font-semibold text-gray-900">
                      {data.validityDays ?? "—"} days
                    </span>
                  </div>

                  <div className="flex justify-between gap-4">
                    <span className="text-gray-500">Currency</span>
                    <span className="font-semibold text-gray-900">
                      {currency}
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* Quotation items */}
            <section className="mt-10">
              <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-[#123B5D]">
                Quotation Details
              </h3>

              <div className="overflow-hidden rounded-lg border border-gray-200">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="bg-[#123B5D] text-white">
                      <th className="px-3 py-3 font-semibold">Service</th>
                      <th className="px-3 py-3 font-semibold">Description</th>
                      <th className="px-3 py-3 font-semibold">Route</th>
                      <th className="px-3 py-3 text-right font-semibold">
                        Quantity
                      </th>
                      <th className="px-3 py-3 text-right font-semibold">
                        Unit Price
                      </th>
                      <th className="px-3 py-3 text-right font-semibold">
                        Total
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {items.map((item, index) => {
                      const itemCurrency = item.currency || currency;

                      return (
                        <tr
                          key={`${item.sortOrder ?? index}-${index}`}
                          className="border-b border-gray-200 align-top last:border-b-0"
                        >
                          <td className="px-3 py-4 font-medium text-gray-900">
                            {formatLabel(item.serviceType)}

                            {item.transportMode &&
                              item.transportMode !== "NOT_APPLICABLE" && (
                                <span className="mt-1 block text-xs font-normal text-gray-500">
                                  {formatLabel(item.transportMode)}
                                </span>
                              )}
                          </td>

                          <td className="px-3 py-4 text-gray-700">
                            {item.description || "—"}

                            {(item.packageType || item.packageCount) && (
                              <p className="mt-2 text-xs text-gray-500">
                                Cargo:{" "}
                                {[item.packageCount, item.packageType]
                                  .filter(Boolean)
                                  .join(" ")}
                              </p>
                            )}

                            {item.grossWeightKg && (
                              <p className="mt-1 text-xs text-gray-500">
                                Gross Weight: {item.grossWeightKg} kg
                              </p>
                            )}

                            {item.volumeCbm && (
                              <p className="mt-1 text-xs text-gray-500">
                                Volume: {item.volumeCbm} CBM
                              </p>
                            )}
                          </td>

                          <td className="px-3 py-4 text-gray-700">
                            {item.origin || "—"}
                            {item.destination && (
                              <>
                                <span className="mx-1 text-gray-400">→</span>
                                {item.destination}
                              </>
                            )}
                          </td>

                          <td className="px-3 py-4 text-right text-gray-700">
                            {item.quantity ?? "—"}
                          </td>

                          <td className="whitespace-nowrap px-3 py-4 text-right text-gray-700">
                            {formatAmount(
                              item.unitSellingPrice,
                              itemCurrency
                            )}
                          </td>

                          <td className="whitespace-nowrap px-3 py-4 text-right font-semibold text-gray-900">
                            {formatAmount(
                              item.totalSellingPrice,
                              itemCurrency
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Totals */}
            <section className="mt-8 flex justify-end">
              <div className="w-full max-w-sm space-y-3 rounded-lg bg-white/85">
                <div className="flex justify-between gap-4 text-sm">
                  <span className="text-gray-600">Subtotal</span>
                  <span className="font-medium text-gray-900">
                    {formatAmount(financials.subtotal, currency)}
                  </span>
                </div>

                {Number(financials.discountAmount || 0) !== 0 && (
                  <div className="flex justify-between gap-4 text-sm">
                    <span className="text-gray-600">Discount</span>
                    <span className="font-medium text-gray-900">
                      -{formatAmount(financials.discountAmount, currency)}
                    </span>
                  </div>
                )}

                {Number(financials.taxAmount || 0) !== 0 && (
                  <div className="flex justify-between gap-4 text-sm">
                    <span className="text-gray-600">Tax</span>
                    <span className="font-medium text-gray-900">
                      {formatAmount(financials.taxAmount, currency)}
                    </span>
                  </div>
                )}

                <div className="flex justify-between gap-4 border-t-2 border-[#123B5D] pt-4">
                  <span className="text-base font-bold text-[#123B5D]">
                    Total Quotation Amount
                  </span>
                  <span className="text-lg font-bold text-[#123B5D]">
                    {formatAmount(financials.totalAmount, currency)}
                  </span>
                </div>
              </div>
            </section>

            {/* Commercial terms */}
            {(data.paymentTerms || data.customerTerms) && (
              <section className="mt-10 space-y-5">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#123B5D]">
                  Commercial Terms
                </h3>

                {data.paymentTerms && (
                  <div>
                    <h4 className="mb-1 text-sm font-semibold text-gray-800">
                      Payment Terms
                    </h4>
                    <p className="whitespace-pre-line text-sm leading-6 text-gray-600">
                      {data.paymentTerms}
                    </p>
                  </div>
                )}

                {data.customerTerms && (
                  <div>
                    <h4 className="mb-1 text-sm font-semibold text-gray-800">
                      Additional Terms & Conditions
                    </h4>
                    <p className="whitespace-pre-line text-sm leading-6 text-gray-600">
                      {data.customerTerms}
                    </p>
                  </div>
                )}
              </section>
            )}


{/* Closing message */}
<div className="mt-10 mb-8 text-center">
  <p className="text-sm font-semibold text-[#123B5D]">
    Thank you for considering AM Logistics.
  </p>
  <p className="mt-1 text-xs text-gray-500">
    We look forward to serving your freight and logistics needs.
  </p>
</div>

            {/* Letterhead footer */}
            <footer className="mt-14 border-t-[3px] border-[#F97808] pt-3 text-center">
              <p className="text-xs font-bold text-[#123B5D]">
                48 Dr. Farouk St., Becho American City, Zahraa El Maadi, Cairo, Egypt
              </p>

              <p className="mt-1 text-[10px] text-gray-600">
                Tel: +20 114 904 5481 - +20 103 376 8484
                {" | "}
                Email: info@amlogistics-eg.com
              </p>

              <p className="mt-1 text-[10px] text-gray-500">
                Commercial Registration: 97361
                {" | "}
                Tax Card: 595-488-769
              </p>

             

              <p className="mt-3 text-[9px] text-gray-400">
                {data.reference} | Snapshot Version {snapshot.snapshotVersion}
              </p>
            </footer>
          </div>
        </article>
      </div>
    </main>
  );
}
