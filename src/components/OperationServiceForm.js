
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

  const carrierSelection =
    service.carrierCompanyId || (service.carrier ? "OTHER" : "");

  const agentSelection =
    service.agentCompanyId || (service.agent ? "OTHER" : "");

  function handleServiceTypeChange(value) {
    const selected = serviceTypes.find((item) => item.value === value);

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
                    <h3 className="mb-4 text-sm font-semibold text-[#062F5B]">
                      Cargo Measurements
                    </h3>

                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div>
                        <label className={labelClass}>
                          Gross Weight (KG)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.001"
                          value={service.grossWeightKg || ""}
                          onChange={(event) =>
                            updateField("grossWeightKg", event.target.value)
                          }
                          placeholder="Enter gross weight"
                          className={inputClass}
                        />
                      </div>

                      <div>
                        <label className={labelClass}>
                          Volume (CBM)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.0001"
                          value={service.volumeCbm || ""}
                          onChange={(event) =>
                            updateField("volumeCbm", event.target.value)
                          }
                          placeholder="Enter volume"
                          className={inputClass}
                        />
                      </div>

                      {service.serviceType === "AIR_FREIGHT" && (
                        <>
                          <div>
                            <label className={labelClass}>
                              Volumetric Factor (KG/CBM)
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="1"
                              value={service.volumetricFactor || ""}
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
                        </>
                      )}
                    </div>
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
