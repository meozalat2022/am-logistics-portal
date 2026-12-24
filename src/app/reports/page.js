
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import ReportsClient from "@/components/ReportsClient";

const allowedRoles = [
  "SUPER_ADMIN",
  "SALES_EXECUTIVE",
  "OPERATIONS_SPECIALIST",
  "FINANCE",
];

async function ReportsContent() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/dashboard");
  }

  return <ReportsClient userRole={session.user.role} />;
}

export default function ReportsPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-center text-sm text-gray-500">
          Loading Reports...
        </div>
      }
    >
      <ReportsContent />
    </Suspense>
  );
}
