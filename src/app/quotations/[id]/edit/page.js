
import { redirect, notFound } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import EditQuotationClient from "./EditQuotationClient";

export const instant = false;

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

export default async function EditQuotationPage({ params }) {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    redirect("/login");
  }

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/quotations");
  }

  const { id } = await params;

  if (!id) {
    notFound();
  }

  const quotation = await prisma.quotation.findUnique({
    where: { id },
    include: {
      company: {
        select: {
          id: true,
          companyCode: true,
          companyName: true,
          country: true,
          address: true,
        },
      },
      contact: {
        select: {
          id: true,
          fullName: true,
          email: true,
          mobile: true,
          jobTitle: true,
        },
      },
      items: {
        orderBy: {
          sortOrder: "asc",
        },
      },
    },
  });

  if (!quotation) {
    notFound();
  }

  if (quotation.status !== "DRAFT") {
    redirect(`/quotations/${quotation.id}`);
  }

  const contacts = await prisma.companyContact.findMany({
    where: {
      companyId: quotation.companyId,
      isActive: true,
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      mobile: true,
      jobTitle: true,
      isActive: true,
    },
    orderBy: {
      fullName: "asc",
    },
  });

  const initialData = {
    id: quotation.id,
    reference: quotation.reference,
    status: quotation.status,

    company: quotation.company,
    contact: quotation.contact,
    contacts,

    calculationCurrency: quotation.calculationCurrency,

    discountAmount: String(quotation.discountAmount),
    taxAmount: String(quotation.taxAmount),

    paymentTerms: quotation.paymentTerms || "",
    customerTerms: quotation.customerTerms || "",
    internalNotes: quotation.internalNotes || "",

    items: quotation.items.map((item) => ({
      serviceType: item.serviceType,
      transportMode: item.transportMode,
      description: item.description || "",
      origin: item.origin || "",
      destination: item.destination || "",
      quantity: String(item.quantity),
      currency: item.currency,
      unitCost: String(item.unitCost),
      unitSellingPrice: String(item.unitSellingPrice),
      exchangeRateToCalculationCurrency: String(
        item.exchangeRateToCalculationCurrency
      ),
      packageType: item.packageType || "",
      packageCount:
        item.packageCount === null ? "" : String(item.packageCount),
      grossWeightKg:
        item.grossWeightKg === null ? "" : String(item.grossWeightKg),
      volumeCbm:
        item.volumeCbm === null ? "" : String(item.volumeCbm),
      internalNotes: item.internalNotes || "",
    })),
  };

  return <EditQuotationClient initialData={initialData} />;
}
