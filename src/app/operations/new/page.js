
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import NewOperationClient from "@/components/NewOperationClient";

export const instant = false;

export default async function NewOperationPage() {
  const session = await getServerSession(authOptions);

  if (!session) {
    redirect("/login");
  }

  return <NewOperationClient />;
}
