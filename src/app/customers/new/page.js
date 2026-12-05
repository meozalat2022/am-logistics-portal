
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import NewCustomerClient from "./NewCustomerClient";

export const instant = false;

export default async function NewCustomerPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  const allowedRoles = [
    "SUPER_ADMIN",
    "OPERATIONS_MANAGER",
    "OPERATIONS_SPECIALIST",
    "SALES_EXECUTIVE",
  ];

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/customers");
  }

  return <NewCustomerClient />;
}
