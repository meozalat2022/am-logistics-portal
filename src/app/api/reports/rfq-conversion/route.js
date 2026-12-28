
import { NextResponse, connection } from "next/server";
import { requireApiUser } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

const allowedRoles = ["SUPER_ADMIN", "SALES_EXECUTIVE"];
const TARGET_RATE = 20;
const CONVERSION_WINDOW_DAYS = 30;

function parseDate(value, endOfDay = false) {
    if (!value) return null;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return null;
    }

    const [year, month, day] = value.split("-").map(Number);

    const date = endOfDay
        ? new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999))
        : new Date(Date.UTC(year, month - 1, day));

    if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day
    ) {
        return null;
    }

    return date;
}

function addCalendarDays(date, days) {
    const result = new Date(date);
    result.setUTCDate(result.getUTCDate() + days);
    return result;
}

function monthKey(date) {
    return `${date.getUTCFullYear()}-${String(
        date.getUTCMonth() + 1
    ).padStart(2, "0")}`;
}

function monthLabel(key) {
    const [year, month] = key.split("-").map(Number);

    return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(
        "en-GB",
        {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
        }
    );
}

function percentage(numerator, denominator) {
    if (!denominator) return null;
    return Number(((numerator / denominator) * 100).toFixed(2));
}

function getDefaultDateRange() {
    const now = new Date();

    return {
        from: new Date(
            Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
        ),
        to: new Date(
            Date.UTC(
                now.getUTCFullYear(),
                now.getUTCMonth() + 1,
                0,
                23,
                59,
                59,
                999
            )
        ),
    };
}

