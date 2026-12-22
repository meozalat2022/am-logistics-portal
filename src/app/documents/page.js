
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import DocumentsClient from "./DocumentsClient";

export const instant = false;

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
  "OPERATIONS_MANAGER",
  "SALES_EXECUTIVE",
  "FINANCE",
];

export default async function DocumentsPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/");
  }

  return <DocumentsClient userRole={session.user.role} />;
}
