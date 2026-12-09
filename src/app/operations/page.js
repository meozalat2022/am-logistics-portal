
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import OperationsClient from "@/components/OperationsClient";

export const instant = false;

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

export default async function OperationsPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/dashboard");
  }

  return <OperationsClient />;
}
