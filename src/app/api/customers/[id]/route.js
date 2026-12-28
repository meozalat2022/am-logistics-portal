
import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
  "SALES_EXECUTIVE",
];

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

async function authorizeCustomerAccess() {
  const { user, response } = await requireApiUser();

  if (response) {
    return {
      authorized: false,
      response,
    };
  }

  if (!allowedRoles.includes(user.role)) {
    return {
      authorized: false,
      response: NextResponse.json(
        {
          message:
            "You do not have permission to access customer records",
        },
        { status: 403 }
      ),
    };
  }

  return { authorized: true, user };
}

function customerAccessWhere(id, user) {
  return {
    id,
    companyTypes: { has: "CUSTOMER" },
    ...(user.role === "SALES_EXECUTIVE"
      ? {
          salesExecutiveAssignments: {
            some: {
              salesExecutiveId: user.id,
              unassignedAt: null,
            },
          },
        }
      : {}),
  };
}

const operationHistoryInclude = {
  orderBy: { createdAt: "desc" },
  include: {
    services: {
      where: { isArchived: false },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        serviceType: true,
        transportMode: true,
        status: true,
        origin: true,
        destination: true,
        etd: true,
        eta: true,
        createdAt: true,
      },
    },
  },
};

// GET: Retrieve customer details
export async function GET(request, { params }) {
  await connection();

  try {
    const auth = await authorizeCustomerAccess();

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;

    const customer = await prisma.company.findFirst({
      where: customerAccessWhere(id, auth.user),
      include: {
        contacts: {
          orderBy: [
            { isPrimary: "desc" },
            { fullName: "asc" },
          ],
        },
        operations: operationHistoryInclude,
        _count: {
          select: { operations: true },
        },
      },
    });

    if (!customer) {
      return NextResponse.json(
        { message: "Customer not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ customer });
  } catch (error) {
    console.error("GET customer details error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve customer details" },
      { status: 500 }
    );
  }
}

// PUT: Update customer and contact information
export async function PUT(request, { params }) {
  await connection();

  try {
    const auth = await authorizeCustomerAccess();

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;
    const body = await request.json();

    const companyName = clean(body.companyName);

    if (!companyName) {
      return NextResponse.json(
        { message: "Company name is required" },
        { status: 400 }
      );
    }

    if (!Array.isArray(body.contacts)) {
      return NextResponse.json(
        { message: "Contacts must be provided as an array" },
        { status: 400 }
      );
    }

    const contacts = body.contacts.map((contact) => {
      const item =
        contact && typeof contact === "object" ? contact : {};

      return {
        id: clean(item.id) || null,
        fullName: clean(item.fullName),
        jobTitle: clean(item.jobTitle),
        department: clean(item.department) || null,
        email: clean(item.email).toLowerCase(),
        phone: clean(item.phone) || null,
        mobile: clean(item.mobile),
        whatsapp: clean(item.whatsapp) || null,
        notes: clean(item.notes) || null,
        isActive: item.isActive !== false,
        isPrimary: Boolean(item.isPrimary),
      };
    });

    // Validate mandatory fields for active contacts.
    for (let i = 0; i < contacts.length; i++) {
      const contact = contacts[i];
      const contactNumber = i + 1;

      if (!contact.fullName) {
        return NextResponse.json(
          {
            message: `Contact Person ${contactNumber}: Full Name is required.`,
          },
          { status: 400 }
        );
      }

      if (contact.isActive && !contact.jobTitle) {
        return NextResponse.json(
          {
            message: `Contact Person ${contactNumber}: Job Title is required.`,
          },
          { status: 400 }
        );
      }

      if (contact.isActive && !contact.email) {
        return NextResponse.json(
          {
            message: `Contact Person ${contactNumber}: Email is required.`,
          },
          { status: 400 }
        );
      }

      if (
        contact.isActive &&
        !emailPattern.test(contact.email)
      ) {
        return NextResponse.json(
          {
            message: `Contact Person ${contactNumber}: Please enter a valid email address.`,
          },
          { status: 400 }
        );
      }

      if (contact.isActive && !contact.mobile) {
        return NextResponse.json(
          {
            message: `Contact Person ${contactNumber}: Mobile Number is required.`,
          },
          { status: 400 }
        );
      }
    }

    const activeContacts = contacts.filter(
      (contact) => contact.isActive
    );

    if (activeContacts.length === 0) {
      return NextResponse.json(
        { message: "At least one active contact is required" },
        { status: 400 }
      );
    }

    const primaryContacts = activeContacts.filter(
      (contact) => contact.isPrimary
    );

    if (primaryContacts.length > 1) {
      return NextResponse.json(
        { message: "Only one active primary contact is allowed" },
        { status: 400 }
      );
    }

    if (primaryContacts.length === 0) {
      activeContacts[0].isPrimary = true;
    }

    contacts.forEach((contact) => {
      if (!contact.isActive) {
        contact.isPrimary = false;
      }
    });

    const existingCustomer = await prisma.company.findFirst({
      where: customerAccessWhere(id, auth.user),
      include: { contacts: true },
    });

    if (!existingCustomer) {
      return NextResponse.json(
        { message: "Customer not found" },
        { status: 404 }
      );
    }

    const existingContactIds = new Set(
      existingCustomer.contacts.map((contact) => contact.id)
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
          message:
            "One or more contacts do not belong to this customer",
        },
        { status: 400 }
      );
    }

    const customer = await prisma.$transaction(async (tx) => {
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

      // Deactivate contacts omitted from the submitted list.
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

      // Update existing contacts or create new ones.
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

      return tx.company.findUnique({
        where: { id },
        include: {
          contacts: {
            orderBy: [
              { isPrimary: "desc" },
              { fullName: "asc" },
            ],
          },
          operations: operationHistoryInclude,
          _count: {
            select: { operations: true },
          },
        },
      });
    });

    return NextResponse.json({
      message: "Customer updated successfully",
      customer,
    });
  } catch (error) {
    console.error("PUT customer error:", error);

    return NextResponse.json(
      { message: "Unable to update customer" },
      { status: 500 }
    );
  }
}

// PATCH: Activate or deactivate a customer
export async function PATCH(request, { params }) {
  await connection();

  try {
    const auth = await authorizeCustomerAccess();

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;
    const body = await request.json();

    if (typeof body.isActive !== "boolean") {
      return NextResponse.json(
        { message: "A valid customer status is required" },
        { status: 400 }
      );
    }

    const existingCustomer = await prisma.company.findFirst({
      where: customerAccessWhere(id, auth.user),
      select: { id: true },
    });

    if (!existingCustomer) {
      return NextResponse.json(
        { message: "Customer not found" },
        { status: 404 }
      );
    }

    const customer = await prisma.company.update({
      where: { id },
      data: { isActive: body.isActive },
    });

    return NextResponse.json({
      message: body.isActive
        ? "Customer activated successfully"
        : "Customer deactivated successfully",
      customer,
    });
  } catch (error) {
    console.error("PATCH customer status error:", error);

    return NextResponse.json(
      { message: "Unable to change customer status" },
      { status: 500 }
    );
  }
}
