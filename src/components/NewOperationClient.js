
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation"; import {
  ArrowLeft,
  Plus,
  Save,
  BriefcaseBusiness,
} from "lucide-react";

import CustomerSelector from "@/components/CustomerSelector";
import OperationServiceForm from "@/components/OperationServiceForm";




function createEmptyService() {
  return {
    serviceType: "",
    transportMode: "NOT_APPLICABLE",
    status: "PENDING",
    assignedToId: "",
    agentCompanyId: "",
    carrierCompanyId: "",
    origin: "",
    destination: "",
    carrier: "",
    agent: "",
    bookingNumber: "",
    containerNumber: "",
    etd: "",
    eta: "",
    grossWeightKg: "",
    volumeCbm: "",
    volumetricFactor: "",
    volumetricWeightKg: "",
    chargeableWeightKg: "",
    cargoPackages: [],
    revenue: "",
    cost: "",
    revenueRecordedAt: "",
costRecordedAt: "",
    currency: "USD",
    notes: "",
  };
}



export default function NewOperationClient() {
  const router = useRouter();
  const [customer, setCustomer] = useState(null);
  const [salesExecutives, setSalesExecutives] = useState([]);
const [salesExecutiveId, setSalesExecutiveId] = useState("");
const [salesExecutivesLoading, setSalesExecutivesLoading] = useState(false);
const [salesExecutivesError, setSalesExecutivesError] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");

  const [services, setServices] = useState([
    createEmptyService(),
  ]);


  const [users, setUsers] = useState([]);
  const [agents, setAgents] = useState([]);
  const [carriers, setCarriers] = useState([]);

  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    async function fetchFormData() {
      try {
        const [usersResponse, agentsResponse, carriersResponse] =
          await Promise.all([
            fetch("/api/users"),
            fetch("/api/company-directory/agents?status=active"),
            fetch("/api/company-directory/carriers?status=active"),
          ]);

        if (!usersResponse.ok || !agentsResponse.ok || !carriersResponse.ok) {
          throw new Error("Failed to load operation form data.");
        }

        const [usersData, agentsData, carriersData] = await Promise.all([
          usersResponse.json(),
          agentsResponse.json(),
          carriersResponse.json(),
        ]);

        setUsers(usersData.users || []);
        setAgents(agentsData.companies || []);
        setCarriers(carriersData.companies || []);
      } catch (error) {
        console.error("Error loading operation form data:", error);
        setFormError(error.message || "Unable to load form data.");
      }
    }

    fetchFormData();
  }, []);




