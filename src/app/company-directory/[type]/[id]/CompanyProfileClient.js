
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  BriefcaseBusiness,
  ClipboardList,
  RefreshCw,
  Star,
  Users,
} from "lucide-react";

const ratingCriteria = [
  { key: "responseSpeed", label: "Response Speed" },
  { key: "cooperation", label: "Cooperation" },
  { key: "quotationTimeliness", label: "Quotation Timeliness" },
  { key: "quotationQuality", label: "Quotation Quality" },
  { key: "reliability", label: "Reliability" },
];

const directoryTitles = {
  agents: "Agents",
  "shipping-lines": "Shipping Lines",
  "inland-contractors": "Inland Contractors",
  "customs-clearance-agents": "Customs Clearance Agents",
  carriers: "Carriers",
};

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString();
}

function RatingStars({ value = 0 }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((number) => (
        <Star
          key={number}
          size={16}
          className={
            number <= Math.round(Number(value))
              ? "fill-amber-400 text-amber-400"
              : "text-gray-300"
          }
        />
      ))}
      <span className="ml-1 text-sm font-semibold text-gray-700">
        {Number(value || 0).toFixed(2)}
      </span>
    </div>
  );
}

function Section({ title, icon: Icon, children }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center gap-2 border-b border-gray-100 pb-3">
        <Icon size={19} className="text-[#062F5B]" />
        <h2 className="font-semibold text-gray-800">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Detail({ label, value }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
        {label}
      </p>
      <p className="mt-1 break-words text-sm text-gray-800">
        {value || "—"}
      </p>
    </div>
  );
}

