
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

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

function prepareContacts(contacts) {
  if (!Array.isArray(contacts)) {
    return { error: "Contacts must be provided as an array" };
  }

  const prepared = contacts.map((contact) => ({
    id: clean(contact.id) || null,
    fullName: clean(contact.fullName),
    jobTitle: clean(contact.jobTitle) || null,
    department: clean(contact.department) || null,
    email: clean(contact.email).toLowerCase() || null,
    phone: clean(contact.phone) || null,
    mobile: clean(contact.mobile) || null,
    whatsapp: clean(contact.whatsapp) || null,
    notes: clean(contact.notes) || null,
    isActive: contact.isActive !== false,
    isPrimary: Boolean(contact.isPrimary),
  }));

  if (prepared.some((contact) => !contact.fullName)) {
    return { error: "Every contact must have a full name" };
  }

  const activeContacts = prepared.filter(
    (contact) => contact.isActive
  );

  const primaryContacts = activeContacts.filter(
    (contact) => contact.isPrimary
  );

  if (primaryContacts.length > 1) {
    return {
      error: "Only one active primary contact is allowed",
    };
  }

  if (primaryContacts.length === 0 && activeContacts.length > 0) {
    activeContacts[0].isPrimary = true;
  }

  prepared.forEach((contact) => {
    if (!contact.isActive) {
      contact.isPrimary = false;
    }
  });

  return prepared;
}

async function authorize() {
  const session = await getServerSession(authOptions);

  if (!session?.user) {
    return {
      authorized: false,
      response: NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      ),
    };
  }

  if (!allowedRoles.includes(session.user.role)) {
    return {
      authorized: false,
      response: NextResponse.json(
        { message: "You do not have permission to manage this directory" },
        { status: 403 }
      ),
    };
  }

  return { authorized: true };
}

// GET: Retrieve an individual company profile
export async function GET(request, { params }) {
  request.headers.get("cookie");

  try {
    const auth = await authorize();

    if (!auth.authorized) {
      return auth.response;
    }

    const { type, id } = await params;
    const companyType = directoryTypes[type];

    if (!companyType) {
      return NextResponse.json(
        { message: "Invalid company directory" },
        { status: 400 }
      );
    }

    const company = await prisma.company.findFirst({
      where: {
        id,
        companyTypes: { has: companyType },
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
    });

    if (!company) {
      return NextResponse.json(
        { message: "Company not found in this directory" },
        { status: 404 }
      );
    }

    return NextResponse.json({ company });
  } catch (error) {
    console.error("GET company directory profile error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve company profile" },
      { status: 500 }
    );
  }
}