useEffect(() => {
  setSalesExecutiveId("");
  setSalesExecutives([]);
  setSalesExecutivesError("");

  if (!customer?.id) {
    setSalesExecutivesLoading(false);
    return;
  }

  let cancelled = false;

  async function fetchSalesExecutives() {
    setSalesExecutivesLoading(true);

    try {
     const response = await fetch(
  "/api/operations/customer-sales-executives",
  {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      customerId: customer.id,
    }),
  }
);

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load Sales Executives."
        );
      }

      if (!cancelled) {
        setSalesExecutives(data.salesExecutives || []);
      }
    } catch (error) {
      if (!cancelled) {
        setSalesExecutivesError(
          error.message || "Unable to load Sales Executives."
        );
      }
    } finally {
      if (!cancelled) {
        setSalesExecutivesLoading(false);
      }
    }
  }

  fetchSalesExecutives();

  return () => {
    cancelled = true;
  };
}, [customer?.id]);


  function addService() {
    setServices((current) => [
      ...current,
      createEmptyService(),
    ]);
  }

  function updateService(index, updatedService) {
    setServices((current) =>
      current.map((service, i) =>
        i === index ? updatedService : service
      )
    );
  }

  function removeService(index) {
    setServices((current) =>
      current.filter((_, i) => i !== index)
    );
  }


  async function handleSubmit() {
    setFormError("");

  

    if (!customer?.id) {
      setFormError("Please select a customer.");
      return;
    }


    if (!salesExecutiveId) {
  setFormError("Please select the responsible Sales Executive.");
  return;
}

    if (services.length === 0 || services.some((service) => !service.serviceType)) {
      setFormError("Please select a service type for every service.");
      return;
    }

    const cargoServiceTypes = ["FCL", "LCL", "AIR_FREIGHT"];

    for (let i = 0; i < services.length; i++) {
      const service = services[i];

      if (!cargoServiceTypes.includes(service.serviceType)) {
        continue;
      }

      const packages = service.cargoPackages || [];

      if (packages.length > 100) {
        setFormError(`Service ${i + 1}: Maximum 100 package lines are allowed.`);
        return;
      }

      for (let j = 0; j < packages.length; j++) {
        const item = packages[j];

        const quantity = Number(item.quantity);
        const length = Number(item.lengthCm);
        const width = Number(item.widthCm);
        const height = Number(item.heightCm);
        const weight = Number(item.grossWeightKg);

        if (
          !Number.isInteger(quantity) ||
          quantity <= 0 ||
          !Number.isFinite(length) ||
          length <= 0 ||
          !Number.isFinite(width) ||
          width <= 0 ||
          !Number.isFinite(height) ||
          height <= 0 ||
          !Number.isFinite(weight) ||
          weight <= 0
        ) {
          setFormError(
            `Service ${i + 1}, Package Line ${j + 1}: Please complete all package fields with valid positive values.`
          );
          return;
        }

        if (
          !/^\d+(\.\d{1,2})?$/.test(String(item.lengthCm)) ||
          !/^\d+(\.\d{1,2})?$/.test(String(item.widthCm)) ||
          !/^\d+(\.\d{1,2})?$/.test(String(item.heightCm)) ||
          !/^\d+(\.\d{1,3})?$/.test(String(item.grossWeightKg))
        ) {
          setFormError(
            `Service ${i + 1}, Package Line ${j + 1}: Dimensions allow up to 2 decimal places and weight allows up to 3.`
          );
          return;
        }
      }
    }

    for (let i = 0; i < services.length; i++) {
      const service = services[i];

      if (service.etd && service.eta && new Date(service.eta) < new Date(service.etd)) {
        setFormError(`Service ${i + 1}: ETA cannot be earlier than ETD.`);
        return;
      }
    }

    setIsSaving(true);

    try {
      const payload = {
        customerId: customer.id,
        salesExecutiveId,
        title: title.trim(),
        description: description.trim(),
        notes: notes.trim(),
        services: services.map((service) => ({
          serviceType: service.serviceType,
          assignedToId: service.assignedToId || null,
          agentCompanyId: service.agentCompanyId || null,
          carrierCompanyId: service.carrierCompanyId || null,
          origin: service.origin,
          destination: service.destination,
          carrier: service.carrier,
          agent: service.agent,
          bookingNumber: service.bookingNumber,
          containerNumber: service.containerNumber,
          etd: service.etd || null,
          eta: service.eta || null,
          grossWeightKg: service.grossWeightKg || null,
          volumeCbm: service.volumeCbm || null,
          volumetricFactor: service.volumetricFactor || null,
          volumetricWeightKg: service.volumetricWeightKg || null,
          chargeableWeightKg: service.chargeableWeightKg || null,
          cargoPackages: service.cargoPackages || [],
          revenue: service.revenue || null,
          cost: service.cost || null,
          revenueRecordedAt: service.revenueRecordedAt || null,
costRecordedAt: service.costRecordedAt || null,
          currency: service.currency,
          notes: service.notes,
        })),
      };

      const response = await fetch("/api/operations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to create operation.");
      }

      router.push("/operations");
      router.refresh();
    } catch (error) {
      setFormError(error.message || "An unexpected error occurred.");
    } finally {
      setIsSaving(false);
    }
  }


  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <Link
          href="/operations"
          className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-50"
        >
          <ArrowLeft size={19} />
        </Link>

        <div>
          <h1 className="text-2xl font-bold text-[#062F5B]">
            New Operation
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Create a customer operation and add its required services.
          </p>
        </div>
      </div>

      <section className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-100 px-5 py-4">
          <h2 className="font-semibold text-gray-800">
            Operation Information
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Enter the general information for this operation.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2">
        

          <CustomerSelector
            value={customer?.id || ""}
            onChange={setCustomer}
          />


