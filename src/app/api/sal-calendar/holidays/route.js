
import { NextResponse, connection } from "next/server";
import { requireApiUser } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

function parseDateOnly(value) {
    if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value)
    ) {
        return null;
    }

    const [year, month, day] = value.split("-").map(Number);

    const date = new Date(Date.UTC(year, month - 1, day));

    if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day
    ) {
        return null;
    }

    return date;
}

function formatDateOnly(date) {
    return date.toISOString().slice(0, 10);
}

function serializeHoliday(holiday) {
    return {
        id: holiday.id,
        date: formatDateOnly(holiday.date),
        name: holiday.name,
        description: holiday.description,
        createdAt: holiday.createdAt,
        updatedAt: holiday.updatedAt,
        createdBy: holiday.createdBy
            ? {
                id: holiday.createdBy.id,
                name: holiday.createdBy.name,
            }
            : null,
        updatedBy: holiday.updatedBy
            ? {
                id: holiday.updatedBy.id,
                name: holiday.updatedBy.name,
            }
            : null,
    };
}

export async function GET(request) {
    await connection();

    try {
        const { user, response } = await requireApiUser();

        if (response) return response;

        if (user.role !== "SUPER_ADMIN") {
            return NextResponse.json(
                {
                    message:
                        "You do not have permission to manage SAL public holidays.",
                },
                { status: 403 }
            );
        }

        const { searchParams } = new URL(request.url);
        const yearParam = searchParams.get("year");

        const where = {};

        if (yearParam !== null) {
            if (!/^\d{4}$/.test(yearParam)) {
                return NextResponse.json(
                    { message: "Enter a valid year." },
                    { status: 400 }
                );
            }

            const year = Number(yearParam);

            if (year < 1900 || year > 2100) {
                return NextResponse.json(
                    { message: "Year must be between 1900 and 2100." },
                    { status: 400 }
                );
            }

            where.date = {
                gte: new Date(Date.UTC(year, 0, 1)),
                lt: new Date(Date.UTC(year + 1, 0, 1)),
            };
        }

        const holidays = await prisma.sALPublicHoliday.findMany({
            where,
            orderBy: {
                date: "asc",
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

        return NextResponse.json({
            holidays: holidays.map(serializeHoliday),
            filters: {
                year: yearParam ? Number(yearParam) : null,
            },
        });
    } catch (error) {
        console.error("GET /api/sal-calendar/holidays error:", error);

        return NextResponse.json(
            { message: "Failed to load SAL public holidays." },
            { status: 500 }
        );
    }
}

export async function POST(request) {
    await connection();

    try {
        const { user, response } = await requireApiUser();

        if (response) return response;

        if (user.role !== "SUPER_ADMIN") {
            return NextResponse.json(
                {
                    message:
                        "You do not have permission to manage SAL public holidays.",
                },
                { status: 403 }
            );
        }

        const body = await request.json();

        const date = parseDateOnly(body.date);

        if (!date) {
            return NextResponse.json(
                {
                    message:
                        "Enter a valid holiday date in YYYY-MM-DD format.",
                },
                { status: 400 }
            );
        }

        const name =
            typeof body.name === "string"
                ? body.name.trim()
                : "";

        if (!name) {
            return NextResponse.json(
                { message: "Holiday name is required." },
                { status: 400 }
            );
        }

        if (name.length > 150) {
            return NextResponse.json(
                {
                    message:
                        "Holiday name cannot exceed 150 characters.",
                },
                { status: 400 }
            );
        }

        const description =
            body.description === undefined ||
            body.description === null
                ? null
                : typeof body.description === "string"
                    ? body.description.trim() || null
                    : undefined;

        if (description === undefined) {
            return NextResponse.json(
                { message: "Description must be a string." },
                { status: 400 }
            );
        }

        if (description && description.length > 1000) {
            return NextResponse.json(
                {
                    message:
                        "Description cannot exceed 1000 characters.",
                },
                { status: 400 }
            );
        }

        const existingHoliday =
            await prisma.sALPublicHoliday.findUnique({
                where: {
                    date,
                },
                select: {
                    id: true,
                },
            });

        if (existingHoliday) {
            return NextResponse.json(
                {
                    message:
                        "A public holiday already exists for this date.",
                },
                { status: 409 }
            );
        }

        const holiday = await prisma.sALPublicHoliday.create({
            data: {
                date,
                name,
                description,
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
                message: "Public holiday created successfully.",
                holiday: serializeHoliday(holiday),
            },
            { status: 201 }
        );
    } catch (error) {
        if (error?.code === "P2002") {
            return NextResponse.json(
                {
                    message:
                        "A public holiday already exists for this date.",
                },
                { status: 409 }
            );
        }

        console.error("POST /api/sal-calendar/holidays error:", error);

        return NextResponse.json(
            { message: "Failed to create public holiday." },
            { status: 500 }
        );
    }
}
