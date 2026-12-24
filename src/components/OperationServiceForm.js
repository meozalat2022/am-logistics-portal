
"use client";

import { useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Trash2,
  Truck,
} from "lucide-react";

const serviceTypes = [
  { value: "FCL", label: "FCL", mode: "SEA" },
  { value: "LCL", label: "LCL", mode: "SEA" },
  { value: "AIR_FREIGHT", label: "Air Freight", mode: "AIR" },
  {
    value: "LAND_TRANSPORTATION",
    label: "Land Transportation",
    mode: "LAND",
  },
  {
    value: "CUSTOMS_CLEARANCE",
    label: "Customs Clearance",
    mode: "NOT_APPLICABLE",
  },
  { value: "IOR", label: "Importer of Record (IOR)", mode: "NOT_APPLICABLE" },
];

const currencies = ["USD", "EUR", "EGP", "GBP", "AED", "SAR", "CNY"];

const statuses = [
  { value: "PENDING", label: "Pending" },
  { value: "BOOKED", label: "Booked" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "ARRIVED", label: "Arrived" },
  { value: "CUSTOMS_CLEARANCE", label: "Customs Clearance" },
  { value: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  { value: "COMPLETED", label: "Completed" },
  { value: "ON_HOLD", label: "On Hold" },
  { value: "CANCELLED", label: "Cancelled" },
];

const inputClass =
  "w-full rounded-lg border border-gray-300 px-3 py-2.5 text-sm outline-none focus:border-[#062F5B]";

const labelClass = "mb-1.5 block text-sm font-medium text-gray-700";

function calculateAirFreightWeights(grossWeight, volume, factor) {
  const gross = Number(grossWeight) || 0;
  const cbm = Number(volume) || 0;
  const volumetricFactor = Number(factor) || 0;

  const volumetricWeight =
    cbm > 0 && volumetricFactor > 0
      ? cbm * volumetricFactor
      : 0;

  return {
    volumetricWeightKg:
      volumetricWeight > 0 ? volumetricWeight.toFixed(3) : "",
    chargeableWeightKg:
      gross > 0 || volumetricWeight > 0
        ? Math.max(gross, volumetricWeight).toFixed(3)
        : "",
  };
}


function calculateCargoTotals(packages, factor) {
  const totalPackages = packages.reduce(
    (sum, item) => sum + (Number(item.quantity) || 0),
    0
  );

  const grossWeight = packages.reduce(
    (sum, item) =>
      sum +
      (Number(item.quantity) || 0) *
      (Number(item.grossWeightKg) || 0),
    0
  );

  const volume = packages.reduce(
    (sum, item) =>
      sum +
      ((Number(item.lengthCm) || 0) *
        (Number(item.widthCm) || 0) *
        (Number(item.heightCm) || 0) *
        (Number(item.quantity) || 0)) /
      1000000,
    0
  );

  const grossWeightKg =
    grossWeight > 0 ? grossWeight.toFixed(3) : "";

  const volumeCbm = volume > 0 ? volume.toFixed(4) : "";

  const airWeights = calculateAirFreightWeights(
    grossWeightKg,
    volumeCbm,
    factor
  );

  return {
    totalPackages,
    grossWeightKg,
    volumeCbm,
    ...airWeights,
  };
}

function createEmptyPackage() {
  return {
    packageType: "CARTON",
    quantity: "1",
    lengthCm: "",
    widthCm: "",
    heightCm: "",
    grossWeightKg: "",
  };
}

export default function OperationServiceForm({
  service,
  index,
  onChange,
  onRemove,
  users = [],
  agents = [],
  carriers = [],
}) {
  const [expanded, setExpanded] = useState(true);

  const [carrierSelection, setCarrierSelection] = useState(
    service.carrierCompanyId || (service.carrier ? "OTHER" : "")
  );

  const [agentSelection, setAgentSelection] = useState(
    service.agentCompanyId || (service.agent ? "OTHER" : "")
  );

  const packages = service.cargoPackages || [];

  function updatePackages(updatedPackages) {
    const totals = calculateCargoTotals(
      updatedPackages,
      service.volumetricFactor || "167"
    );

    onChange({
      ...service,
      cargoPackages: updatedPackages,
      grossWeightKg: totals.grossWeightKg,
      volumeCbm: totals.volumeCbm,
      ...(service.serviceType === "AIR_FREIGHT"
        ? totals
        : {}),
    });
  }

  function updatePackage(index, field, value) {
    const updatedPackages = packages.map((item, i) =>
      i === index ? { ...item, [field]: value } : item
    );

    updatePackages(updatedPackages);
  }

  function addPackage() {
    updatePackages([...packages, createEmptyPackage()]);
  }

  function removePackage(index) {
    updatePackages(packages.filter((_, i) => i !== index));
  }

  const selectedType = serviceTypes.find(
    (item) => item.value === service.serviceType
  );

  const isTransportService = ["SEA", "AIR", "LAND"].includes(
    service.transportMode
  );

  const showBookingDetails = ["FCL", "LCL", "AIR_FREIGHT"].includes(
    service.serviceType
  );




  function updateField(field, value) {
    const updatedService = {
      ...service,
      [field]: value,
    };

    if (service.serviceType === "AIR_FREIGHT") {
      const calculations = calculateAirFreightWeights(
        updatedService.grossWeightKg,
        updatedService.volumeCbm,
        updatedService.volumetricFactor
      );

      Object.assign(updatedService, calculations);
    }

    onChange(updatedService);
  }


  function handleServiceTypeChange(value) {
    const selected = serviceTypes.find((item) => item.value === value);
    setCarrierSelection("");
    setAgentSelection("");

    onChange({
      ...service,
      serviceType: value,
      transportMode: selected.mode,
      origin: "",
      destination: "",
      carrier: "",
      agent: "",
      carrierCompanyId: "",
      agentCompanyId: "",
      bookingNumber: "",
      containerNumber: "",
      etd: "",
      eta: "",
      grossWeightKg: "",
      volumeCbm: "",
      volumetricFactor: value === "AIR_FREIGHT" ? "167" : "",
      volumetricWeightKg: "",
      chargeableWeightKg: "",
      cargoPackages: [],
    });
  }

  return (
    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-3 bg-gray-50 px-5 py-4">
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-[#062F5B]">
            <Truck size={19} />
          </span>

          <span className="min-w-0">
            <span className="block font-semibold text-gray-800">
              Service {index + 1}:{" "}
              {selectedType?.label || "Select Service"}
            </span>
            <span className="mt-0.5 block text-xs text-gray-500">
              {service.transportMode === "NOT_APPLICABLE"
                ? "Standalone service"
                : `${service.transportMode} transportation`}
            </span>
          </span>

          {expanded ? (
            <ChevronUp size={18} className="ml-auto shrink-0 text-gray-500" />
          ) : (
            <ChevronDown size={18} className="ml-auto shrink-0 text-gray-500" />
          )}
        </button>

        <button
          type="button"
          onClick={onRemove}
          className="rounded-lg p-2 text-red-500 hover:bg-red-50"
          title="Remove service"
        >
          <Trash2 size={17} />
        </button>
      </div>

      {expanded && (
        <div className="space-y-6 p-5">
          <div>
            <h3 className="mb-4 text-sm font-semibold text-[#062F5B]">
              Service Information
            </h3>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={labelClass}>
                  Service Type <span className="text-red-500">*</span>
                </label>
                <select
                  value={service.serviceType}

                  onChange={(event) =>
                    handleServiceTypeChange(event.target.value)
                  }
                  className={inputClass}
                >
                  <option value="">Select service type</option>
                  {serviceTypes.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Service Status</label>
                <select
                  value={service.status}
                  onChange={(event) =>
                    updateField("status", event.target.value)
                  }
                  className={inputClass}
                >
                  {statuses.map((item) => (
                    <option key={item.value} value={item.value}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={labelClass}>Assigned Employee</label>
                <select
                  value={service.assignedToId}
                  onChange={(event) =>
                    updateField("assignedToId", event.target.value)
                  }
                  className={inputClass}
                >
                  <option value="">Unassigned</option>
                  {users.map((user) => (
                    <option key={user.id} value={user.id}>
                      {user.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {service.serviceType && (
            <>
              {isTransportService && (
                <div>
                  <h3 className="mb-4 text-sm font-semibold text-[#062F5B]">
                    Transportation Details
                  </h3>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label className={labelClass}>Origin</label>
                      <input
                        value={service.origin}
                        onChange={(event) =>
                          updateField("origin", event.target.value)
                        }
                        placeholder="Origin location"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>Destination</label>
                      <input
                        value={service.destination}
                        onChange={(event) =>
                          updateField("destination", event.target.value)
                        }
                        placeholder="Destination location"
                        className={inputClass}
                      />
                    </div>



                    {/* 
                    <div>
                      <label className={labelClass}>Carrier</label>
                      <select
                        value={
                          service.carrierCompanyId ||
                          (service.carrier ? "OTHER" : "")
                        }
                        onChange={(event) => {
                          const value = event.target.value;

                          onChange({
                            ...service,
                            carrierCompanyId: value === "OTHER" ? "" : value,
                            carrier: "",
                          });
                        }}
                        className={inputClass}
                      >
                        <option value="">Select carrier</option>
                        {carriers.map((carrier) => (
                          <option key={carrier.id} value={carrier.id}>
                            {carrier.companyCode} — {carrier.companyName}
                          </option>
                        ))}
                        <option value="OTHER">Other / Not Listed</option>
                      </select>

                      {service.carrierCompanyId === "" &&
                        service.carrier && (
                          <input
                            value={service.carrier}
                            onChange={(event) =>
                              updateField("carrier", event.target.value)
                            }
                            placeholder="Enter carrier company name"
                            className={`${inputClass} mt-2`}
                          />
                        )}

                      {!service.carrierCompanyId &&
                        !service.carrier &&
                        service.carrierCompanyId === "" && (
                          <></>
                        )}
                    </div> */}

                    <div>
                      <label className={labelClass}>Carrier</label>
                      <select
                        value={carrierSelection}
                        onChange={(event) => {
                          const value = event.target.value;
                          setCarrierSelection(value);

                          onChange({
                            ...service,
                            carrierCompanyId: value === "OTHER" ? "" : value,
                            carrier: value === "OTHER" ? service.carrier : "",
                          });
                        }}
                        className={inputClass}
                      >
                        <option value="">Select carrier</option>
                        {carriers.map((carrier) => (
                          <option key={carrier.id} value={carrier.id}>
                            {carrier.companyCode} — {carrier.companyName}
                          </option>
                        ))}
                        <option value="OTHER">Other / Not Listed</option>
                      </select>

                      {carrierSelection === "OTHER" && (
                        <input
                          value={service.carrier}
                          onChange={(event) => updateField("carrier", event.target.value)}
                          placeholder="Enter carrier company name"
                          className={`${inputClass} mt-2`}
                        />
                      )}
                    </div>



                    <div>
                      <label className={labelClass}>Agent</label>
                      <select
                        value={agentSelection}
                        onChange={(event) => {
                          const value = event.target.value;
                          setAgentSelection(value);

                          onChange({
                            ...service,
                            agentCompanyId: value === "OTHER" ? "" : value,
                            agent: value === "OTHER" ? service.agent : "",
                          });
                        }}
                        className={inputClass}
                      >
                        <option value="">Select Agent</option>
                        {agents.map((agent) => (
                          <option key={agent.id} value={agent.id}>
                            {agent.companyCode} — {agent.companyName}
                          </option>
                        ))}
                        <option value="OTHER">Other / Not Listed</option>
                      </select>

                      {agentSelection === "OTHER" && (
                        <input
                          value={service.agent}
                          onChange={(event) => updateField("agent", event.target.value)}
                          placeholder="Enter Agent company name"
                          className={`${inputClass} mt-2`}
                        />
                      )}
                    </div>

                    {/* <div>
                      <label className={labelClass}>Registered Agent</label>
                      <select
                        value={service.agentCompanyId || ""}
                        onChange={(event) =>
                          updateField("agentCompanyId", event.target.value)
                        }
                        className={inputClass}
                      >
                        <option value="">Select registered Agent</option>
                        {agents.map((agent) => (
                          <option key={agent.id} value={agent.id}>
                            {agent.companyCode} — {agent.companyName}
                          </option>
                        ))}
                      </select>
                    </div> */}
                    {/* 
                    <div>
                      <label className={labelClass}>Agent (Other)</label>
                      <input
                        value={service.agent}
                        onChange={(event) =>
                          updateField("agent", event.target.value)
                        }
                        placeholder="Unregistered Agent name"
                        className={inputClass}
                      />
                    </div> */}

                    {showBookingDetails && (
                      <>
                        <div>
                          <label className={labelClass}>Booking Number</label>
                          <input
                            value={service.bookingNumber}
                            onChange={(event) =>
                              updateField("bookingNumber", event.target.value)
                            }
                            placeholder="Booking reference"
                            className={inputClass}
                          />
                        </div>

                        {service.serviceType === "FCL" && (
                          <div>
                            <label className={labelClass}>Container Number</label>
                            <input
                              value={service.containerNumber}
                              onChange={(event) =>
                                updateField(
                                  "containerNumber",
                                  event.target.value
                                )
                              }
                              placeholder="Container number"
                              className={inputClass}
                            />
                          </div>
                        )}
                      </>
                    )}

                    <div>
                      <label className={labelClass}>ETD</label>
                      <input
                        type="date"
                        value={service.etd}
                        onChange={(event) =>
                          updateField("etd", event.target.value)
                        }
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <label className={labelClass}>ETA</label>
                      <input
                        type="date"
                        value={service.eta}
                        min={service.etd || undefined}
                        onChange={(event) =>
                          updateField("eta", event.target.value)
                        }
                        className={inputClass}
                      />
                    </div>
                  </div>
                </div>
              )}

              {["FCL", "LCL", "AIR_FREIGHT"].includes(
                service.serviceType
              ) && (
                  <div>
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-semibold text-[#062F5B]">
                          Cargo Packing Details
                        </h3>
                        <p className="mt-1 text-xs text-gray-500">
                          Add packing lines when cargo measurements are available.
                          Each line represents one package type and its dimensions.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={addPackage}
                        className="rounded-lg bg-[#062F5B] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A427D]"
                      >
                        + Add Package Line
                      </button>
                    </div>

                    {packages.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-5 text-center text-sm text-gray-500">
                        No cargo packing details entered yet.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {packages.map((item, packageIndex) => (
                          <div
                            key={packageIndex}
                            className="rounded-lg border border-gray-200 bg-gray-50 p-4"
                          >
                            <div className="mb-3 flex items-center justify-between">
                              <h4 className="text-sm font-semibold text-gray-700">
                                Package Line {packageIndex + 1}
                              </h4>

                              <button
                                type="button"
                                onClick={() => removePackage(packageIndex)}
                                className="rounded-lg p-2 text-red-500 hover:bg-red-50"
                                title="Remove package line"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>

                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                              <div>
                                <label className={labelClass}>Package Type</label>
                                <select
                                  value={item.packageType}
                                  onChange={(event) =>
                                    updatePackage(
                                      packageIndex,
                                      "packageType",
                                      event.target.value
                                    )
                                  }
                                  className={inputClass}
                                >
                                  <option value="CARTON">Carton</option>
                                  <option value="PALLET">Pallet</option>
                                  <option value="CRATE">Crate</option>
                                  <option value="DRUM">Drum</option>
                                  <option value="OTHER">Other</option>
                                </select>
                              </div>

                              <div>
                                <label className={labelClass}>Quantity</label>
                                <input
                                  type="number"
                                  min="1"
                                  step="1"
                                  value={item.quantity}
                                  onChange={(event) =>
                                    updatePackage(
                                      packageIndex,
                                      "quantity",
                                      event.target.value
                                    )
                                  }
                                  className={inputClass}
                                  placeholder="Number of packages"
                                />
                              </div>

                              <div>
                                <label className={labelClass}>
                                  Gross Weight per Package (KG)
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.001"
                                  value={item.grossWeightKg}
                                  onChange={(event) =>
                                    updatePackage(
                                      packageIndex,
                                      "grossWeightKg",
                                      event.target.value
                                    )
                                  }
                                  className={inputClass}
                                  placeholder="Weight per package"
                                />
                              </div>

                              <div>
                                <label className={labelClass}>Length (CM)</label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={item.lengthCm}
                                  onChange={(event) =>
                                    updatePackage(
                                      packageIndex,
                                      "lengthCm",
                                      event.target.value
                                    )
                                  }
                                  className={inputClass}
                                />
                              </div>

                              <div>
                                <label className={labelClass}>Width (CM)</label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={item.widthCm}
                                  onChange={(event) =>
                                    updatePackage(
                                      packageIndex,
                                      "widthCm",
                                      event.target.value
                                    )
                                  }
                                  className={inputClass}
                                />
                              </div>

                              <div>
                                <label className={labelClass}>Height (CM)</label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={item.heightCm}
                                  onChange={(event) =>
                                    updatePackage(
                                      packageIndex,
                                      "heightCm",
                                      event.target.value
                                    )
                                  }
                                  className={inputClass}
                                />
                              </div>
                            </div>

                            <div className="mt-3 rounded-lg bg-white px-3 py-2 text-xs text-gray-600">
                              Line volume:{" "}
                              <strong>
                                {(
                                  ((Number(item.lengthCm) || 0) *
                                    (Number(item.widthCm) || 0) *
                                    (Number(item.heightCm) || 0) *
                                    (Number(item.quantity) || 0)) /
                                  1000000
                                ).toFixed(4)}{" "}
                                CBM
                              </strong>
                              {" · "}
                              Line gross weight:{" "}
                              <strong>
                                {(
                                  (Number(item.quantity) || 0) *
                                  (Number(item.grossWeightKg) || 0)
                                ).toFixed(3)}{" "}
                                KG
                              </strong>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="mt-5 rounded-lg border border-blue-100 bg-blue-50 p-4">
                      <h4 className="mb-3 text-sm font-semibold text-[#062F5B]">
                        Cargo Totals
                      </h4>

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                        <div>
                          <p className="text-xs text-gray-500">Total Packages</p>
                          <p className="mt-1 text-lg font-semibold text-gray-800">
                            {calculateCargoTotals(
                              packages,
                              service.volumetricFactor || "167"
                            ).totalPackages}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-gray-500">Total Gross Weight</p>
                          <p className="mt-1 text-lg font-semibold text-gray-800">
                            {service.grossWeightKg || "—"} KG
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-gray-500">Total Volume</p>
                          <p className="mt-1 text-lg font-semibold text-gray-800">
                            {service.volumeCbm || "—"} CBM
                          </p>
                        </div>
                      </div>
                    </div>

                    {service.serviceType === "AIR_FREIGHT" && (
                      <div className="mt-4 rounded-lg border border-gray-200 p-4">
                        <h4 className="mb-3 text-sm font-semibold text-[#062F5B]">
                          Air Freight Weight Calculation
                        </h4>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                          <div>
                            <label className={labelClass}>
                              Volumetric Factor (KG/CBM)
                            </label>
                            <input
                              type="number"
                              min="1"
                              step="1"
                              value={service.volumetricFactor || "167"}
                              onChange={(event) =>
                                updateField(
                                  "volumetricFactor",
                                  event.target.value
                                )
                              }
                              className={inputClass}
                            />
                          </div>

                          <div>
                            <label className={labelClass}>
                              Volumetric Weight (KG)
                            </label>
                            <input
                              type="text"
                              readOnly
                              value={service.volumetricWeightKg || ""}
                              className={`${inputClass} bg-gray-100`}
                            />
                          </div>

                          <div>
                            <label className={labelClass}>
                              Chargeable Weight (KG)
                            </label>
                            <input
                              type="text"
                              readOnly
                              value={service.chargeableWeightKg || ""}
                              className={`${inputClass} bg-blue-50 font-semibold`}
                            />
                          </div>
                        </div>

                        <p className="mt-3 text-xs text-gray-500">
                          Chargeable weight is the higher of total gross weight
                          and volumetric weight.
                        </p>
                      </div>
                    )}
                  </div>
                )}

              <div>
                <h3 className="mb-4 text-sm font-semibold text-[#062F5B]">
                  Financial Information
                </h3>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label className={labelClass}>Revenue</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={service.revenue}
                      onChange={(event) =>
                        updateField("revenue", event.target.value)
                      }
                      placeholder="0.00"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Cost</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={service.cost}
                      onChange={(event) =>
                        updateField("cost", event.target.value)
                      }
                      placeholder="0.00"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Currency</label>
                    <select
                      value={service.currency}
                      onChange={(event) =>
                        updateField("currency", event.target.value)
                      }
                      className={inputClass}
                    >
                      {currencies.map((currency) => (
                        <option key={currency} value={currency}>
                          {currency}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label className={labelClass}>
                    Revenue Recording Date
                  </label>
                  <input
                    type="date"
                    value={service.revenueRecordedAt || ""}
                    onChange={(event) =>
                      updateField("revenueRecordedAt", event.target.value)
                    }
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    Date the revenue was recorded. Determines the applicable monthly exchange rate.
                  </p>
                </div>

                <div>
                  <label className={labelClass}>
                    Cost Recording Date
                  </label>
                  <input
                    type="date"
                    value={service.costRecordedAt || ""}
                    onChange={(event) =>
                      updateField("costRecordedAt", event.target.value)
                    }
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    Date the cost was recorded. Determines the applicable monthly exchange rate.
                  </p>
                </div>
              </div>

              <div>
                <label className={labelClass}>Service Notes</label>
                <textarea
                  rows={3}
                  value={service.notes}
                  onChange={(event) =>
                    updateField("notes", event.target.value)
                  }
                  placeholder="Notes specific to this service..."
                  className={inputClass}
                />
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