export default function CompanyProfileClient({ type, companyId }) {
  const [company, setCompany] = useState(null);
  const [evaluations, setEvaluations] = useState([]);
  const [ratingSummary, setRatingSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [evaluationError, setEvaluationError] = useState("");
  const [savingEvaluation, setSavingEvaluation] = useState(false);
  const [showEvaluationForm, setShowEvaluationForm] = useState(false);

  const [evaluationForm, setEvaluationForm] = useState({
    interactionDate: new Date().toISOString().slice(0, 10),
    interactionType: "GENERAL",
    responseSpeed: 3,
    cooperation: 3,
    quotationTimeliness: 3,
    quotationQuality: 3,
    reliability: 3,
    comments: "",
  });

  const isAgent = type === "agents";
  const directoryTitle = directoryTitles[type] || "Company Directory";

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/company-directory/${type}/${companyId}`,
        { cache: "no-store" }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to load company profile.");
      }

      setCompany(data.company);

      if (isAgent) {
        const evaluationResponse = await fetch(
          `/api/company-directory/agents/${companyId}/evaluations`,
          { cache: "no-store" }
        );
        const evaluationData = await evaluationResponse.json();

        if (!evaluationResponse.ok) {
          throw new Error(
            evaluationData.error || "Failed to load agent evaluations."
          );
        }

        setEvaluations(evaluationData.evaluations || []);
        setRatingSummary(evaluationData.summary || null);
      }
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }, [type, companyId, isAgent]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  function updateEvaluationField(key, value) {
    setEvaluationForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  async function submitEvaluation(event) {
    event.preventDefault();
    setEvaluationError("");
    setSavingEvaluation(true);

    try {
      const response = await fetch(
        `/api/company-directory/agents/${companyId}/evaluations`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...evaluationForm,
            source: "MANUAL",
            interactionDate: new Date(
              `${evaluationForm.interactionDate}T12:00:00`
            ).toISOString(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to save evaluation.");
      }

      setShowEvaluationForm(false);
      setEvaluationForm({
        interactionDate: new Date().toISOString().slice(0, 10),
        interactionType: "GENERAL",
        responseSpeed: 3,
        cooperation: 3,
        quotationTimeliness: 3,
        quotationQuality: 3,
        reliability: 3,
        comments: "",
      });

      await fetchProfile();
    } catch (err) {
      setEvaluationError(err.message || "Failed to save evaluation.");
    } finally {
      setSavingEvaluation(false);
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <RefreshCw className="animate-spin text-[#062F5B]" size={26} />
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="space-y-4 p-6 lg:p-8">
        <Link
          href={`/company-directory/${type}`}
          className="inline-flex items-center gap-2 text-sm text-[#062F5B] hover:underline"
        >
          <ArrowLeft size={16} /> Back to {directoryTitle}
        </Link>
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error || "Company not found."}
        </div>
      </div>
    );
  }

  const contacts = company.contacts || [];

  return (
    <div className="space-y-6 p-6 lg:p-8">
      <div>
        <Link
          href={`/company-directory/${type}`}
          className="mb-4 inline-flex items-center gap-2 text-sm text-gray-600 hover:text-[#062F5B]"
        >
          <ArrowLeft size={16} />
          Back to {directoryTitle}
        </Link>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">
                {company.companyName}
              </h1>
              <span
                className={`rounded-full px-3 py-1 text-xs font-medium ${
                  company.isActive
                    ? "bg-green-100 text-green-700"
                    : "bg-gray-100 text-gray-600"
                }`}
              >
                {company.isActive ? "Active" : "Inactive"}
              </span>
            </div>
            <p className="mt-2 text-sm text-gray-500">
              Company ID: {company.companyCode || "—"}
            </p>
          </div>

          <button
            onClick={fetchProfile}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <SummaryCard
          icon={Users}
          label="Contacts"
          value={contacts.length}
        />
        <SummaryCard
          icon={BriefcaseBusiness}
          label="Related Operations"
          value={company._count?.operations ?? 0}
        />
        {isAgent && (
          <SummaryCard
            icon={ClipboardList}
            label="Evaluations"
            value={ratingSummary?.count ?? evaluations.length}
          />
        )}
      </div>

      <Section title="Company Information" icon={Building2}>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <Detail label="Company Name" value={company.companyName} />
          <Detail label="Company ID" value={company.companyCode} />
          <Detail label="Country" value={company.country} />
          <Detail label="City" value={company.city} />
          <Detail label="Email" value={company.email} />
          <Detail label="Phone" value={company.phone} />
          <Detail label="Website" value={company.website} />
          <Detail label="Address" value={company.address} />
        </div>

        {company.companyTypes?.length > 0 && (
          <div className="mt-5 border-t border-gray-100 pt-4">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-gray-500">
              Company Classifications
            </p>
            <div className="flex flex-wrap gap-2">
              {company.companyTypes.map((companyType) => (
                <span
                  key={companyType}
                  className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-800"
                >
                  {companyType.replaceAll("_", " ")}
                </span>
              ))}
            </div>
          </div>
        )}
      </Section>

      <Section title="Contact Persons" icon={Users}>
        {contacts.length === 0 ? (
          <p className="text-sm text-gray-500">
            No active contact persons registered.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                  <th className="px-3 py-3">Name</th>
                  <th className="px-3 py-3">Position</th>
                  <th className="px-3 py-3">Email</th>
                  <th className="px-3 py-3">Phone</th>
                  <th className="px-3 py-3">Primary</th>
                </tr>
              </thead>
              <tbody>
                {contacts.map((contact) => (
                  <tr key={contact.id} className="border-b border-gray-100">
                    <td className="px-3 py-3 font-medium text-gray-800">
                      {contact.name}
                    </td>
                    <td className="px-3 py-3 text-gray-600">
                      {contact.position || "—"}
                    </td>
                    <td className="px-3 py-3 text-gray-600">
                      {contact.email || "—"}
                    </td>
                    <td className="px-3 py-3 text-gray-600">
                      {contact.phone || "—"}
                    </td>
                    <td className="px-3 py-3">
                      {contact.isPrimary ? "Yes" : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {isAgent && (
        <>
          <Section title="Agent Performance" icon={Star}>
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-sm text-gray-500">Overall Rating</p>
                <div className="mt-2">
                  <RatingStars value={ratingSummary?.overallRating || 0} />
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  Based on {ratingSummary?.count ?? evaluations.length} evaluation(s)
                </p>
              </div>

              <button
                onClick={() => setShowEvaluationForm(!showEvaluationForm)}
                className="rounded-lg bg-[#062F5B] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0A427D]"
              >
                {showEvaluationForm ? "Close Form" : "Add Evaluation"}
              </button>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {ratingCriteria.map((criterion) => (
                <div
                  key={criterion.key}
                  className="rounded-lg bg-gray-50 p-3"
                >
                  <p className="mb-2 text-xs text-gray-500">
                    {criterion.label}
                  </p>
                  <p className="text-xl font-bold text-gray-800">
                    {Number(
                      ratingSummary?.averages?.[criterion.key] || 0
                    ).toFixed(2)}
                    <span className="ml-1 text-xs font-normal text-gray-400">
                      / 5
                    </span>
                  </p>
                </div>
              ))}
            </div>

            {showEvaluationForm && (
              <form
                onSubmit={submitEvaluation}
                className="mt-6 space-y-5 rounded-lg border border-gray-200 p-4"
              >
                <h3 className="font-semibold text-gray-800">
                  New Agent Evaluation
                </h3>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm text-gray-600">
                      Interaction Date
                    </label>
                    <input
                      type="date"
                      required
                      value={evaluationForm.interactionDate}
                      onChange={(e) =>
                        updateEvaluationField("interactionDate", e.target.value)
                      }
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm text-gray-600">
                      Interaction Type
                    </label>
                    <select
                      value={evaluationForm.interactionType}
                      onChange={(e) =>
                        updateEvaluationField("interactionType", e.target.value)
                      }
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                    >
                      <option value="GENERAL">General Interaction</option>
                      <option value="QUOTATION_RESPONSE">Quotation Response</option>
                      <option value="OPERATION_COMPLETION">Operation Completion</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                  {ratingCriteria.map((criterion) => (
                    <div key={criterion.key}>
                      <label className="mb-1 block text-sm text-gray-600">
                        {criterion.label}
                      </label>
                      <select
                        required
                        value={evaluationForm[criterion.key]}
                        onChange={(e) =>
                          updateEvaluationField(
                            criterion.key,
                            Number(e.target.value)
                          )
                        }
                        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                      >
                        <option value={1}>1 - Poor</option>
                        <option value={2}>2 - Below Average</option>
                        <option value={3}>3 - Average</option>
                        <option value={4}>4 - Good</option>
                        <option value={5}>5 - Excellent</option>
                      </select>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="mb-1 block text-sm text-gray-600">
                    Comments
                  </label>
                  <textarea
                    rows={3}
                    value={evaluationForm.comments}
                    onChange={(e) =>
                      updateEvaluationField("comments", e.target.value)
                    }
                    placeholder="Add notes about the agent's performance..."
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
                  />
                </div>

                {evaluationError && (
                  <p className="text-sm text-red-600">{evaluationError}</p>
                )}

                <button
                  type="submit"
                  disabled={savingEvaluation}
                  className="rounded-lg bg-[#062F5B] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0A427D] disabled:opacity-50"
                >
                  {savingEvaluation ? "Saving..." : "Save Evaluation"}
                </button>
              </form>
            )}
          </Section>

          <Section title="Evaluation History" icon={ClipboardList}>
            {evaluations.length === 0 ? (
              <p className="text-sm text-gray-500">
                No evaluations have been recorded for this agent yet.
              </p>
            ) : (
              <div className="space-y-4">
                {evaluations.map((evaluation) => (
                  <div
                    key={evaluation.id}
                    className="rounded-lg border border-gray-200 p-4"
                  >
                    <div className="flex flex-col justify-between gap-2 sm:flex-row">
                      <div>
                        <p className="font-semibold text-gray-800">
                          {evaluation.interactionType
                            ?.replaceAll("_", " ") || "General Interaction"}
                        </p>
                        <p className="mt-1 text-xs text-gray-500">
                          {formatDate(evaluation.interactionDate)} ·{" "}
                          {evaluation.createdBy?.name || "Unknown evaluator"}
                        </p>
                      </div>
                      <span className="h-fit rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
                        {evaluation.source || "MANUAL"}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                      {ratingCriteria.map((criterion) => (
                        <div key={criterion.key}>
                          <p className="text-xs text-gray-500">
                            {criterion.label}
                          </p>
                          <p className="mt-1 font-semibold text-gray-800">
                            {evaluation[criterion.key]} / 5
                          </p>
                        </div>
                      ))}
                    </div>

                    {evaluation.comments && (
                      <p className="mt-4 border-t border-gray-100 pt-3 text-sm text-gray-600">
                        {evaluation.comments}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Section>
        </>
      )}
    </div>
  );
}

function SummaryCard({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="rounded-lg bg-blue-50 p-3">
        <Icon size={21} className="text-[#062F5B]" />
      </div>
      <div>
        <p className="text-sm text-gray-500">{label}</p>
        <p className="mt-1 text-2xl font-bold text-gray-900">{value}</p>
      </div>
    </div>
  );
}
