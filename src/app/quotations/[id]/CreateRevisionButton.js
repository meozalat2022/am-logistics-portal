
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GitBranch, Loader2 } from "lucide-react";

export default function CreateRevisionButton({ quotationId }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleCreateRevision() {
    const revisionReason = window.prompt(
      "Enter the reason for creating this quotation revision (optional):"
    );

    if (revisionReason === null) return;

    setLoading(true);
    setError("");

    try {
      const response = await fetch(
        `/api/quotations/${quotationId}/revisions`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ revisionReason }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to create quotation revision."
        );
      }

      router.push(`/quotations/${data.quotation.id}`);
      router.refresh();
    } catch (err) {
      setError(err.message || "An unexpected error occurred.");
      setLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleCreateRevision}
        disabled={loading}
        className="inline-flex items-center gap-2 rounded-lg border border-[#062F5B] bg-white px-4 py-2 text-sm font-semibold text-[#062F5B] transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? (
          <Loader2 size={16} className="animate-spin" />
        ) : (
          <GitBranch size={16} />
        )}
        {loading ? "Creating Revision..." : "Create Revision"}
      </button>

      {error && (
        <p className="mt-2 text-xs text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