export async function GET(request) {
    await connection();

    try {
        const { user, response } = await requireApiUser();

        if (response) return response;

        if (!allowedRoles.includes(user.role)) {
            return NextResponse.json(
                {
                    message: "You do not have permission to view this report.",
                },
                { status: 403 }
            );
        }

        const { searchParams } = new URL(request.url);

        const fromParam = searchParams.get("from");
        const toParam = searchParams.get("to");

        const defaultRange = getDefaultDateRange();

        const from = fromParam
            ? parseDate(fromParam)
            : defaultRange.from;

        const to = toParam
            ? parseDate(toParam, true)
            : defaultRange.to;

        if (!from || !to) {
            return NextResponse.json(
                {
                    message:
                        "Invalid date format. Use YYYY-MM-DD for both dates.",
                },
                { status: 400 }
            );
        }

        if (from > to) {
            return NextResponse.json(
                {
                    message: "The start date cannot be after the end date.",
                },
                { status: 400 }
            );
        }

        const rfqWhere =
            user.role === "SALES_EXECUTIVE"
                ? { createdById: user.id }
                : {};

        // Only RFQs created by Sales Executives qualify for this KPI.
        const rfqs = await prisma.rFQ.findMany({
            where: rfqWhere,
            select: {
                id: true,
                reference: true,
                status: true,
                createdAt: true,
                closedAt: true,
                cancelledAt: true,
                createdById: true,
                createdBy: {
                    select: {
                        id: true,
                        name: true,
                        role: true,
                    },
                },
                company: {
                    select: {
                        id: true,
                        companyName: true,
                    },
                },
            },
            orderBy: {
                createdAt: "asc",
            },
        });

        const eligibleRfqs = rfqs.filter(
            (rfq) => rfq.createdBy?.role === "SALES_EXECUTIVE"
        );

        if (eligibleRfqs.length === 0) {
            return NextResponse.json({
                reportingBasis:
                    "RFQ conversion is measured from the first quotation issuance date. An RFQ enters the denominator only after its 30-calendar-day conversion window has fully elapsed.",
                filters: {
                    from: from.toISOString().slice(0, 10),
                    to: to.toISOString().slice(0, 10),
                },
                kpiRules: {
                    targetRate: TARGET_RATE,
                    conversionWindowDays: CONVERSION_WINDOW_DAYS,
                    attribution:
                        "RFQ creator, when the creator is a Sales Executive.",
                    clockStart: "First linked quotation issuedAt.",
                    acceptanceDate: "QuotationAcceptance.acceptanceDate.",
                    revisionHandling:
                        "Any quotation in the same revision chain may qualify. The original issuance deadline does not reset.",
                    denominator:
                        "Issued RFQs whose 30-calendar-day conversion window has fully elapsed by the reporting cutoff.",
                    cancelledOrClosed:
                        "Issued RFQs remain in the denominator if later cancelled or closed.",
                    timezone: "UTC",
                },
                summary: {
                    targetRate: TARGET_RATE,
                    convertedRfqs: 0,
                    eligibleRfqs: 0,
                    conversionRate: null,
                    varianceFromTarget: null,
                    pendingRfqs: 0,
                },
                monthly: [],
                salesExecutiveSummary: [],
                rfqs: [],
            });
        }

        const rfqIds = eligibleRfqs.map((rfq) => rfq.id);

        // Find quotations directly linked to the RFQs.
        const directlyLinkedQuotations =
            await prisma.quotation.findMany({
                where: {
                    rfqId: { in: rfqIds },
                },
                select: {
                    id: true,
                    rfqId: true,
                    revisionRootId: true,
                    issuedAt: true,
                    acceptance: {
                        select: {
                            acceptanceDate: true,
                        },
                    },
                },
            });

        // Include older revisions that may not have retained rfqId.
        const revisionRootIds = [
            ...new Set(
                directlyLinkedQuotations.map(
                    (quotation) =>
                        quotation.revisionRootId || quotation.id
                )
            ),
        ];

        const quotationIds = [
            ...new Set(
                directlyLinkedQuotations.map(
                    (quotation) => quotation.id
                )
            ),
        ];

        const revisionQuotations =
            revisionRootIds.length > 0
                ? await prisma.quotation.findMany({
                    where: {
                        OR: [
                            {
                                revisionRootId: {
                                    in: revisionRootIds,
                                },
                            },
                            {
                                id: {
                                    in: revisionRootIds,
                                },
                            },
                            {
                                id: {
                                    in: quotationIds,
                                },
                            },
                        ],
                    },
                    select: {
                        id: true,
                        rfqId: true,
                        revisionRootId: true,
                        issuedAt: true,
                        acceptance: {
                            select: {
                                acceptanceDate: true,
                            },
                        },
                    },
                })
                : [];

        const allQuotations = [
            ...new Map(
                [...directlyLinkedQuotations, ...revisionQuotations].map(
                    (quotation) => [quotation.id, quotation]
                )
            ).values(),
        ];

        const quotationsByRfq = new Map();

        for (const rfq of eligibleRfqs) {
            const directQuotes = directlyLinkedQuotations.filter(
                (quotation) => quotation.rfqId === rfq.id
            );

            const roots = new Set(
                directQuotes.map(
                    (quotation) =>
                        quotation.revisionRootId || quotation.id
                )
            );

            const relatedQuotes = allQuotations.filter(
                (quotation) =>
                    quotation.rfqId === rfq.id ||
                    roots.has(quotation.revisionRootId) ||
                    roots.has(quotation.id)
            );

            quotationsByRfq.set(rfq.id, relatedQuotes);
        }

        const reportRows = [];
        const pendingRows = [];

        for (const rfq of eligibleRfqs) {
            const quotations = quotationsByRfq.get(rfq.id) || [];

            const issuedQuotations = quotations.filter(
                (quotation) => quotation.issuedAt
            );

            if (issuedQuotations.length === 0) {
                continue;
            }

            const firstIssuedAt = new Date(
                Math.min(
                    ...issuedQuotations.map((quotation) =>
                        new Date(quotation.issuedAt).getTime()
                    )
                )
            );

            // The RFQ's conversion deadline is fixed by its first issuance.
            const conversionDeadline = addCalendarDays(
                firstIssuedAt,
                CONVERSION_WINDOW_DAYS
            );

            // The reporting cutoff must include the entire 30-day window.
            if (conversionDeadline > to) {
                pendingRows.push({
                    rfqId: rfq.id,
                    reference: rfq.reference,
                    companyName: rfq.company?.companyName || "—",
                    salesExecutive: rfq.createdBy?.name || "—",
                    firstIssuedAt: firstIssuedAt.toISOString(),
                    conversionDeadline: conversionDeadline.toISOString(),
                });

                continue;
            }

            // Any accepted quotation in the revision chain can qualify.
            const qualifyingAcceptance = quotations
                .filter(
                    (quotation) =>
                        quotation.acceptance?.acceptanceDate
                )
                .map((quotation) => ({
                    quotationId: quotation.id,
                    acceptanceDate: new Date(
                        quotation.acceptance.acceptanceDate
                    ),
                }))
                .filter(
                    (acceptance) =>
                        acceptance.acceptanceDate >= firstIssuedAt &&
                        acceptance.acceptanceDate <= conversionDeadline
                )
                .sort(
                    (a, b) =>
                        a.acceptanceDate.getTime() -
                        b.acceptanceDate.getTime()
                )[0];

            const converted = Boolean(qualifyingAcceptance);

            reportRows.push({
                rfqId: rfq.id,
                reference: rfq.reference,
                companyId: rfq.company?.id || null,
                companyName: rfq.company?.companyName || "—",
                salesExecutiveId: rfq.createdBy?.id || null,
                salesExecutive: rfq.createdBy?.name || "—",
                status: rfq.status,
                firstIssuedAt: firstIssuedAt.toISOString(),
                conversionDeadline: conversionDeadline.toISOString(),
                converted,
                acceptedQuotationId:
                    qualifyingAcceptance?.quotationId || null,
                acceptanceDate:
                    qualifyingAcceptance?.acceptanceDate.toISOString() || null,
                reportingMonth: monthKey(firstIssuedAt),
            });
        }

        // Only mature RFQs issued within the selected reporting period
        // are included in the KPI denominator.
        const periodRows = reportRows.filter((row) => {
            const issuedAt = new Date(row.firstIssuedAt);
            return issuedAt >= from && issuedAt <= to;
        });

        const convertedRows = periodRows.filter(
            (row) => row.converted
        );

        const eligibleCount = periodRows.length;
        const convertedCount = convertedRows.length;

        const conversionRate = percentage(
            convertedCount,
            eligibleCount
        );

        const monthlyMap = new Map();

        for (const row of periodRows) {
            if (!monthlyMap.has(row.reportingMonth)) {
                monthlyMap.set(row.reportingMonth, {
                    month: row.reportingMonth,
                    monthLabel: monthLabel(row.reportingMonth),
                    eligibleRfqs: 0,
                    convertedRfqs: 0,
                });
            }

            const month = monthlyMap.get(row.reportingMonth);

            month.eligibleRfqs += 1;

            if (row.converted) {
                month.convertedRfqs += 1;
            }
        }

        const monthly = [...monthlyMap.values()]
            .sort((a, b) => a.month.localeCompare(b.month))
            .map((month) => ({
                ...month,
                conversionRate: percentage(
                    month.convertedRfqs,
                    month.eligibleRfqs
                ),
                targetRate: TARGET_RATE,
            }));

        let salesExecutiveSummary = [];

        if (user.role === "SUPER_ADMIN") {
            const executiveMap = new Map();

            for (const row of periodRows) {
                const id = row.salesExecutiveId;

                if (!executiveMap.has(id)) {
                    executiveMap.set(id, {
                        salesExecutiveId: id,
                        salesExecutive: row.salesExecutive,
                        eligibleRfqs: 0,
                        convertedRfqs: 0,
                    });
                }

                const executive = executiveMap.get(id);

                executive.eligibleRfqs += 1;

                if (row.converted) {
                    executive.convertedRfqs += 1;
                }
            }

            salesExecutiveSummary = [...executiveMap.values()]
                .map((executive) => ({
                    ...executive,
                    conversionRate: percentage(
                        executive.convertedRfqs,
                        executive.eligibleRfqs
                    ),
                    targetRate: TARGET_RATE,
                }))
                .sort((a, b) =>
                    a.salesExecutive.localeCompare(b.salesExecutive)
                );
        }

        return NextResponse.json({
            reportingBasis:
                "RFQ conversion is measured from the first quotation issuance date. An RFQ enters the denominator only after its 30-calendar-day conversion window has fully elapsed.",
            filters: {
                from: from.toISOString().slice(0, 10),
                to: to.toISOString().slice(0, 10),
            },
            kpiRules: {
                targetRate: TARGET_RATE,
                conversionWindowDays: CONVERSION_WINDOW_DAYS,
                attribution:
                    "RFQ creator, when the creator is a Sales Executive.",
                clockStart: "First linked quotation issuedAt.",
                acceptanceDate: "QuotationAcceptance.acceptanceDate.",
                revisionHandling:
                    "Any quotation in the same revision chain may qualify. The original issuance deadline does not reset.",
                denominator:
                    "Issued RFQs whose 30-calendar-day conversion window has fully elapsed by the reporting cutoff.",
                cancelledOrClosed:
                    "Issued RFQs remain in the denominator if later cancelled or closed.",
                timezone: "UTC",
            },
            summary: {
                targetRate: TARGET_RATE,
                convertedRfqs: convertedCount,
                eligibleRfqs: eligibleCount,
                conversionRate,
                varianceFromTarget:
                    conversionRate === null
                        ? null
                        : Number((conversionRate - TARGET_RATE).toFixed(2)),
                pendingRfqs: pendingRows.filter((row) => {
                    const issuedAt = new Date(row.firstIssuedAt);
                    return issuedAt >= from && issuedAt <= to;
                }).length,
            },
            monthly,
            salesExecutiveSummary,
            rfqs: periodRows,
        });
    } catch (error) {
        console.error("GET RFQ conversion report error:", error);

        return NextResponse.json(
            { message: "Unable to generate the RFQ Conversion report." },
            { status: 500 }
        );
    }
}
