"use client";

export default function PrintQuotationButton() {
    function handlePrint() {
        window.print();
    }

    return (
        <div className="print:hidden flex justify-end gap-3 mb-6">
            <button
                type="button"
                onClick={handlePrint}
                className="rounded-lg bg-[#123B5D] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0D2F4B] transition"
            >
                Download PDF
            </button>

            <button
                type="button"
                onClick={() => window.history.back()}
                className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition"
            >
                Back
            </button>
        </div>
    );
}