
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_MANAGER",
  "OPERATIONS_SPECIALIST",
  "SALES_EXECUTIVE",
];

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

// GET: Retrieve customer details
export async function GET(request, { params }) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user) {
      return NextResponse.json(
        { message: "Unauthorized" },
        { status: 401 }
      );
    }

    const { id } = await params;

    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        contacts: {
          orderBy: [
            { isPrimary: "desc" },
            { fullName: "asc" },
          ],
        },
        shipments: {
          select: {
            id: true,
            reference: true,
            mode: true,
            status: true,
            origin: true,
            destination: true,
            etd: true,
            eta: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
        _count: {
          select: { shipments: true },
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


export async function PUT(request, { params }) {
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
        { message: "You do not have permission to update customers" },
        { status: 403 }
      );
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

    const contacts = body.contacts.map((contact) => ({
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

    if (contacts.some((contact) => !contact.fullName)) {
      return NextResponse.json(
        { message: "Every contact must have a full name" },
        { status: 400 }
      );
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

    // Inactive contacts cannot be primary.
    contacts.forEach((contact) => {
      if (!contact.isActive) {
        contact.isPrimary = false;
      }
    });

    const existingCustomer = await prisma.customer.findUnique({
      where: { id },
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

    if (submittedIds.some((contactId) => !existingContactIds.has(contactId))) {
      return NextResponse.json(
        { message: "One or more contacts do not belong to this customer" },
        { status: 400 }
      );
    }

    const customer = await prisma.$transaction(async (tx) => {
      await tx.customer.update({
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
      await tx.customerContact.updateMany({
        where: {
          customerId: id,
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
          await tx.customerContact.update({
            where: { id: contactId },
            data: contactData,
          });
        } else {
          await tx.customerContact.create({
            data: {
              ...contactData,
              customerId: id,
            },
          });
        }
      }

      return tx.customer.findUnique({
        where: { id },
        include: {
          contacts: {
            orderBy: [
              { isPrimary: "desc" },
              { fullName: "asc" },
            ],
          },
          shipments: {
            orderBy: { createdAt: "desc" },
          },
          _count: {
            select: { shipments: true },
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
        { message: "You do not have permission to change customer status" },
        { status: 403 }
      );
    }

    const { id } = await params;
    const body = await request.json();

    if (typeof body.isActive !== "boolean") {
      return NextResponse.json(
        { message: "A valid customer status is required" },
        { status: 400 }
      );
    }

    const existingCustomer = await prisma.customer.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!existingCustomer) {
      return NextResponse.json(
        { message: "Customer not found" },
        { status: 404 }
      );
    }

    const customer = await prisma.customer.update({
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
