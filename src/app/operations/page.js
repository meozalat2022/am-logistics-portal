
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import OperationsClient from "@/components/OperationsClient";

export const instant = false;

export default async function OperationsPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  return (
    <OperationsClient />
  );
}
