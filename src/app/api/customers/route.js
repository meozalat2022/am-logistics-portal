
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
  "SALES_EXECUTIVE",
];

export async function GET(request) {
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

    const contacts = body.contacts.map((contact) => ({
      fullName: contact.fullName?.trim(),
      jobTitle: contact.jobTitle?.trim() || null,
      department: contact.department?.trim() || null,
      email: contact.email?.trim().toLowerCase() || null,
      phone: contact.phone?.trim() || null,
      mobile: contact.mobile?.trim() || null,
      whatsapp: contact.whatsapp?.trim() || null,
      notes: contact.notes?.trim() || null,
      isPrimary: Boolean(contact.isPrimary),
    }));

    if (contacts.some((contact) => !contact.fullName)) {
      return NextResponse.json(
        { message: "Every contact must have a full name" },
        { status: 400 }
      );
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

    const customer = await prisma.company.create({
      data: {
        companyTypes: ["CUSTOMER"],
        companyName,
        address: body.address?.trim() || null,
        country: body.country?.trim() || null,
        taxNumber: body.taxNumber?.trim() || null,
        website: body.website?.trim() || null,
        notes: body.notes?.trim() || null,
        contacts: {
          create: contacts,
        },
      },
      include: {
        contacts: true,
      },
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
