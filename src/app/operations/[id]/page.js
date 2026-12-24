
import { redirect, notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import OperationManagement from "@/components/OperationManagement";
import AgentInteractionPanel from "@/components/AgentInteractionPanel";

export const instant = false;

export default async function OperationDetailsPage({ params }) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  const allowedRoles = ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"];

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/dashboard");
  }

  const { id } = await params;

  const rawOperation = await prisma.operation.findUnique({
    where: { id },
    include: {
      company: true,

      createdBy: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },

      statusHistory: {
  include: {
    changedBy: {
      select: {
        id: true,
        name: true,
      },
    },
  },
  orderBy: {
    changedAt: "desc",
  },
},

      services: {
        where: {
          isArchived: false,
        },
        include: {
          assignedTo: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },

          agentCompany: {
            select: {
              id: true,
              companyCode: true,
              companyName: true,
              companyTypes: true,
            },
          },

          carrierCompany: {
            select: {
              id: true,
              companyCode: true,
              companyName: true,
              companyTypes: true,
            },
          },

          statusHistory: {
            include: {
              changedBy: {
                select: {
                  id: true,
                  name: true,
                },
              },
            },
            orderBy: {
              changedAt: "desc",
            },
          },

          cargoPackages: {
            orderBy: {
              createdAt: "asc",
            },
          },
        },

        orderBy: {
          createdAt: "asc",
        },
      },
    },
  });

  const operation = rawOperation
    ? {
      ...rawOperation,
      customer: rawOperation.company,
      customerId: rawOperation.companyId,
    }
    : null;

  if (!operation) {
    notFound();
  }

  const financialSummary = Object.values(
    operation.services.reduce((summary, service) => {
      const currency = service.currency || "USD";

      if (!summary[currency]) {
        summary[currency] = {
          currency,
          revenue: 0,
          cost: 0,
          grossProfit: 0,
          revenueCount: 0,
          costCount: 0,
          completeProfitCount: 0,
          incompleteProfitCount: 0,
        };
      }

      const item = summary[currency];

      if (service.revenue !== null) {
        item.revenue += Number(service.revenue);
        item.revenueCount++;
      }

      if (service.cost !== null) {
        item.cost += Number(service.cost);
        item.costCount++;
      }

      if (service.revenue !== null && service.cost !== null) {
        item.grossProfit +=
          Number(service.revenue) - Number(service.cost);

        item.completeProfitCount++;
      } else {
        item.incompleteProfitCount++;
      }

      return summary;
    }, {})
  );

  return (
    
    <main className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <div>
      <a
        href="/operations"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#062F5B] hover:text-[#F97808] hover:underline"
      >
        <span aria-hidden="true">←</span>
        Back to Operations
      </a>
    </div>
      <OperationManagement
        operation={{
          ...operation,

          services: operation.services.map((service) => ({
            ...service,

            grossWeightKg:
              service.grossWeightKg === null
                ? null
                : Number(service.grossWeightKg),

            volumeCbm:
              service.volumeCbm === null
                ? null
                : Number(service.volumeCbm),

            volumetricFactor:
              service.volumetricFactor === null
                ? null
                : Number(service.volumetricFactor),

            volumetricWeightKg:
              service.volumetricWeightKg === null
                ? null
                : Number(service.volumetricWeightKg),

            chargeableWeightKg:
              service.chargeableWeightKg === null
                ? null
                : Number(service.chargeableWeightKg),

            revenue:
              service.revenue === null
                ? null
                : Number(service.revenue),

            cost:
              service.cost === null
                ? null
                : Number(service.cost),
                revenueExchangeRate:
  service.revenueExchangeRate === null
    ? null
    : service.revenueExchangeRate.toString(),

revenueInUSD:
  service.revenueInUSD === null
    ? null
    : service.revenueInUSD.toString(),

costExchangeRate:
  service.costExchangeRate === null
    ? null
    : service.costExchangeRate.toString(),

costInUSD:
  service.costInUSD === null
    ? null
    : service.costInUSD.toString(),

            cargoPackages: (service.cargoPackages || []).map((item) => ({
              ...item,
              lengthCm: Number(item.lengthCm),
              widthCm: Number(item.widthCm),
              heightCm: Number(item.heightCm),
              grossWeightKg: Number(item.grossWeightKg),
            })),
          })),


        }}
      />

      <AgentInteractionPanel operationId={operation.id} />

      <div>
      

        <h1 className="mt-4 text-2xl font-bold text-[#062F5B]">
          {operation.reference}
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          {operation.title || "Operation Details"}
        </p>
      </div>

      {/* Operation Overview */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-[#062F5B]">
          Operation Overview
        </h2>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <p className="text-xs font-medium uppercase text-gray-500">
              Customer
            </p>
            <p className="mt-1 font-medium text-gray-900">
              {operation.customer.companyName}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase text-gray-500">
              Status
            </p>
            <p className="mt-1 font-medium text-gray-900">
              {operation.status.replaceAll("_", " ")}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase text-gray-500">
              Created By
            </p>
            <p className="mt-1 font-medium text-gray-900">
              {operation.createdBy?.name || "—"}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase text-gray-500">
              Created On
            </p>
            <p className="mt-1 font-medium text-gray-900">
              {new Date(operation.createdAt).toLocaleDateString("en-GB")}
            </p>
          </div>

          <div className="sm:col-span-2">
            <p className="text-xs font-medium uppercase text-gray-500">
              Description
            </p>
            <p className="mt-1 text-gray-900">
              {operation.description || "—"}
            </p>
          </div>
        </div>
      </div>



      {/* Operation Status History */}
<div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
  <h2 className="text-lg font-semibold text-[#062F5B]">
    Operation Status History
  </h2>

  <p className="mt-1 text-sm text-gray-500">
    A chronological record of operation status changes
  </p>

  {operation.statusHistory.length === 0 ? (
    <p className="mt-5 text-sm text-gray-500">
      No operation status changes have been recorded yet.
    </p>
  ) : (
    <div className="mt-5 space-y-4 border-l-2 border-gray-200 pl-5">
      {operation.statusHistory.map((history) => (
        <div key={history.id} className="relative">
          <div className="absolute -left-[26px] top-1.5 h-3 w-3 rounded-full bg-[#F97808]" />

          <p className="font-semibold text-gray-900">
            {history.status.replaceAll("_", " ")}
          </p>

          <p className="mt-1 text-xs text-gray-500">
            {new Date(history.changedAt).toLocaleString("en-GB")}
            {" · "}
            {history.changedBy?.name || "Unknown employee"}
          </p>

          {history.note && (
            <p className="mt-2 text-sm text-gray-700">
              {history.note}
            </p>
          )}
        </div>
      ))}
    </div>
  )}
</div>

      {/* Financial Summary */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#062F5B]">
              Financial Summary
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Consolidated financial performance by currency
            </p>
          </div>

          <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            {financialSummary.length}{" "}
            {financialSummary.length === 1 ? "Currency" : "Currencies"}
          </span>
        </div>

        {financialSummary.length === 0 ? (
          <p className="mt-5 text-sm text-gray-500">
            No financial information has been recorded yet.
          </p>
        ) : (
          <div className="mt-5 space-y-4">
            {financialSummary.map((item) => (
              <div
                key={item.currency}
                className="rounded-lg border border-gray-100 bg-gray-50 p-5"
              >
                <h3 className="font-semibold text-[#062F5B]">
                  {item.currency}
                </h3>

                <div className="mt-4 grid gap-5 sm:grid-cols-3">
                  <div>
                    <p className="text-xs uppercase text-gray-500">
                      Total Revenue
                    </p>
                    <p className="mt-1 text-lg font-bold text-gray-900">
                      {item.currency}{" "}
                      {item.revenue.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </p>

                    {item.revenueCount <
                      operation.services.filter(
                        (service) => service.currency === item.currency
                      ).length && (
                        <p className="mt-1 text-xs text-amber-700">
                          Some service revenues are not recorded.
                        </p>
                      )}
                  </div>

                  <div>
                    <p className="text-xs uppercase text-gray-500">
                      Total Cost
                    </p>
                    <p className="mt-1 text-lg font-bold text-gray-900">
                      {item.currency}{" "}
                      {item.cost.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </p>

                    {item.costCount <
                      operation.services.filter(
                        (service) => service.currency === item.currency
                      ).length && (
                        <p className="mt-1 text-xs text-amber-700">
                          Some service costs are not recorded.
                        </p>
                      )}
                  </div>

                  <div>
                    <p className="text-xs uppercase text-gray-500">
                      Gross Profit
                    </p>
                    <p className="mt-1 text-lg font-bold text-green-700">
                      {item.currency}{" "}
                      {item.grossProfit.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </p>

                    {item.incompleteProfitCount > 0 && (
                      <p className="mt-1 text-xs text-amber-700">
                        Excludes {item.incompleteProfitCount} incomplete{" "}
                        {item.incompleteProfitCount === 1
                          ? "service"
                          : "services"}
                        .
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Service Details */}
      <div className="space-y-5">
        {operation.services.map((service, index) => (
          <div
            key={service.id}
            className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
              <div>
                <p className="text-xs font-medium uppercase text-gray-500">
                  Service {index + 1}
                </p>
                <h3 className="mt-1 text-lg font-bold text-[#062F5B]">
                  {service.serviceType.replaceAll("_", " ")}
                </h3>
              </div>

              <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                {service.status.replaceAll("_", " ")}
              </span>
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <p className="text-xs uppercase text-gray-500">
                  Transport Mode
                </p>
                <p className="mt-1 font-medium text-gray-900">
                  {service.transportMode.replaceAll("_", " ")}
                </p>
              </div>

              <div>
                <p className="text-xs uppercase text-gray-500">
                  Assigned Employee
                </p>
                <p className="mt-1 font-medium text-gray-900">
                  {service.assignedTo?.name || "Unassigned"}
                </p>
              </div>

              <div>
                <p className="text-xs uppercase text-gray-500">
                  Registered Carrier
                </p>
                <p className="mt-1 font-medium text-gray-900">
                  {service.carrierCompany
                    ? `${service.carrierCompany.companyCode} — ${service.carrierCompany.companyName}`
                    : "—"}
                </p>
              </div>

              <div>
                <p className="text-xs uppercase text-gray-500">
                  Carrier (Other)
                </p>
                <p className="mt-1 font-medium text-gray-900">
                  {service.carrier || "—"}
                </p>
              </div>

              <div>
                <p className="text-xs uppercase text-gray-500">Origin</p>
                <p className="mt-1 font-medium text-gray-900">
                  {service.origin || "—"}
                </p>
              </div>

              <div>
                <p className="text-xs uppercase text-gray-500">Destination</p>
                <p className="mt-1 font-medium text-gray-900">
                  {service.destination || "—"}
                </p>
              </div>

              <div>
                <p className="text-xs uppercase text-gray-500">
                  Registered Agent
                </p>
                <p className="mt-1 font-medium text-gray-900">
                  {service.agentCompany
                    ? `${service.agentCompany.companyCode} — ${service.agentCompany.companyName}`
                    : "—"}
                </p>
              </div>

              <div>
                <p className="text-xs uppercase text-gray-500">Agent (Other)</p>
                <p className="mt-1 font-medium text-gray-900">
                  {service.agent || "—"}
                </p>
              </div>

              <div>
                <p className="text-xs uppercase text-gray-500">
                  Booking Number
                </p>
                <p className="mt-1 font-medium text-gray-900">
                  {service.bookingNumber || "—"}
                </p>
              </div>

              {service.containerNumber && (
                <div>
                  <p className="text-xs uppercase text-gray-500">
                    Container Number
                  </p>
                  <p className="mt-1 font-medium text-gray-900">
                    {service.containerNumber}
                  </p>
                </div>
              )}

              <div>
                <p className="text-xs uppercase text-gray-500">ETD</p>
                <p className="mt-1 font-medium text-gray-900">
                  {service.etd
                    ? new Date(service.etd).toLocaleDateString("en-GB")
                    : "—"}
                </p>
              </div>

              <div>
                <p className="text-xs uppercase text-gray-500">ETA</p>
                <p className="mt-1 font-medium text-gray-900">
                  {service.eta
                    ? new Date(service.eta).toLocaleDateString("en-GB")
                    : "—"}
                </p>
              </div>
            </div>

            {/* Cargo Packing Breakdown */}
            {["FCL", "LCL", "AIR_FREIGHT"].includes(service.serviceType) && (
              <div className="mt-6 rounded-lg border border-blue-100 bg-blue-50/40 p-4">
                <h4 className="text-sm font-semibold text-[#062F5B]">
                  Cargo Packing Breakdown
                </h4>

                {service.cargoPackages?.length > 0 ? (
                  <>
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full min-w-[650px] text-left text-sm">
                        <thead>
                          <tr className="border-b border-blue-100 text-xs uppercase text-gray-500">
                            <th className="px-3 py-3">Package Type</th>
                            <th className="px-3 py-3">Quantity</th>
                            <th className="px-3 py-3">Dimensions (CM)</th>
                            <th className="px-3 py-3">
                              Gross Weight / Package
                            </th>
                            <th className="px-3 py-3">
                              Total Gross Weight
                            </th>
                            <th className="px-3 py-3">Total Volume</th>
                          </tr>
                        </thead>

                        <tbody>
                          {service.cargoPackages.map((item) => {
                            const quantity = Number(item.quantity);
                            const weight = Number(item.grossWeightKg);

                            const lineWeight = quantity * weight;

                            const lineVolume =
                              (Number(item.lengthCm) *
                                Number(item.widthCm) *
                                Number(item.heightCm) *
                                quantity) /
                              1000000;

                            return (
                              <tr
                                key={item.id}
                                className="border-b border-gray-100 last:border-0"
                              >
                                <td className="px-3 py-3 font-medium text-gray-900">
                                  {item.packageType.replaceAll("_", " ")}
                                </td>

                                <td className="px-3 py-3">
                                  {quantity.toLocaleString()}
                                </td>

                                <td className="px-3 py-3 whitespace-nowrap">
                                  {Number(item.lengthCm)} ×{" "}
                                  {Number(item.widthCm)} ×{" "}
                                  {Number(item.heightCm)}
                                </td>

                                <td className="px-3 py-3 whitespace-nowrap">
                                  {weight.toFixed(3)} KG
                                </td>

                                <td className="px-3 py-3 whitespace-nowrap">
                                  {lineWeight.toFixed(3)} KG
                                </td>

                                <td className="px-3 py-3 whitespace-nowrap">
                                  {lineVolume.toFixed(4)} CBM
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Cargo Totals */}
                    <div className="mt-4 grid gap-4 rounded-lg border border-blue-100 bg-white p-4 sm:grid-cols-3">
                      <div>
                        <p className="text-xs uppercase text-gray-500">
                          Total Packages
                        </p>
                        <p className="mt-1 font-bold text-gray-900">
                          {service.cargoPackages
                            .reduce((sum, item) => sum + item.quantity, 0)
                            .toLocaleString()}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs uppercase text-gray-500">
                          Total Gross Weight
                        </p>
                        <p className="mt-1 font-bold text-gray-900">
                          {service.grossWeightKg != null
                            ? `${Number(service.grossWeightKg).toFixed(3)} KG`
                            : "—"}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs uppercase text-gray-500">
                          Total Volume
                        </p>
                        <p className="mt-1 font-bold text-gray-900">
                          {service.volumeCbm != null
                            ? `${Number(service.volumeCbm).toFixed(4)} CBM`
                            : "—"}
                        </p>
                      </div>
                    </div>

                    {/* Air Freight Measurements */}
                    {service.serviceType === "AIR_FREIGHT" && (
                      <div className="mt-3 grid gap-4 rounded-lg border border-blue-100 bg-white p-4 sm:grid-cols-3">
                        <div>
                          <p className="text-xs uppercase text-gray-500">
                            Volumetric Factor
                          </p>
                          <p className="mt-1 font-semibold text-gray-900">
                            {service.volumetricFactor != null
                              ? `${Number(service.volumetricFactor)} KG/CBM`
                              : "—"}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs uppercase text-gray-500">
                            Volumetric Weight
                          </p>
                          <p className="mt-1 font-semibold text-gray-900">
                            {service.volumetricWeightKg != null
                              ? `${Number(service.volumetricWeightKg).toFixed(3)} KG`
                              : "—"}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs uppercase text-gray-500">
                            Chargeable Weight
                          </p>
                          <p className="mt-1 font-bold text-[#062F5B]">
                            {service.chargeableWeightKg != null
                              ? `${Number(service.chargeableWeightKg).toFixed(3)} KG`
                              : "—"}
                          </p>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="mt-3 text-sm text-gray-500">
                    No cargo packing details have been recorded for this
                    service.
                  </p>
                )}
              </div>
            )}

            {/* Financial Details */}
            <div className="mt-6 rounded-lg bg-gray-50 p-4">
              <h4 className="text-sm font-semibold text-[#062F5B]">
                Financial Details
              </h4>

              <div className="mt-4 grid gap-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs uppercase text-gray-500">Revenue</p>
                  <p className="mt-1 font-semibold text-gray-900">
                    {service.revenue != null
                      ? `${service.currency} ${Number(service.revenue).toLocaleString(
                        "en-US",
                        { minimumFractionDigits: 2 }
                      )}`
                      : "—"}
                  </p>
                </div>

                <div>
                  <p className="text-xs uppercase text-gray-500">Cost</p>
                  <p className="mt-1 font-semibold text-gray-900">
                    {service.cost != null
                      ? `${service.currency} ${Number(service.cost).toLocaleString(
                        "en-US",
                        { minimumFractionDigits: 2 }
                      )}`
                      : "—"}
                  </p>
                </div>

                <div>
                  <p className="text-xs uppercase text-gray-500">
                    Gross Profit
                  </p>
                  <p className="mt-1 font-semibold text-gray-900">
                    {service.revenue != null && service.cost != null
                      ? `${service.currency} ${(
                        Number(service.revenue) - Number(service.cost)
                      ).toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                      })}`
                      : "—"}
                  </p>
                </div>
              </div>
            </div>

            {/* Exchange Rate Details */}
<div className="mt-4 rounded-lg border border-blue-100 bg-blue-50/40 p-4">
  <h4 className="text-sm font-semibold text-[#062F5B]">
    Exchange Rate Details
  </h4>

  <div className="mt-4 grid gap-5 md:grid-cols-2">
    {/* Revenue Exchange Rate */}
    <div className="rounded-lg border border-gray-100 bg-white p-4">
      <h5 className="text-sm font-semibold text-gray-800">
        Revenue Conversion
      </h5>

      <div className="mt-3 space-y-2 text-sm">
        <p>
          <span className="text-gray-500">Recording Date: </span>
          {service.revenueRecordedAt
            ? new Date(service.revenueRecordedAt).toLocaleDateString("en-GB")
            : "Not recorded"}
        </p>

        <p>
          <span className="text-gray-500">Applied Rate: </span>
          {service.revenueExchangeRate != null
            ? `1 ${service.currency} = ${Number(service.revenueExchangeRate).toFixed(8)} USD`
            : "Not applied"}
        </p>

        <p>
          <span className="text-gray-500">USD Equivalent: </span>
          <strong>
            {service.revenueInUSD != null
              ? `USD ${Number(service.revenueInUSD).toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}`
              : "Not calculated"}
          </strong>
        </p>

        <p>
          <span className="text-gray-500">Applied On: </span>
          {service.revenueExchangeRateAppliedAt
            ? new Date(service.revenueExchangeRateAppliedAt).toLocaleString("en-GB")
            : "—"}
        </p>
      </div>
    </div>

    {/* Cost Exchange Rate */}
    <div className="rounded-lg border border-gray-100 bg-white p-4">
      <h5 className="text-sm font-semibold text-gray-800">
        Cost Conversion
      </h5>

      <div className="mt-3 space-y-2 text-sm">
        <p>
          <span className="text-gray-500">Recording Date: </span>
          {service.costRecordedAt
            ? new Date(service.costRecordedAt).toLocaleDateString("en-GB")
            : "Not recorded"}
        </p>

        <p>
          <span className="text-gray-500">Applied Rate: </span>
          {service.costExchangeRate != null
            ? `1 ${service.currency} = ${Number(service.costExchangeRate).toFixed(8)} USD`
            : "Not applied"}
        </p>

        <p>
          <span className="text-gray-500">USD Equivalent: </span>
          <strong>
            {service.costInUSD != null
              ? `USD ${Number(service.costInUSD).toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}`
              : "Not calculated"}
          </strong>
        </p>

        <p>
          <span className="text-gray-500">Applied On: </span>
          {service.costExchangeRateAppliedAt
            ? new Date(service.costExchangeRateAppliedAt).toLocaleString("en-GB")
            : "—"}
        </p>
      </div>
    </div>
  </div>
</div>

            {service.notes && (
              <div className="mt-5">
                <p className="text-xs uppercase text-gray-500">
                  Service Notes
                </p>
                <p className="mt-1 text-sm text-gray-700">
                  {service.notes}
                </p>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Service Status History */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-semibold text-[#062F5B]">
          Service Status History
        </h2>

        <p className="mt-1 text-sm text-gray-500">
          Operational status updates and activity records
        </p>

        <div className="mt-5 space-y-6">
          {operation.services.map((service, index) => (
            <div key={service.id}>
              <h3 className="mb-3 font-semibold text-[#062F5B]">
                Service {index + 1}:{" "}
                {service.serviceType.replaceAll("_", " ")}
              </h3>

              {service.statusHistory.length === 0 ? (
                <p className="text-sm text-gray-500">
                  No status history recorded.
                </p>
              ) : (
                <div className="space-y-4 border-l-2 border-gray-200 pl-5">
                  {service.statusHistory.map((history) => (
                    <div key={history.id} className="relative">
                      <div className="absolute -left-[26px] top-1.5 h-3 w-3 rounded-full bg-[#F97808]" />

                      <p className="font-semibold text-gray-900">
                        {history.status.replaceAll("_", " ")}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {new Date(history.changedAt).toLocaleString("en-GB")}
                        {" · "}
                        {history.changedBy?.name || "Unknown employee"}
                      </p>

                      {history.note && (
                        <p className="mt-2 text-sm text-gray-700">
                          {history.note}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </main>
    
  );
}