// PUT: Update company and its contacts
export async function PUT(request, { params }) {
  request.headers.get("cookie");

  try {
    const auth = await authorize();

    if (!auth.authorized) {
      return auth.response;
    }

    const { type, id } = await params;
    const companyType = directoryTypes[type];

    if (!companyType) {
      return NextResponse.json(
        { message: "Invalid company directory" },
        { status: 400 }
      );
    }

    const existingCompany = await prisma.company.findFirst({
      where: {
        id,
        companyTypes: { has: companyType },
      },
      include: { contacts: true },
    });

    if (!existingCompany) {
      return NextResponse.json(
        { message: "Company not found in this directory" },
        { status: 404 }
      );
    }

    const body = await request.json();
    const companyName = clean(body.companyName);

    if (!companyName) {
      return NextResponse.json(
        { message: "Company name is required" },
        { status: 400 }
      );
    }

    let contacts;

    if (body.contacts !== undefined) {
      contacts = prepareContacts(body.contacts);

      if (contacts.error) {
        return NextResponse.json(
          { message: contacts.error },
          { status: 400 }
        );
      }

      const existingContactIds = new Set(
        existingCompany.contacts.map((contact) => contact.id)
      );

      const submittedIds = contacts
        .map((contact) => contact.id)
        .filter(Boolean);

      if (new Set(submittedIds).size !== submittedIds.length) {
        return NextResponse.json(
          { message: "Duplicate contact IDs are not allowed" },
          { status: 400 }
        );
      }

      if (
        submittedIds.some(
          (contactId) => !existingContactIds.has(contactId)
        )
      ) {
        return NextResponse.json(
          {
            message: "One or more contacts do not belong to this company",
          },
          { status: 400 }
        );
      }
    }

    const company = await prisma.$transaction(async (tx) => {
      await tx.company.update({
        where: { id },
        data: {
          companyName,
          address: clean(body.address) || null,
          country: clean(body.country) || null,
          taxNumber: clean(body.taxNumber) || null,
          website: clean(body.website) || null,
          notes: clean(body.notes) || null,
          ...(typeof body.isActive === "boolean"
            ? { isActive: body.isActive }
            : {}),
        },
      });

      if (contacts !== undefined) {
        const submittedIds = contacts
          .map((contact) => contact.id)
          .filter(Boolean);

        await tx.companyContact.updateMany({
          where: {
            companyId: id,
            isActive: true,
            ...(submittedIds.length > 0
              ? { id: { notIn: submittedIds } }
              : {}),
          },
          data: {
            isActive: false,
            isPrimary: false,
          },
        });

        for (const contact of contacts) {
          const { id: contactId, ...contactData } = contact;

          if (contactId) {
            await tx.companyContact.update({
              where: { id: contactId },
              data: contactData,
            });
          } else {
            await tx.companyContact.create({
              data: {
                ...contactData,
                companyId: id,
              },
            });
          }
        }
      }

      return tx.company.findUnique({
        where: { id },
        include: {
          contacts: {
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
      });
    });

    return NextResponse.json({
      message: "Company updated successfully",
      company,
    });
  } catch (error) {
    console.error("PUT company directory error:", error);

    return NextResponse.json(
      { message: "Unable to update company" },
      { status: 500 }
    );
  }
}

// PATCH: Change company status or remove its directory classification
export async function PATCH(request, { params }) {
  request.headers.get("cookie");

  try {
    const auth = await authorize();

    if (!auth.authorized) {
      return auth.response;
    }

    const { type, id } = await params;
    const companyType = directoryTypes[type];

    if (!companyType) {
      return NextResponse.json(
        { message: "Invalid company directory" },
        { status: 400 }
      );
    }

    const body = await request.json();

    const hasStatusChange = typeof body.isActive === "boolean";
    const hasClassificationRemoval = body.removeClassification === true;

    if (!hasStatusChange && !hasClassificationRemoval) {
      return NextResponse.json(
        { message: "No valid update action provided" },
        { status: 400 }
      );
    }

    const existingCompany = await prisma.company.findFirst({
      where: {
        id,
        companyTypes: { has: companyType },
      },
      select: {
        id: true,
        companyTypes: true,
      },
    });

    if (!existingCompany) {
      return NextResponse.json(
        { message: "Company not found in this directory" },
        { status: 404 }
      );
    }

    const updatedTypes = hasClassificationRemoval
      ? existingCompany.companyTypes.filter(
          (item) => item !== companyType
        )
      : existingCompany.companyTypes;

    const company = await prisma.company.update({
      where: { id },
      data: {
        ...(hasStatusChange ? { isActive: body.isActive } : {}),
        ...(hasClassificationRemoval
          ? { companyTypes: updatedTypes }
          : {}),
      },
      include: {
        contacts: {
          orderBy: [
            { isPrimary: "desc" },
            { fullName: "asc" },
          ],
        },
      },
    });

    return NextResponse.json({
      message: hasClassificationRemoval
        ? "Company classification removed successfully"
        : body.isActive
          ? "Company activated successfully"
          : "Company deactivated successfully",
      company,
    });
  } catch (error) {
    console.error("PATCH company directory error:", error);

    return NextResponse.json(
      { message: "Unable to update company status" },
      { status: 500 }
    );
  }
}
