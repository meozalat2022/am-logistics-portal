
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ApprovalDecisionPanel({ quotationId }) {
    const router = useRouter();

    const [decision, setDecision] = useState("");
    const [comments, setComments] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    async function handleSubmit(nextDecision) {
        if (!nextDecision || submitting) return;

        if (nextDecision === "REJECTED" && !comments.trim()) {
            setError("A rejection reason is required.");
            return;
        }

        const confirmed = window.confirm(
            nextDecision === "APPROVED"
                ? "Are you sure you want to approve this quotation?"
                : "Are you sure you want to reject this quotation?"
        );

        if (!confirmed) return;

        setDecision(nextDecision);
        setSubmitting(true);
        setError("");

        try {
            const response = await fetch(
                `/api/quotations/${quotationId}/approve`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        decision: nextDecision,
                        comments: comments.trim(),
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Unable to process the approval decision."
                );
            }

            router.refresh();
        } catch (err) {
            setError(err.message || "Something went wrong.");
            setSubmitting(false);
        }
    }

    return (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 shadow-sm md:p-6">
            <div className="mb-5">
                <h2 className="font-bold text-slate-800">
                    Quotation Approval
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                    Review this quotation and record your approval decision.
                </p>
            </div>

            <div className="space-y-4">
                <div>
                    <label
                        htmlFor="approval-comments"
                        className="mb-2 block text-sm font-medium text-slate-700"
                    >
                        Comments
                        <span className="ml-1 text-xs font-normal text-slate-400">
                            (Required for rejection)
                        </span>
                    </label>

                    <textarea
                        id="approval-comments"
                        value={comments}
                        onChange={(event) => setComments(event.target.value)}
                        maxLength={2000}
                        rows={4}
                        placeholder="Enter your comments or rejection reason..."
                        disabled={submitting}
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#062F5B] focus:ring-1 focus:ring-[#062F5B] disabled:bg-slate-100"
                    />
                </div>

                {error && (
                    <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                        {error}
                    </p>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                    <button
                        type="button"
                        onClick={() => handleSubmit("REJECTED")}
                        disabled={submitting}
                        className="rounded-lg border border-red-300 bg-white px-5 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {submitting && decision === "REJECTED"
                            ? "Processing..."
                            : "Reject Quotation"}
                    </button>

                    <button
                        type="button"
                        onClick={() => handleSubmit("APPROVED")}
                        disabled={submitting}
                        className="rounded-lg bg-[#062F5B] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#F97808] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {submitting && decision === "APPROVED"
                            ? "Processing..."
                            : "Approve Quotation"}
                    </button>
                </div>
            </div>
        </section>
    );
}
