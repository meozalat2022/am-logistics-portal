
import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import EditCustomerClient from "./EditCustomerClient";

export const instant = false;

export default async function EditCustomerPage({ params }) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  const { id } = await params;

  return <EditCustomerClient customerId={id} />;
}
