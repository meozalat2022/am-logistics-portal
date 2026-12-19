
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function SubmitForApprovalButton({ quotationId }) {
    const router = useRouter();

    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    async function handleSubmit() {
        if (submitting) return;

        const confirmed = window.confirm(
            "Submit this quotation for approval?"
        );

        if (!confirmed) return;

        setSubmitting(true);
        setMessage("");
        setError("");

        try {
            const response = await fetch(
                `/api/quotations/${quotationId}/submit`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.error || "Unable to submit this quotation."
                );
            }

            const resultMessage =
                data.message ||
                data.warning ||
                "Submission processed successfully.";

            setMessage(resultMessage);

            router.refresh();
        } catch (err) {
            setError(err.message || "Something went wrong.");
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="flex flex-col items-start gap-2">
            <button
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-lg bg-[#062F5B] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#F97808] disabled:cursor-not-allowed disabled:opacity-50"
            >
                {submitting ? "Submitting..." : "Submit for Approval"}
            </button>

            {message && (
                <p className="max-w-md text-sm text-amber-700">
                    {message}
                </p>
            )}

            {error && (
                <p className="max-w-md text-sm text-red-600">
                    {error}
                </p>
            )}
        </div>
    );
}
