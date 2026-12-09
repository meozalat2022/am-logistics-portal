
import { redirect, notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import CompanyDirectoryClient from "./CompanyDirectoryClient";
export const instant = false;

const directoryConfig = {
  agents: {
    title: "Agents",
    description: "Manage overseas freight agents and forwarding partners.",
    type: "agents",
  },
  "shipping-lines": {
    title: "Shipping Lines",
    description: "Manage ocean freight providers and shipping lines.",
    type: "shipping-lines",
  },
  "inland-contractors": {
    title: "Inland Contractors",
    description: "Manage inland transportation and trucking providers.",
    type: "inland-contractors",
  },
  "customs-clearance-agents": {
    title: "Customs Clearance Agents",
    description: "Manage customs brokers and clearance providers.",
    type: "customs-clearance-agents",
  },
  carriers: {
    title: "Carriers",
    description: "Manage airlines and other transport providers.",
    type: "carriers",
  },
};

export default async function CompanyDirectoryPage({ params }) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  const allowedRoles = ["SUPER_ADMIN", "OPERATIONS_SPECIALIST"];

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/");
  }

  const { type } = await params;
  const config = directoryConfig[type];

  if (!config) {
    notFound();
  }

  return (
    <CompanyDirectoryClient
      config={config}
      userRole={session.user.role}
    />
  );
}
