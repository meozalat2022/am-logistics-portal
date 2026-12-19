
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import QuotationsClient from "./QuotationsClient";

export const instant = false;

const allowedRoles = [
  "SUPER_ADMIN",
  "SALES_EXECUTIVE",
  "OPERATIONS_SPECIALIST",
  "FINANCE",
];

export default async function QuotationsPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/");
  }

  return <QuotationsClient />;
}
