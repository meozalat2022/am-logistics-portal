
import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
  "SALES_EXECUTIVE",
];

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function GET(request) {
  await connection();

  try {
    const { user, response } = await requireApiUser();

    if (response) return response;

    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        { message: "You do not have permission to view customers" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim();
    const status = searchParams.get("status");

    const customers = await prisma.company.findMany({
      where: {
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
          select: { operations: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ customers });
  } catch (error) {
    console.error("GET customers error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve customers" },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  await connection();

  try {
    const { user, response } = await requireApiUser();

    if (response) return response;

    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        { message: "You do not have permission to create customers" },
        { status: 403 }
      );
    }

    const body = await request.json();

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

    if (!Array.isArray(body.contacts) || body.contacts.length === 0) {
      return NextResponse.json(
        { message: "At least one contact is required" },
        { status: 400 }
      );
    }

    const contacts = [];

    for (let i = 0; i < body.contacts.length; i++) {
      const contact = body.contacts[i] || {};
      const contactNumber = i + 1;

      const fullName =
        typeof contact.fullName === "string"
          ? contact.fullName.trim()
          : "";

      const jobTitle =
        typeof contact.jobTitle === "string"
          ? contact.jobTitle.trim()
          : "";

      const email =
        typeof contact.email === "string"
          ? contact.email.trim().toLowerCase()
          : "";

      const mobile =
        typeof contact.mobile === "string"
          ? contact.mobile.trim()
          : "";

      if (!fullName) {
        return NextResponse.json(
          {
            message: `Contact Person ${contactNumber}: Full Name is required.`,
          },
          { status: 400 }
        );
      }

      if (!jobTitle) {
        return NextResponse.json(
          {
            message: `Contact Person ${contactNumber}: Job Title is required.`,
          },
          { status: 400 }
        );
      }

      if (!email) {
        return NextResponse.json(
          {
            message: `Contact Person ${contactNumber}: Email is required.`,
          },
          { status: 400 }
        );
      }

      if (!emailPattern.test(email)) {
        return NextResponse.json(
          {
            message: `Contact Person ${contactNumber}: Please enter a valid email address.`,
          },
          { status: 400 }
        );
      }

      if (!mobile) {
        return NextResponse.json(
          {
            message: `Contact Person ${contactNumber}: Mobile Number is required.`,
          },
          { status: 400 }
        );
      }

      contacts.push({
        fullName,
        jobTitle,
        department:
          typeof contact.department === "string"
            ? contact.department.trim() || null
            : null,
        email,
        phone:
          typeof contact.phone === "string"
            ? contact.phone.trim() || null
            : null,
        mobile,
        whatsapp:
          typeof contact.whatsapp === "string"
            ? contact.whatsapp.trim() || null
            : null,
        notes:
          typeof contact.notes === "string"
            ? contact.notes.trim() || null
            : null,
        isPrimary: Boolean(contact.isPrimary),
      });
    }

    const primaryContacts = contacts.filter(
      (contact) => contact.isPrimary
    );

    if (primaryContacts.length > 1) {
      return NextResponse.json(
        { message: "Only one primary contact is allowed" },
        { status: 400 }
      );
    }

    if (primaryContacts.length === 0) {
      contacts[0].isPrimary = true;
    }

    const customer = await prisma.$transaction(async (tx) => {
      const createdCustomer = await tx.company.create({
        data: {
          companyTypes: ["CUSTOMER"],
          companyName,
          address:
            typeof body.address === "string"
              ? body.address.trim() || null
              : null,
          country:
            typeof body.country === "string"
              ? body.country.trim() || null
              : null,
          taxNumber:
            typeof body.taxNumber === "string"
              ? body.taxNumber.trim() || null
              : null,
          website:
            typeof body.website === "string"
              ? body.website.trim() || null
              : null,
          notes:
            typeof body.notes === "string"
              ? body.notes.trim() || null
              : null,
          contacts: {
            create: contacts,
          },
        },
        include: {
          contacts: true,
        },
      });

      if (user.role === "SALES_EXECUTIVE") {
        await tx.customerSalesAssignment.create({
          data: {
            companyId: createdCustomer.id,
            salesExecutiveId: user.id,
            assignedById: user.id,
          },
        });
      }

      return createdCustomer;
    });

    return NextResponse.json(
      { message: "Customer created successfully", customer },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST customers error:", error);

    return NextResponse.json(
      { message: "Unable to create customer" },
      { status: 500 }
    );
  }
}
