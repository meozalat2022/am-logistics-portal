
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import RFQDetailsClient from "@/components/RFQDetailsClient";

export const instant = false;

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
  "SALES_EXECUTIVE",
];

export default async function RFQDetailsPage({ params }) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/dashboard");
  }

  const { rfqId } = await params;

  return (
    <RFQDetailsClient
      rfqId={rfqId}
      userRole={session.user.role}
    />
  );
}
