
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

const directoryTypes = {
  agents: "AGENT",
  "shipping-lines": "SHIPPING_LINE",
  "inland-contractors": "INLAND_CONTRACTOR",
  "customs-clearance-agents": "CUSTOMS_CLEARANCE_AGENT",
  carriers: "CARRIER",
};

function prepareContacts(contacts) {
  if (!Array.isArray(contacts)) return null;

  const prepared = contacts.map((contact) => ({
    fullName:
      typeof contact.fullName === "string"
        ? contact.fullName.trim()
        : "",
    jobTitle: contact.jobTitle?.trim() || null,
    department: contact.department?.trim() || null,
    email: contact.email?.trim().toLowerCase() || null,
    phone: contact.phone?.trim() || null,
    mobile: contact.mobile?.trim() || null,
    whatsapp: contact.whatsapp?.trim() || null,
    notes: contact.notes?.trim() || null,
    isPrimary: Boolean(contact.isPrimary),
  }));

  if (prepared.some((contact) => !contact.fullName)) {
    return { error: "Every contact must have a full name" };
  }

  const primaryCount = prepared.filter(
    (contact) => contact.isPrimary
  ).length;

  if (primaryCount > 1) {
    return { error: "Only one primary contact is allowed" };
  }

  if (prepared.length > 0 && primaryCount === 0) {
    prepared[0].isPrimary = true;
  }

  return prepared;
}

export async function GET(request, { params }) {
  request.headers.get("cookie");

  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!allowedRoles.includes(session.user.role)) {
      return NextResponse.json(
        { message: "You do not have permission to view this directory" },
        { status: 403 }
      );
    }

    const { type } = await params;
    const companyType = directoryTypes[type];

    if (!companyType) {
      return NextResponse.json(
        { message: "Invalid company directory" },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim();
    const status = searchParams.get("status");

    const companies = await prisma.company.findMany({
      where: {
        companyTypes: { has: companyType },
        ...(status === "active" ? { isActive: true } : {}),
        ...(status === "inactive" ? { isActive: false } : {}),
        ...(search
          ? {
              OR: [
                {
                  companyName: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
                {
                  companyCode: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
                {
                  contacts: {
                    some: {
                      OR: [
                        {
                          fullName: {
                            contains: search,
                            mode: "insensitive",
                          },
                        },
                        {
                          email: {
                            contains: search,
                            mode: "insensitive",
                          },
                        },
                      ],
                    },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        contacts: {
          where: { isActive: true },
          orderBy: [
            { isPrimary: "desc" },
            { fullName: "asc" },
          ],
        },
        _count: {
          select: {
            operations: true,
            agentEvaluations: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ companies });
  } catch (error) {
    console.error("GET company directory error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve companies" },
      { status: 500 }
    );
  }
}

export async function POST(request, { params }) {
  request.headers.get("cookie");

  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    if (!allowedRoles.includes(session.user.role)) {
      return NextResponse.json(
        { message: "You do not have permission to manage this directory" },
        { status: 403 }
      );
    }

    const { type } = await params;
    const companyType = directoryTypes[type];

    if (!companyType) {
      return NextResponse.json(
        { message: "Invalid company directory" },
        { status: 400 }
      );
    }

    const body = await request.json();

    let contacts = [];

    if (body.contacts !== undefined) {
      if (!Array.isArray(body.contacts)) {
        return NextResponse.json(
          { message: "Contacts must be an array" },
          { status: 400 }
        );
      }

      const preparedContacts = prepareContacts(body.contacts);

      if (preparedContacts?.error) {
        return NextResponse.json(
          { message: preparedContacts.error },
          { status: 400 }
        );
      }

      contacts = preparedContacts;
    }

    const companyId =
      typeof body.companyId === "string"
        ? body.companyId.trim()
        : "";

    let company;

    if (companyId) {
      const existingCompany = await prisma.company.findUnique({
        where: { id: companyId },
      });

      if (!existingCompany) {
        return NextResponse.json(
          { message: "Company not found" },
          { status: 404 }
        );
      }

      if (!existingCompany.isActive) {
        return NextResponse.json(
          { message: "Cannot add a classification to an inactive company" },
          { status: 400 }
        );
      }

      if (existingCompany.companyTypes.includes(companyType)) {
        return NextResponse.json(
          { message: "Company already belongs to this directory" },
          { status: 409 }
        );
      }

      company = await prisma.company.update({
        where: { id: companyId },
        data: {
          companyTypes: [
            ...existingCompany.companyTypes,
            companyType,
          ],
          ...(contacts.length > 0
            ? {
                contacts: {
                  create: contacts,
                },
              }
            : {}),
        },
        include: {
          contacts: true,
        },
      });

      return NextResponse.json(
        {
          message: "Company classification added successfully",
          company,
        },
        { status: 200 }
      );
    }

    const companyName =
      typeof body.companyName === "string"
        ? body.companyName.trim()
        : "";

    if (!companyName) {
      return NextResponse.json(
        { message: "Company name is required" },
        { status: 400 }
      );
    }

    company = await prisma.company.create({
      data: {
        companyTypes: [companyType],
        companyName,
        address: body.address?.trim() || null,
        country: body.country?.trim() || null,
        taxNumber: body.taxNumber?.trim() || null,
        website: body.website?.trim() || null,
        notes: body.notes?.trim() || null,
        ...(contacts.length > 0
          ? {
              contacts: {
                create: contacts,
              },
            }
          : {}),
      },
      include: {
        contacts: true,
      },
    });

    return NextResponse.json(
      {
        message: "Company created successfully",
        company,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST company directory error:", error);

    return NextResponse.json(
      { message: "Unable to save company" },
      { status: 500 }
    );
  }
}
