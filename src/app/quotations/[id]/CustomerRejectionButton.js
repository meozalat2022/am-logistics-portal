
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CustomerRejectionButton({ quotationId }) {
    const router = useRouter();

    const [isOpen, setIsOpen] = useState(false);
    const [rejectedByName, setRejectedByName] = useState("");
    const [rejectedByEmail, setRejectedByEmail] = useState("");
    const [rejectionReason, setRejectionReason] = useState("");
    const [rejectionDate, setRejectionDate] = useState(
        new Date().toISOString().slice(0, 10)
    );
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");

        if (!rejectedByName.trim() || !rejectionReason.trim()) {
            setError("Customer representative and rejection reason are required.");
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(
                `/api/quotations/${quotationId}/reject`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        rejectedByName,
                        rejectedByEmail,
                        rejectionReason,
                        rejectionDate: rejectionDate
                            ? new Date(
                                  `${rejectionDate}T12:00:00`
                              ).toISOString()
                            : undefined,
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to record customer rejection."
                );
            }

            setIsOpen(false);
            router.refresh();
        } catch (err) {
            setError(err.message || "Something went wrong.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <>
            <button
                type="button"
                onClick={() => {
                    setError("");
                    setIsOpen(true);
                }}
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100"
            >
                Record Customer Rejection
            </button>

            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
                    <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
                        <h2 className="text-lg font-bold text-[#062F5B]">
                            Record Customer Rejection
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                            Record the customer's decision and the reason
                            provided.
                        </p>

                        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                            <div>
                                <label className="mb-1 block text-sm font-medium text-slate-700">
                                    Customer Representative *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={rejectedByName}
                                    onChange={(e) =>
                                        setRejectedByName(e.target.value)
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#062F5B]"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-sm font-medium text-slate-700">
                                    Customer Email
                                </label>
                                <input
                                    type="email"
                                    value={rejectedByEmail}
                                    onChange={(e) =>
                                        setRejectedByEmail(e.target.value)
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#062F5B]"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-sm font-medium text-slate-700">
                                    Rejection Date *
                                </label>
                                <input
                                    type="date"
                                    required
                                    value={rejectionDate}
                                    max={new Date().toISOString().slice(0, 10)}
                                    onChange={(e) =>
                                        setRejectionDate(e.target.value)
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#062F5B]"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-sm font-medium text-slate-700">
                                    Rejection Reason *
                                </label>
                                <textarea
                                    required
                                    rows={4}
                                    value={rejectionReason}
                                    onChange={(e) =>
                                        setRejectionReason(e.target.value)
                                    }
                                    placeholder="Enter the reason provided by the customer..."
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#062F5B]"
                                />
                            </div>

                            {error && (
                                <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                                    {error}
                                </div>
                            )}

                            <div className="flex justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    disabled={loading}
                                    onClick={() => setIsOpen(false)}
                                    className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                                >
                                    Cancel
                                </button>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                                >
                                    {loading
                                        ? "Recording..."
                                        : "Confirm Rejection"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
