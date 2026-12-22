
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import CustomerDetailsClient from "./CustomerDetailsClient";

export const instant = false;

export default async function CustomerDetailsPage({ params }) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  const { id } = await params;

  return (
    <CustomerDetailsClient
      customerId={id}
      userRole={session.user.role}
    />
  );
}
