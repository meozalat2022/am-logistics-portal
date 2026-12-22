
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import OperationFinancialClient from "@/components/OperationFinancialClient";

export const instant = false;

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
  "FINANCE",
];

export default async function OperationFinancialPage({ params }) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/dashboard");
  }

  const { operationId } = await params;

  return (
    <OperationFinancialClient
      operationId={operationId}
      userRole={session.user.role}
    />
  );
}
