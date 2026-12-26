
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  SAL_SERVICE_RULES,
  getDefaultSALCalendar,
  validateSALCalendar,
  calculateSALDeadline,
} from "@/lib/sal-calendar";

const OPERATIONS_ROLES = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

export async function POST(request, { params }) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized." },
        { status: 401 }
      );
    }

    if (!OPERATIONS_ROLES.includes(session.user.role)) {
      return NextResponse.json(
        {
          error:
            "Only Operations and Super Admin can mark an RFQ as ready for quotation.",
        },
        { status: 403 }
      );
    }

    const { rfqId } = await params;

    let body;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    if (body.confirmReviewed !== true) {
      return NextResponse.json(
        {
          error:
            "You must confirm that the shipment requirements and supporting documents have been reviewed.",
        },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const rfq = await tx.rFQ.findUnique({
        where: { id: rfqId },
        select: {
          id: true,
          reference: true,
          status: true,
          shipments: {
            select: {
              id: true,
              services: {
                select: {
                  id: true,
                  serviceType: true,
                },
              },
            },
          },
          informationRequests: {
            select: {
              id: true,
              status: true,
            },
          },
          attachments: {
            where: {
              category: "CUSTOMER_REQUEST_EVIDENCE",
            },
            select: {
              id: true,
              evidenceType: true,
              description: true,
            },
          },
        },
      });

      if (!rfq) {
        throw new Error("RFQ_NOT_FOUND");
      }

      if (rfq.status !== "UNDER_REVIEW") {
        throw new Error("RFQ_STATUS_NOT_ALLOWED");
      }

      if (
        rfq.informationRequests.some(
          (item) => item.status !== "RESOLVED"
        )
      ) {
        throw new Error("INFORMATION_REQUESTS_NOT_RESOLVED");
      }

      if (rfq.shipments.length === 0) {
        throw new Error("NO_SHIPMENTS");
      }

      const shipmentWithoutServices = rfq.shipments.some(
        (shipment) => shipment.services.length === 0
      );

      if (shipmentWithoutServices) {
        throw new Error("SHIPMENT_WITHOUT_SERVICES");
      }

      if (rfq.attachments.length === 0) {
        throw new Error("CUSTOMER_EVIDENCE_REQUIRED");
      }

      const invalidEvidence = rfq.attachments.some(
        (attachment) =>
          !attachment.evidenceType ||
          (
            attachment.evidenceType === "OTHER" &&
            !attachment.description?.trim()
          )
      );

      if (invalidEvidence) {
        throw new Error("INVALID_CUSTOMER_EVIDENCE");
      }

      const services = rfq.shipments.flatMap(
        (shipment) => shipment.services
      );

      for (const service of services) {
        if (!SAL_SERVICE_RULES[service.serviceType]) {
          throw new Error("UNSUPPORTED_SERVICE_TYPE");
        }
      }

      const [savedCalendar, holidays] = await Promise.all([
        tx.sALCalendarSettings.findUnique({
          where: { id: "default" },
        }),
        tx.sALPublicHoliday.findMany({
          select: {
            date: true,
            name: true,
          },
          orderBy: {
            date: "asc",
          },
        }),
      ]);

      const calendar = savedCalendar
        ? {
            timeZone: savedCalendar.timeZone,
            workingDays: savedCalendar.workingDays,
            openingTime: savedCalendar.openingTime,
            closingTime: savedCalendar.closingTime,
          }
        : getDefaultSALCalendar();

      validateSALCalendar(calendar);

      const receivedAt = new Date();

      const calendarSnapshot = {
        ...calendar,
        snapshotAt: receivedAt.toISOString(),
        publicHolidays: holidays.map((holiday) => ({
          date: new Date(holiday.date)
            .toISOString()
            .slice(0, 10),
          name: holiday.name,
        })),
      };

      const createdCases = [];

      for (const service of services) {
        const deadlineResult = calculateSALDeadline({
          serviceType: service.serviceType,
          startAt: receivedAt,
          calendar,
          holidays,
        });

        const salCase = await tx.sALCase.create({
          data: {
            rfqShipmentServiceId: service.id,
            serviceCategory: deadlineResult.category,
            clockType: deadlineResult.clockType,
            slaTargetMinutes: deadlineResult.slaTargetMinutes,
            completeReceivedAt: receivedAt,
            deadlineAt: deadlineResult.deadlineAt,
            status: "READY",
            calendarSnapshot,
            events: {
              create: [
                {
                  eventType: "CASE_CREATED",
                  eventAt: receivedAt,
                  actorId: session.user.id,
                  notes:
                    "SAL case created when the RFQ was confirmed ready for quotation.",
                  details: {
                    rfqId: rfq.id,
                    rfqReference: rfq.reference,
                    rfqShipmentServiceId: service.id,
                    serviceType: service.serviceType,
                  },
                },
                {
                  eventType: "COMPLETE_REQUEST_RECEIVED",
                  eventAt: receivedAt,
                  actorId: session.user.id,
                  notes:
                    "Operations confirmed receipt of a complete and actionable service request.",
                  details: {
                    serviceType: service.serviceType,
                    serviceCategory: deadlineResult.category,
                    clockType: deadlineResult.clockType,
                    slaTargetMinutes:
                      deadlineResult.slaTargetMinutes,
                    deadlineAt:
                      deadlineResult.deadlineAt?.toISOString() || null,
                  },
                },
              ],
            },
          },
          select: {
            id: true,
            rfqShipmentServiceId: true,
            serviceCategory: true,
            clockType: true,
            slaTargetMinutes: true,
            completeReceivedAt: true,
            deadlineAt: true,
            status: true,
          },
        });

        createdCases.push(salCase);
      }

      const updated = await tx.rFQ.updateMany({
        where: {
          id: rfq.id,
          status: "UNDER_REVIEW",
        },
        data: {
          status: "READY_FOR_QUOTATION",
          lastMeaningfulActivityAt: receivedAt,
        },
      });

      if (updated.count !== 1) {
        throw new Error("RFQ_STATUS_CONFLICT");
      }

      await tx.rFQStatusHistory.create({
        data: {
          rfqId: rfq.id,
          oldStatus: "UNDER_REVIEW",
          newStatus: "READY_FOR_QUOTATION",
          comments:
            "Operations confirmed that shipment requirements and supporting documents have been reviewed and the RFQ is ready for quotation.",
          changedById: session.user.id,
        },
      });

      return {
        id: rfq.id,
        reference: rfq.reference,
        status: "READY_FOR_QUOTATION",
        salCases: createdCases,
      };
    });

    return NextResponse.json({
      message:
        "RFQ marked as ready for quotation and SAL cases created successfully.",
      rfq: result,
    });
  } catch (error) {
    const errors = {
      RFQ_NOT_FOUND: {
        status: 404,
        message: "RFQ not found.",
      },
      RFQ_STATUS_NOT_ALLOWED: {
        status: 409,
        message:
          "Only RFQs with UNDER_REVIEW status can be marked as ready for quotation.",
      },
      INFORMATION_REQUESTS_NOT_RESOLVED: {
        status: 409,
        message:
          "All information requests must be resolved before the RFQ can proceed.",
      },
      NO_SHIPMENTS: {
        status: 409,
        message:
          "At least one shipment is required before the RFQ can proceed.",
      },
      SHIPMENT_WITHOUT_SERVICES: {
        status: 409,
        message:
          "Every shipment must have at least one service.",
      },
      CUSTOMER_EVIDENCE_REQUIRED: {
        status: 409,
        message:
          "Customer request evidence must be attached before the RFQ can proceed.",
      },
      INVALID_CUSTOMER_EVIDENCE: {
        status: 409,
        message:
          "Customer request evidence must have an evidence type. Evidence type OTHER also requires a description.",
      },
      RFQ_STATUS_CONFLICT: {
        status: 409,
        message:
          "The RFQ status changed during this operation. Refresh and try again.",
      },
      UNSUPPORTED_SERVICE_TYPE: {
        status: 409,
        message:
          "One or more RFQ services do not have an approved SAL configuration.",
      },
      INVALID_CALENDAR_SETTINGS: {
        status: 500,
        message:
          "The SAL calendar settings are invalid. Please review the calendar configuration.",
      },
      INVALID_CALENDAR_HOURS: {
        status: 500,
        message:
          "The SAL calendar opening and closing times are invalid.",
      },
      INVALID_CALENDAR_TIME_ZONE: {
        status: 500,
        message:
          "The SAL calendar time zone is invalid.",
      },
      INVALID_CALENDAR_TIME: {
        status: 500,
        message:
          "The SAL calendar contains an invalid time value.",
      },
      CALENDAR_TIME_CONVERSION_FAILED: {
        status: 500,
        message:
          "The SAL deadline could not be calculated using the configured time zone.",
      },
      INVALID_SLA_INPUT: {
        status: 500,
        message:
          "The SAL deadline calculation received invalid input.",
      },
      INVALID_HOLIDAY_DATE: {
        status: 500,
        message:
          "A configured public holiday has an invalid date.",
      },
      SAL_DEADLINE_CALCULATION_LIMIT: {
        status: 500,
        message:
          "The SAL deadline could not be calculated within the allowed calendar range.",
      },
    };

    const knownError = errors[error.message];

    if (knownError) {
      return NextResponse.json(
        { error: knownError.message },
        { status: knownError.status }
      );
    }

    console.error(
      "POST RFQ ready-for-quotation error:",
      error
    );

    return NextResponse.json(
      { error: "Failed to mark RFQ as ready for quotation." },
      { status: 500 }
    );
  }
}
