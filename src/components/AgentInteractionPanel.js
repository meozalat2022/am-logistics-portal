
"use client";

import { useCallback, useEffect, useState } from "react";

const CRITERIA = [
  { key: "responseSpeed", label: "Response Speed" },
  { key: "cooperation", label: "Cooperation" },
  { key: "quotationTimeliness", label: "Quotation Timeliness" },
  { key: "quotationQuality", label: "Quotation Quality" },
  { key: "reliability", label: "Reliability" },
];

const RATING_OPTIONS = [
  { value: "1", label: "1 - Poor" },
  { value: "2", label: "2" },
  { value: "3", label: "3" },
  { value: "4", label: "4" },
  { value: "5", label: "5 - Excellent" },
];

function emptyRatings() {
  return {
    responseSpeed: "",
    cooperation: "",
    quotationTimeliness: "",
    quotationQuality: "",
    reliability: "",
    comments: "",
  };
}

function formatDate(value) {
  if (!value) return "—";

  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function interactionLabel(type) {
  const labels = {
    QUOTATION_RESPONSE: "Quotation Response",
    OPERATION_COMPLETION: "Operation Completion",
    GENERAL: "General Interaction",
  };

  return labels[type] || type || "Interaction";
}

function averageRating(evaluation) {
  if (!evaluation) return null;

  const values = CRITERIA.map((criterion) =>
    Number(evaluation[criterion.key])
  );

  if (values.some((value) => !Number.isFinite(value))) return null;

  return (
    values.reduce((total, value) => total + value, 0) / values.length
  ).toFixed(2);
}

export default function AgentInteractionPanel({ operationId }) {
  const [pending, setPending] = useState([]);
  const [dismissed, setDismissed] = useState([]);
  const [evaluated, setEvaluated] = useState([]);
  const [ratings, setRatings] = useState({});
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadInteractions = useCallback(async () => {
    if (!operationId) return;

    setLoading(true);
    setError("");

    try {
      const statuses = ["PENDING", "DISMISSED", "EVALUATED"];

      const responses = await Promise.all(
        statuses.map(async (status) => {
          const response = await fetch(
            `/api/agent-interactions?status=${status}&operationId=${encodeURIComponent(
              operationId
            )}`,
            { cache: "no-store" }
          );

          const data = await response.json();

          if (!response.ok) {
            throw new Error(
              data.error || `Failed to load ${status.toLowerCase()} interactions.`
            );
          }

          return Array.isArray(data)
            ? data
            : data.interactions || data.agentInteractions || [];
        })
      );

      setPending(responses[0]);
      setDismissed(responses[1]);
      setEvaluated(responses[2]);

      setRatings((current) => {
        const next = { ...current };

        for (const interaction of responses[0]) {
          if (!next[interaction.id]) {
            next[interaction.id] = emptyRatings();
          }
        }

        return next;
      });
    } catch (err) {
      setError(err.message || "Unable to load agent interactions.");
    } finally {
      setLoading(false);
    }
  }, [operationId]);

  useEffect(() => {
    loadInteractions();
  }, [loadInteractions]);

  function updateRating(interactionId, field, value) {
    setRatings((current) => ({
      ...current,
      [interactionId]: {
        ...(current[interactionId] || emptyRatings()),
        [field]: value,
      },
    }));
  }

  async function processInteraction(interaction, action) {
    setError("");
    setMessage("");

    if (action === "EVALUATE") {
      const form = ratings[interaction.id] || emptyRatings();

      const missingRating = CRITERIA.some(
        (criterion) => !form[criterion.key]
      );

      if (missingRating) {
        setError("Please provide a rating for all five evaluation criteria.");
        return;
      }
    }

    setProcessingId(interaction.id);

    try {
      const form = ratings[interaction.id] || emptyRatings();

      const body =
        action === "EVALUATE"
          ? {
              action,
              responseSpeed: Number(form.responseSpeed),
              cooperation: Number(form.cooperation),
              quotationTimeliness: Number(form.quotationTimeliness),
              quotationQuality: Number(form.quotationQuality),
              reliability: Number(form.reliability),
              comments: form.comments.trim(),
            }
          : { action };

      const response = await fetch(
        `/api/agent-interactions/${interaction.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to process this interaction.");
      }

      setMessage(
        action === "EVALUATE"
          ? "Agent evaluation recorded successfully."
          : "Interaction prompt dismissed."
      );

      await loadInteractions();
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setProcessingId(null);
    }
  }

  if (loading) {
    return (
      <section className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
        <p className="text-sm text-gray-500">
          Loading agent interactions...
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-6 rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            Agent Interactions & Evaluations
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Review recorded interactions and evaluate agent performance.
          </p>
        </div>

        <button
          type="button"
          onClick={loadInteractions}
          disabled={loading}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {message}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg bg-amber-50 p-4">
          <p className="text-sm text-amber-700">Pending Evaluation</p>
          <p className="mt-1 text-2xl font-semibold text-amber-900">
            {pending.length}
          </p>
        </div>

        <div className="rounded-lg bg-green-50 p-4">
          <p className="text-sm text-green-700">Evaluated</p>
          <p className="mt-1 text-2xl font-semibold text-green-900">
            {evaluated.length}
          </p>
        </div>

        <div className="rounded-lg bg-gray-50 p-4">
          <p className="text-sm text-gray-600">Dismissed</p>
          <p className="mt-1 text-2xl font-semibold text-gray-900">
            {dismissed.length}
          </p>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="font-semibold text-gray-900">
          Pending Evaluations
        </h3>

        {pending.length === 0 ? (
          <p className="rounded-lg border border-dashed border-gray-300 p-5 text-sm text-gray-500">
            There are no pending agent evaluations for this operation.
          </p>
        ) : (
          pending.map((interaction) => {
            const form = ratings[interaction.id] || emptyRatings();
            const isProcessing = processingId === interaction.id;

            const agentName =
              interaction.agentCompany?.companyName ||
              interaction.agent?.name ||
              "Unknown Agent";

            const agentCode =
              interaction.agentCompany?.companyCode ||
              interaction.agentCompany?.code ||
              "";

            const serviceType =
              interaction.service?.serviceType ||
              interaction.service?.type ||
              "—";

            return (
              <div
                key={interaction.id}
                className="rounded-xl border border-amber-200 bg-amber-50/30 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-gray-900">
                      {agentName}
                    </p>

                    {agentCode && (
                      <p className="text-xs text-gray-500">
                        {agentCode}
                      </p>
                    )}

                    <p className="mt-1 text-sm text-gray-600">
                      {interactionLabel(interaction.interactionType)}
                      {" · "}
                      {serviceType}
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      Recorded: {formatDate(interaction.interactionDate)}
                    </p>
                  </div>

                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-800">
                    Pending
                  </span>
                </div>

                {interaction.notes && (
                  <div className="mt-3 rounded-lg bg-white p-3 text-sm text-gray-700">
                    <span className="font-medium">Interaction notes: </span>
                    {interaction.notes}
                  </div>
                )}

                <div className="mt-5">
                  <h4 className="mb-3 text-sm font-semibold text-gray-800">
                    Evaluation Criteria
                  </h4>

                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {CRITERIA.map((criterion) => (
                      <label
                        key={criterion.key}
                        className="block text-sm font-medium text-gray-700"
                      >
                        {criterion.label}

                        <select
                          value={form[criterion.key]}
                          onChange={(event) =>
                            updateRating(
                              interaction.id,
                              criterion.key,
                              event.target.value
                            )
                          }
                          disabled={isProcessing}
                          className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="">Select rating</option>
                          {RATING_OPTIONS.map((option) => (
                            <option
                              key={option.value}
                              value={option.value}
                            >
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </div>

                  <label className="mt-4 block text-sm font-medium text-gray-700">
                    Evaluation Comments (Optional)
                    <textarea
                      rows={3}
                      value={form.comments}
                      onChange={(event) =>
                        updateRating(
                          interaction.id,
                          "comments",
                          event.target.value
                        )
                      }
                      disabled={isProcessing}
                      placeholder="Add comments about the agent's performance..."
                      className="mt-1 block w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                <div className="mt-4 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      processInteraction(interaction, "DISMISS")
                    }
                    disabled={isProcessing}
                    className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                  >
                    Dismiss
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      processInteraction(interaction, "EVALUATE")
                    }
                    disabled={isProcessing}
                    className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {isProcessing ? "Processing..." : "Submit Evaluation"}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="space-y-3">
        <h3 className="font-semibold text-gray-900">
          Evaluation History
        </h3>

        {evaluated.length === 0 ? (
          <p className="text-sm text-gray-500">
            No evaluations have been recorded for this operation yet.
          </p>
        ) : (
          evaluated.map((interaction) => {
            const evaluation = interaction.evaluation;
            const average = averageRating(evaluation);

            return (
              <div
                key={interaction.id}
                className="rounded-lg border border-gray-200 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-gray-900">
                      {interaction.agentCompany?.companyName || "Unknown Agent"}
                    </p>
                    <p className="mt-1 text-sm text-gray-500">
                      {interactionLabel(interaction.interactionType)}
                      {" · "}
                      {formatDate(interaction.interactionDate)}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-800">
                      Evaluated
                    </span>

                    {average !== null && (
                      <p className="mt-2 text-sm font-semibold text-gray-800">
                        Average: {average} / 5
                      </p>
                    )}
                  </div>
                </div>

                {evaluation?.comments && (
                  <p className="mt-3 text-sm text-gray-600">
                    {evaluation.comments}
                  </p>
                )}
              </div>
            );
          })
        )}

        {dismissed.length > 0 && (
          <details className="rounded-lg border border-gray-200 p-4">
            <summary className="cursor-pointer text-sm font-medium text-gray-700">
              Dismissed Interactions ({dismissed.length})
            </summary>

            <div className="mt-3 space-y-3">
              {dismissed.map((interaction) => (
                <div
                  key={interaction.id}
                  className="border-t border-gray-100 pt-3"
                >
                  <p className="text-sm font-medium text-gray-800">
                    {interaction.agentCompany?.companyName || "Unknown Agent"}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    {interactionLabel(interaction.interactionType)}
                    {" · "}
                    {formatDate(interaction.interactionDate)}
                  </p>
                </div>
              ))}
            </div>
          </details>
        )}
      </div>
    </section>
  );
}
