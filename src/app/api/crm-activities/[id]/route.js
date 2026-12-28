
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

function presentActivity(activity) {
  const { company, ...rest } = activity;

  return {
    ...rest,
    customer: company,
  };
}

// PATCH /api/crm-activities/[id]
export async function PATCH(request, { params }) {
  await connection();

  try {
    const { user, response } = await requireApiUser();

    if (response) return response;

    if (!allowedRoles.includes(user.role)) {
      return NextResponse.json(
        { message: "You do not have permission to update CRM activities" },
        { status: 403 }
      );
    }

    const { id } = await params;

    if (!id) {
      return NextResponse.json(
        { message: "Activity ID is required" },
        { status: 400 }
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

    const ownershipFilter =
      user.role === "SALES_EXECUTIVE"
        ? { createdById: user.id }
        : {};

    const existingActivity = await prisma.cRMActivity.findFirst({
      where: {
        id,
        ...ownershipFilter,
      },
      select: {
        id: true,
        companyId: true,
      },
    });

    if (!existingActivity) {
      return NextResponse.json(
        {
          message:
            "Activity not found or you do not have permission to update it",
        },
        { status: 404 }
      );
    }

    const data = {};

    if (Object.hasOwn(body, "customerId")) {
      const customerId = clean(body.customerId);

      if (!customerId) {
        return NextResponse.json(
          { message: "A valid customer is required" },
          { status: 400 }
        );
      }

      const customer = await prisma.company.findFirst({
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

      if (!customer) {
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

      data.companyId = customerId;
    }

    const finalCompanyId =
      data.companyId || existingActivity.companyId;

    if (Object.hasOwn(body, "contactId")) {
      const contactId = clean(body.contactId);

      if (contactId) {
        const contact = await prisma.companyContact.findFirst({
          where: {
            id: contactId,
            companyId: finalCompanyId,
            isActive: true,
          },
          select: { id: true },
        });

        if (!contact) {
          return NextResponse.json(
            {
              message:
                "The selected contact is invalid, inactive, or does not belong to this customer",
            },
            { status: 400 }
          );
        }

        data.contactId = contactId;
      } else {
        data.contactId = null;
      }
    } else if (data.companyId) {
      // Clear the previous contact if the customer is changed.
      data.contactId = null;
    }

    if (Object.hasOwn(body, "activityType")) {
      const activityType = clean(body.activityType);

      if (!validActivityTypes.includes(activityType)) {
        return NextResponse.json(
          { message: "Invalid activity type" },
          { status: 400 }
        );
      }

      data.activityType = activityType;
    }

    if (Object.hasOwn(body, "subject")) {
      const subject = clean(body.subject);

      if (!subject || subject.length > 255) {
        return NextResponse.json(
          {
            message:
              "Subject is required and cannot exceed 255 characters",
          },
          { status: 400 }
        );
      }

      data.subject = subject;
    }

    if (Object.hasOwn(body, "activityDate")) {
      const activityDate = validDate(body.activityDate);

      if (!activityDate) {
        return NextResponse.json(
          { message: "A valid activity date is required" },
          { status: 400 }
        );
      }

      data.activityDate = activityDate;
    }

    if (Object.hasOwn(body, "notes")) {
      if (body.notes !== null && typeof body.notes !== "string") {
        return NextResponse.json(
          { message: "Notes must be text" },
          { status: 400 }
        );
      }

      const notes = clean(body.notes);

      if (notes.length > 5000) {
        return NextResponse.json(
          { message: "Notes cannot exceed 5,000 characters" },
          { status: 400 }
        );
      }

      data.notes = notes || null;
    }

    if (Object.hasOwn(body, "outcome")) {
      if (body.outcome !== null && typeof body.outcome !== "string") {
        return NextResponse.json(
          { message: "Outcome must be text" },
          { status: 400 }
        );
      }

      const outcome = clean(body.outcome);

      if (outcome.length > 2000) {
        return NextResponse.json(
          { message: "Outcome cannot exceed 2,000 characters" },
          { status: 400 }
        );
      }

      data.outcome = outcome || null;
    }

    if (Object.hasOwn(body, "nextFollowUpAt")) {
      if (body.nextFollowUpAt === null || body.nextFollowUpAt === "") {
        data.nextFollowUpAt = null;
      } else {
        const nextFollowUpAt = validDate(body.nextFollowUpAt);

        if (!nextFollowUpAt) {
          return NextResponse.json(
            { message: "Invalid next follow-up date" },
            { status: 400 }
          );
        }

        data.nextFollowUpAt = nextFollowUpAt;
      }
    }

    if (Object.hasOwn(body, "status")) {
      const status = clean(body.status);

      if (!validStatuses.includes(status)) {
        return NextResponse.json(
          { message: "Invalid activity status" },
          { status: 400 }
        );
      }

      data.status = status;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json(
        { message: "No valid changes were provided" },
        { status: 400 }
      );
    }

    const activity = await prisma.cRMActivity.update({
      where: { id },
      data,
      include: activityInclude(),
    });

    return NextResponse.json({
      message: "CRM activity updated successfully",
      activity: presentActivity(activity),
    });
  } catch (error) {
    console.error("PATCH CRM activity error:", error);

    return NextResponse.json(
      { message: "Unable to update CRM activity" },
      { status: 500 }
    );
  }
}
