
import { NextResponse, connection } from "next/server";
import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { requireApiUser } from "@/lib/apiAuth";

const managementRoles = [
    "SUPER_ADMIN",
    "OPERATIONS_SPECIALIST",
];

const viewRoles = [
    ...managementRoles,
    "FINANCE",
];

const DEFAULT_CURRENCIES = ["USD", "EGP", "EUR"];

function isValidYear(year) {
    return Number.isInteger(year) && year >= 2020 && year <= 2100;
}

function isValidMonth(month) {
    return Number.isInteger(month) && month >= 1 && month <= 12;
}

function serializeRate(rate) {
    return {
        id: rate.id,
        currency: rate.currency,
        year: rate.year,
        month: rate.month,
        rateToUSD: rate.rateToUSD.toString(),
        createdAt: rate.createdAt,
        updatedAt: rate.updatedAt,
        createdBy: rate.createdBy
            ? {
                id: rate.createdBy.id,
                name: rate.createdBy.name,
            }
            : null,
        updatedBy: rate.updatedBy
            ? {
                id: rate.updatedBy.id,
                name: rate.updatedBy.name,
            }
            : null,
    };
}

export async function GET(request) {
    await connection();

    try {
        const { user, response } = await requireApiUser();
        if (response) return response;

        if (!viewRoles.includes(user.role)) {
            return NextResponse.json(
                { message: "You do not have permission to view exchange rates." },
                { status: 403 }
            );
        }
        const { searchParams } = new URL(request.url);

        const yearParam = searchParams.get("year");
        const currencyParam = searchParams.get("currency");

        const where = {};

        if (yearParam !== null) {
            const year = Number(yearParam);

            if (!isValidYear(year)) {
                return NextResponse.json(
                    { message: "Invalid year filter." },
                    { status: 400 }
                );
            }

            where.year = year;
        }

        if (currencyParam) {
            const currency = currencyParam.trim().toUpperCase();

            if (!/^[A-Z]{3}$/.test(currency)) {
                return NextResponse.json(
                    { message: "Invalid currency filter." },
                    { status: 400 }
                );
            }

            where.currency = currency;
        }

        const rates = await prisma.monthlyExchangeRate.findMany({
            where,
            orderBy: [
                { year: "desc" },
                { month: "desc" },
                { currency: "asc" },
            ],
            include: {
                createdBy: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
                updatedBy: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
            },
        });

        return NextResponse.json({
            rates: rates.map(serializeRate),
            filters: {
                currencies: DEFAULT_CURRENCIES,
            },
        });
    } catch (error) {
        console.error("GET /api/exchange-rates error:", error);

        return NextResponse.json(
            { message: "Failed to load exchange rates." },
            { status: 500 }
        );
    }
}

export async function POST(request) {
    await connection();

    try {
        const { user, response } = await requireApiUser();
        if (response) return response;

        if (!managementRoles.includes(user.role)) {
            return NextResponse.json(
                { message: "You do not have permission to manage exchange rates." },
                { status: 403 }
            );
        }

        let rateToUSD;

        try {
            rateToUSD = new Prisma.Decimal(body.rateToUSD);
        } catch {
            return NextResponse.json(
                { message: "Enter a valid exchange rate." },
                { status: 400 }
            );
        }

        if (
            !rateToUSD.isFinite() ||
            rateToUSD.lte(0) ||
            rateToUSD.decimalPlaces() > 8
        ) {
            return NextResponse.json(
                {
                    message:
                        "Exchange rate must be positive and have no more than 8 decimal places.",
                },
                { status: 400 }
            );
        }

        const existingRate = await prisma.monthlyExchangeRate.findUnique({
            where: {
                currency_year_month: {
                    currency,
                    year,
                    month,
                },
            },
            select: {
                id: true,
            },
        });

        if (existingRate) {
            return NextResponse.json(
                {
                    message:
                        "An exchange rate already exists for this currency and month. Use the update endpoint to change it.",
                },
                { status: 409 }
            );
        }

        const createdRate = await prisma.monthlyExchangeRate.create({
            data: {
                currency,
                year,
                month,
                rateToUSD,
                createdById: user.id,
            },
            include: {
                createdBy: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
                updatedBy: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
            },
        });

        return NextResponse.json(
            {
                message: "Exchange rate created successfully.",
                rate: serializeRate(createdRate),
            },
            { status: 201 }
        );
    } catch (error) {
        if (error?.code === "P2002") {
            return NextResponse.json(
                {
                    message:
                        "An exchange rate already exists for this currency and month.",
                },
                { status: 409 }
            );
        }

        console.error("POST /api/exchange-rates error:", error);

        return NextResponse.json(
            { message: "Failed to create exchange rate." },
            { status: 500 }
        );
    }
}
