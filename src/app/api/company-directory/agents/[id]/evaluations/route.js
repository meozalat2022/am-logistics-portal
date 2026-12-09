
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const allowedRoles = [
  "SUPER_ADMIN",
  "OPERATIONS_SPECIALIST",
];

const ratingFields = [
  "responseSpeed",
  "cooperation",
  "quotationTimeliness",
  "quotationQuality",
  "reliability",
];

const allowedSources = [
  "MANUAL",
  "INTERACTION_PROMPT",
];

const allowedInteractionTypes = [
  "GENERAL",
  "QUOTATION_RESPONSE",
  "OPERATION_COMPLETION",
];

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
        { message: "You do not have permission to access agent evaluations" },
        { status: 403 }
      ),
    };
  }

  return {
    authorized: true,
    session,
  };
}

// GET: Retrieve an agent's evaluation history
export async function GET(request, { params }) {
  request.headers.get("cookie");

  try {
    const auth = await authorize();

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;

    const agent = await prisma.company.findFirst({
      where: {
        id,
        companyTypes: { has: "AGENT" },
      },
      select: { id: true },
    });

    if (!agent) {
      return NextResponse.json(
        { message: "Agent not found" },
        { status: 404 }
      );
    }

    const evaluations = await prisma.agentEvaluation.findMany({
      where: {
        agentCompanyId: id,
      },
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
          },
        },
        operation: {
          select: {
            id: true,
            reference: true,
            title: true,
          },
        },
      },
      orderBy: [
        { interactionDate: "desc" },
        { createdAt: "desc" },
      ],
    });

    const evaluationCount = evaluations.length;

    const averages = Object.fromEntries(
      ratingFields.map((field) => {
        const total = evaluations.reduce(
          (sum, evaluation) => sum + evaluation[field],
          0
        );

        return [
          field,
          evaluationCount
            ? Number((total / evaluationCount).toFixed(2))
            : null,
        ];
      })
    );

    const overallRating = evaluationCount
      ? Number(
          (
            ratingFields.reduce(
              (sum, field) => sum + averages[field],
              0
            ) / ratingFields.length
          ).toFixed(2)
        )
      : null;

    return NextResponse.json({
      evaluations,
      summary: {
        totalEvaluations: evaluationCount,
        overallRating,
        averages,
      },
    });
  } catch (error) {
    console.error("GET agent evaluations error:", error);

    return NextResponse.json(
      { message: "Unable to retrieve agent evaluations" },
      { status: 500 }
    );
  }
}

// POST: Create a new agent evaluation
export async function POST(request, { params }) {
  request.headers.get("cookie");

  try {
    const auth = await authorize();

    if (!auth.authorized) {
      return auth.response;
    }

    const { id } = await params;

    const agent = await prisma.company.findFirst({
      where: {
        id,
        companyTypes: { has: "AGENT" },
      },
      select: { id: true },
    });

    if (!agent) {
      return NextResponse.json(
        { message: "Agent not found" },
        { status: 404 }
      );
    }

    const body = await request.json();

    for (const field of ratingFields) {
      if (
        !Number.isInteger(body[field]) ||
        body[field] < 1 ||
        body[field] > 5
      ) {
        return NextResponse.json(
          {
            message: `${field} must be an integer between 1 and 5`,
          },
          { status: 400 }
        );
      }
    }

    const source = body.source || "MANUAL";
    const interactionType = body.interactionType || "GENERAL";

    if (!allowedSources.includes(source)) {
      return NextResponse.json(
        { message: "Invalid evaluation source" },
        { status: 400 }
      );
    }

    if (!allowedInteractionTypes.includes(interactionType)) {
      return NextResponse.json(
        { message: "Invalid interaction type" },
        { status: 400 }
      );
    }

    let interactionDate = new Date();

    if (body.interactionDate !== undefined) {
      interactionDate = new Date(body.interactionDate);

      if (Number.isNaN(interactionDate.getTime())) {
        return NextResponse.json(
          { message: "Invalid interaction date" },
          { status: 400 }
        );
      }
    }

    const operationId =
      typeof body.operationId === "string"
        ? body.operationId.trim()
        : "";

    if (operationId) {
      const operation = await prisma.operation.findUnique({
        where: { id: operationId },
        select: { id: true },
      });

      if (!operation) {
        return NextResponse.json(
          { message: "Related operation not found" },
          { status: 404 }
        );
      }
    }

    const evaluation = await prisma.agentEvaluation.create({
      data: {
        agentCompanyId: id,
        operationId: operationId || null,
        createdById: auth.session.user.id,
        source,
        interactionType,
        interactionDate,
        responseSpeed: body.responseSpeed,
        cooperation: body.cooperation,
        quotationTimeliness: body.quotationTimeliness,
        quotationQuality: body.quotationQuality,
        reliability: body.reliability,
        comments:
          typeof body.comments === "string"
            ? body.comments.trim() || null
            : null,
      },
      include: {
        createdBy: {
          select: {
            id: true,
            name: true,
          },
        },
        operation: {
          select: {
            id: true,
            reference: true,
            title: true,
          },
        },
      },
    });

    return NextResponse.json(
      {
        message: "Agent evaluation submitted successfully",
        evaluation,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST agent evaluation error:", error);

    return NextResponse.json(
      { message: "Unable to submit agent evaluation" },
      { status: 500 }
    );
  }
}
