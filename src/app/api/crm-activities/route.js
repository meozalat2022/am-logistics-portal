
import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";

const allowedRoles = ["SUPER_ADMIN", "SALES_EXECUTIVE"];

const validActivityTypes = [
  "VISIT",
  "CALL",
  "EMAIL",
  "MEETING",
  "FOLLOW_UP",
];

const validStatuses = ["OPEN", "COMPLETED", "CANCELLED"];

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

function validDate(value) {
  if (typeof value !== "string" || !value.trim()) return null;

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function activityInclude() {
  return {
    company: {
      select: {
        id: true,
        companyName: true,
      },
    },
    contact: {
      select: {
        id: true,
        fullName: true,
        jobTitle: true,
        email: true,
        phone: true,
      },
    },
    createdBy: {
      select: {
        id: true,
        name: true,
        role: true,
      },
    },
  };
}

// Preserve the existing CRM frontend response format.
function presentActivity(activity) {
  const { company, ...rest } = activity;

  return {
    ...rest,
    customerId: activity.companyId,
    customer: company,
  };
}

// GET /api/crm-activities
export async function GET(request) {
  await connection();

  try {
    const { user, response } = await requireApiUser();

    if (response) return response;

    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        { message: "You do not have permission to view CRM activities" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);

    const search = clean(searchParams.get("search"));
    const customerId = clean(searchParams.get("customerId"));
    const activityType = clean(searchParams.get("activityType"));
    const status = clean(searchParams.get("status"));
    const from = clean(searchParams.get("from"));
    const to = clean(searchParams.get("to"));

    if (activityType && !validActivityTypes.includes(activityType)) {
      return NextResponse.json(
        { message: "Invalid activity type" },
        { status: 400 }
      );
    }

    if (status && !validStatuses.includes(status)) {
      return NextResponse.json(
        { message: "Invalid activity status" },
        { status: 400 }
      );
    }

    const where = {
      ...(user.role === "SALES_EXECUTIVE"
        ? { createdById: user.id }
        : {}),
      ...(customerId ? { companyId: customerId } : {}),
      ...(activityType ? { activityType } : {}),
      ...(status ? { status } : {}),
    };

    if (search) {
      where.OR = [
        { subject: { contains: search, mode: "insensitive" } },
        { notes: { contains: search, mode: "insensitive" } },
        { outcome: { contains: search, mode: "insensitive" } },
        {
          company: {
            companyName: { contains: search, mode: "insensitive" },
          },
        },
        {
          contact: {
            fullName: { contains: search, mode: "insensitive" },
          },
        },
      ];
    }

    if (from || to) {
      where.activityDate = {};

      if (from) {
        const fromDate = validDate(from);

        if (!fromDate) {
          return NextResponse.json(
            { message: "Invalid start date" },
            { status: 400 }
          );
        }

        where.activityDate.gte = fromDate;
      }

      if (to) {
        const toDate = validDate(to);

        if (!toDate) {
          return NextResponse.json(
            { message: "Invalid end date" },
            { status: 400 }
          );
        }

        where.activityDate.lte = toDate;
      }
    }

    const activities = await prisma.cRMActivity.findMany({
      where,
      include: activityInclude(),
      orderBy: [
        { activityDate: "desc" },
        { createdAt: "desc" },
      ],
    });

    return NextResponse.json({
      activities: activities.map(presentActivity),
    });
  } catch (error) {
    console.error("GET CRM activities error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve CRM activities" },
      { status: 500 }
    );
  }
}

// POST /api/crm-activities
export async function POST(request) {
  await connection();

  try {
    const { user, response } = await requireApiUser();

    if (response) return response;

    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        { message: "You do not have permission to create CRM activities" },
        { status: 403 }
      );
    }

    let body;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { message: "Request body must contain valid JSON" },
        { status: 400 }
      );
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { message: "Invalid request body" },
        { status: 400 }
      );
    }

    const customerId = clean(body.customerId);
    const contactId = clean(body.contactId);
    const activityType = clean(body.activityType);
    const subject = clean(body.subject);
    const activityDate = validDate(body.activityDate);
    const notes = clean(body.notes);
    const outcome = clean(body.outcome);
    const nextFollowUpAt = body.nextFollowUpAt
      ? validDate(body.nextFollowUpAt)
      : null;

    if (!customerId || !subject || !activityDate || !activityType) {
      return NextResponse.json(
        {
          message:
            "Customer, activity type, subject, and a valid activity date are required",
        },
        { status: 400 }
      );
    }

    if (!validActivityTypes.includes(activityType)) {
      return NextResponse.json(
        { message: "Invalid activity type" },
        { status: 400 }
      );
    }

    if (subject.length > 255 || notes.length > 5000 || outcome.length > 2000) {
      return NextResponse.json(
        { message: "One or more fields exceed the allowed length" },
        { status: 400 }
      );
    }

    if (body.nextFollowUpAt && !nextFollowUpAt) {
      return NextResponse.json(
        { message: "Invalid next follow-up date" },
        { status: 400 }
      );
    }

    const company = await prisma.company.findFirst({
      where: {
        id: customerId,
        companyTypes: { has: "CUSTOMER" },
        isActive: true,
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
      },
      select: {
        id: true,
      },
    });

    if (!company) {
      return NextResponse.json(
        {
          message:
            user.role === "SALES_EXECUTIVE"
              ? "Customer does not exist, is inactive, or is not assigned to you"
              : "Customer does not exist or is inactive",
        },
        { status: user.role === "SALES_EXECUTIVE" ? 403 : 400 }
      );
    }

    if (contactId) {
      const contact = await prisma.companyContact.findFirst({
        where: {
          id: contactId,
          companyId: customerId,
          isActive: true,
        },
        select: { id: true },
      });

      if (!contact) {
        return NextResponse.json(
          { message: "The selected contact is invalid or inactive" },
          { status: 400 }
        );
      }
    }

    const activity = await prisma.cRMActivity.create({
      data: {
        companyId: customerId,
        contactId: contactId || null,
        createdById: user.id,
        activityType,
        subject,
        activityDate,
        notes: notes || null,
        outcome: outcome || null,
        nextFollowUpAt,
        status: "OPEN",
      },
      include: activityInclude(),
    });

    return NextResponse.json(
      {
        message: "CRM activity created successfully",
        activity: presentActivity(activity),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST CRM activity error:", error);

    return NextResponse.json(
      { message: "Unable to create CRM activity" },
      { status: 500 }
    );
  }
}
