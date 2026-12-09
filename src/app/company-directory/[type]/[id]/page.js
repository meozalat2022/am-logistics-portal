
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import CompanyProfileClient from "./CompanyProfileClient";

export const instant = false;

const directoryTypes = [
  "agents",
  "shipping-lines",
  "inland-contractors",
  "customs-clearance-agents",
  "carriers",
];

export default async function CompanyProfilePage({ params }) {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  const allowedRoles = ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"];

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/");
  }

  const { type, id } = await params;

  if (!directoryTypes.includes(type) || !id) {
    notFound();
  }

  return <CompanyProfileClient type={type} companyId={id} />;
}