<div>
  <label className="mb-2 block text-sm font-medium text-gray-700">
    Responsible Sales Executive <span className="text-red-500">*</span>
  </label>

  <select
    value={salesExecutiveId}
    onChange={(event) => setSalesExecutiveId(event.target.value)}
    disabled={!customer?.id || salesExecutivesLoading || salesExecutives.length === 0}
    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-3 text-sm outline-none focus:border-[#062F5B] disabled:cursor-not-allowed disabled:bg-gray-100"
  >
    <option value="">
      {!customer?.id
        ? "Select a customer first"
        : salesExecutivesLoading
          ? "Loading Sales Executives..."
          : salesExecutives.length === 0
            ? "No active Sales Executive assigned"
            : "Select responsible Sales Executive"}
    </option>

    {salesExecutives.map((executive) => (
      <option key={executive.id} value={executive.id}>
        {executive.name} ({executive.email})
      </option>
    ))}
  </select>

  {salesExecutivesError && (
    <p className="mt-2 text-xs text-red-600">
      {salesExecutivesError}
    </p>
  )}

  {customer?.id && !salesExecutivesLoading &&
    !salesExecutivesError && salesExecutives.length === 0 && (
      <p className="mt-2 text-xs text-amber-700">
        This customer has no active Sales Executive assignment.
        Assign one before creating the operation.
      </p>
    )}
</div>


          <div className="md:col-span-2">
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Operation Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Import operation for ABC Trading"
              maxLength={200}
              className="w-full rounded-lg border border-gray-300 px-3 py-3 text-sm outline-none focus:border-[#062F5B]"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Description
            </label>
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={4}
              placeholder="Brief description of this operation..."
              className="w-full rounded-lg border border-gray-300 px-3 py-3 text-sm outline-none focus:border-[#062F5B]"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Internal Notes
            </label>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={4}
              placeholder="Internal notes for the operations team..."
              className="w-full rounded-lg border border-gray-300 px-3 py-3 text-sm outline-none focus:border-[#062F5B]"
            />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <BriefcaseBusiness size={19} className="text-[#062F5B]" />
              <h2 className="text-lg font-semibold text-gray-800">
                Operation Services
              </h2>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                {services.length}
              </span>
            </div>
            <p className="mt-1 text-sm text-gray-500">
              Add all services included in this customer operation.
            </p>
          </div>

          <button
            type="button"
            onClick={addService}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#062F5B] px-4 py-2.5 text-sm font-semibold text-[#062F5B] hover:bg-blue-50"
          >
            <Plus size={17} />
            Add Service
          </button>
        </div>

        {services.map((service, index) => (
          <OperationServiceForm
            key={index}
            service={service}
            index={index}
            users={users}
            agents={agents}
            carriers={carriers}
            onChange={(updatedService) =>
              updateService(index, updatedService)
            }
            onRemove={() => removeService(index)}
          />
        ))}
      </section>

      {formError && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {formError}
        </div>
      )}

      <div className="flex justify-end gap-3">
        <Link
          href="/operations"
          className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </Link>


        <button
          type="button"
          onClick={handleSubmit}
          disabled={isSaving}
          className="inline-flex items-center gap-2 rounded-lg bg-[#F97808] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#e66d05] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Save size={17} />
          {isSaving ? "Saving..." : "Save Operation"}
        </button>

      </div>
    </div>
  );
}
