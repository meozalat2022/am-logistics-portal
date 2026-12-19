
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function CustomerAcceptanceButton({ quotationId }) {
    const router = useRouter();

    const [isOpen, setIsOpen] = useState(false);
    const [acceptedByName, setAcceptedByName] = useState("");
    const [acceptedByEmail, setAcceptedByEmail] = useState("");
    const [acceptanceDate, setAcceptanceDate] = useState(
        new Date().toISOString().slice(0, 10)
    );
    const [acceptanceMethod, setAcceptanceMethod] = useState("EMAIL");
    const [acceptanceReference, setAcceptanceReference] = useState("");
    const [acceptanceNotes, setAcceptanceNotes] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    async function handleSubmit(event) {
        event.preventDefault();
        setError("");

        if (!acceptedByName.trim() || !acceptanceMethod || !acceptanceDate) {
            setError(
                "Customer representative, acceptance date, and method are required."
            );
            return;
        }

        setLoading(true);

        try {
            const response = await fetch(
                `/api/quotations/${quotationId}/accept`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                        acceptedByName: acceptedByName.trim(),
                        acceptedByEmail: acceptedByEmail.trim(),
                        acceptanceDate: new Date(
                            `${acceptanceDate}T12:00:00`
                        ).toISOString(),
                        acceptanceMethod,
                        acceptanceReference:
                            acceptanceReference.trim(),
                        acceptanceNotes: acceptanceNotes.trim(),
                    }),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(
                    data.message || "Unable to record customer acceptance."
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
                className="rounded-lg border border-green-200 bg-green-50 px-4 py-2 text-sm font-semibold text-green-700 transition hover:bg-green-100"
            >
                Record Customer Acceptance
            </button>

            {isOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
                    <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
                        <h2 className="text-lg font-bold text-[#062F5B]">
                            Record Customer Acceptance
                        </h2>

                        <p className="mt-1 text-sm text-slate-500">
                            Record the customer's formal acceptance of this
                            quotation.
                        </p>

                        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                            <div>
                                <label className="mb-1 block text-sm font-medium text-slate-700">
                                    Customer Representative *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={acceptedByName}
                                    onChange={(e) =>
                                        setAcceptedByName(e.target.value)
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
                                    value={acceptedByEmail}
                                    onChange={(e) =>
                                        setAcceptedByEmail(e.target.value)
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#062F5B]"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-sm font-medium text-slate-700">
                                    Acceptance Date *
                                </label>
                                <input
                                    type="date"
                                    required
                                    value={acceptanceDate}
                                    max={new Date().toISOString().slice(0, 10)}
                                    onChange={(e) =>
                                        setAcceptanceDate(e.target.value)
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#062F5B]"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-sm font-medium text-slate-700">
                                    Acceptance Method *
                                </label>
                                <select
                                    required
                                    value={acceptanceMethod}
                                    onChange={(e) =>
                                        setAcceptanceMethod(e.target.value)
                                    }
                                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#062F5B]"
                                >
                                    <option value="EMAIL">Email</option>
                                    <option value="SIGNED_DOCUMENT">
                                        Signed Document
                                    </option>
                                    <option value="CUSTOMER_PORTAL">
                                        Customer Portal
                                    </option>
                                    <option value="WHATSAPP">WhatsApp</option>
                                    <option value="OTHER">Other</option>
                                </select>
                            </div>

                            <div>
                                <label className="mb-1 block text-sm font-medium text-slate-700">
                                    Acceptance Reference
                                </label>
                                <input
                                    type="text"
                                    value={acceptanceReference}
                                    onChange={(e) =>
                                        setAcceptanceReference(e.target.value)
                                    }
                                    placeholder="Email subject, document reference, etc."
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#062F5B]"
                                />
                            </div>

                            <div>
                                <label className="mb-1 block text-sm font-medium text-slate-700">
                                    Notes
                                </label>
                                <textarea
                                    rows={3}
                                    value={acceptanceNotes}
                                    onChange={(e) =>
                                        setAcceptanceNotes(e.target.value)
                                    }
                                    placeholder="Additional acceptance details..."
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
                                    className="rounded-lg bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 disabled:opacity-50"
                                >
                                    {loading
                                        ? "Recording..."
                                        : "Confirm Acceptance"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
