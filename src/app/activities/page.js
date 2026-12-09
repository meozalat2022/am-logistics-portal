
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import CRMActivitiesClient from "@/components/CRMActivitiesClient";

export const instant = false;

const allowedRoles = ["SUPER_ADMIN", "SALES_EXECUTIVE"];

export default async function CRMActivitiesPage() {
  const session = await getServerSession(authOptions);

  if (!session?.user) redirect("/login");

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/dashboard");
  }

  return <CRMActivitiesClient userRole={session.user.role} />;
}
