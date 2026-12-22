import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import FinancialTrackingClient from "@/components/FinancialTrackingClient";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
  "FINANCE",
];

async function FinancialTrackingContent() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/dashboard");
  }

  return <FinancialTrackingClient />;
}

export default function FinancialTrackingPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-sm text-gray-500">
          Loading Financial Tracking...
        </div>
      }
    >
      <FinancialTrackingContent />
    </Suspense>
  );
}