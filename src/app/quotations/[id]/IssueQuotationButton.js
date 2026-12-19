
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileCheck, Loader2 } from "lucide-react";

export default function IssueQuotationButton({ quotationId }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleIssue() {
    const confirmed = window.confirm(
      "Issue this quotation now? Once issued, its commercial content will be locked and an immutable snapshot will be created."
    );

    if (!confirmed) return;

    try {
      setLoading(true);
      setMessage("");
      setError("");

      const response = await fetch(
        `/api/quotations/${quotationId}/issue`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to issue quotation.");
      }

      setMessage(data.message || "Quotation issued successfully.");
      router.refresh();
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={handleIssue}
        disabled={loading}
        className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#F97808] px-5 py-3 text-sm font-semibold text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? (
          <Loader2 size={17} className="animate-spin" />
        ) : (
          <FileCheck size={17} />
        )}
        {loading ? "Issuing..." : "Issue Quotation"}
      </button>

      {message && (
        <p className="text-sm font-medium text-green-700">{message}</p>
      )}

      {error && (
        <p className="text-sm font-medium text-red-600">{error}</p>
      )}
    </div>
  );
}
