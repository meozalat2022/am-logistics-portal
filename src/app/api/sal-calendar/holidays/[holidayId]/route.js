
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

export async function PUT(request, { params }) {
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

        const { holidayId } = await params;

        if (!holidayId || typeof holidayId !== "string") {
            return NextResponse.json(
                { message: "Invalid holiday ID." },
                { status: 400 }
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
                    id: holidayId,
                },
                select: {
                    id: true,
                },
            });

        if (!existingHoliday) {
            return NextResponse.json(
                { message: "Public holiday not found." },
                { status: 404 }
            );
        }

        const duplicateHoliday =
            await prisma.sALPublicHoliday.findFirst({
                where: {
                    date,
                    NOT: {
                        id: holidayId,
                    },
                },
                select: {
                    id: true,
                },
            });

        if (duplicateHoliday) {
            return NextResponse.json(
                {
                    message:
                        "Another public holiday already exists for this date.",
                },
                { status: 409 }
            );
        }

        const holiday = await prisma.sALPublicHoliday.update({
            where: {
                id: holidayId,
            },
            data: {
                date,
                name,
                description,
                updatedById: user.id,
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
            message: "Public holiday updated successfully.",
            holiday: serializeHoliday(holiday),
        });
    } catch (error) {
        if (error?.code === "P2002") {
            return NextResponse.json(
                {
                    message:
                        "Another public holiday already exists for this date.",
                },
                { status: 409 }
            );
        }

        console.error(
            "PUT /api/sal-calendar/holidays/[holidayId] error:",
            error
        );

        return NextResponse.json(
            { message: "Failed to update public holiday." },
            { status: 500 }
        );
    }
}

export async function DELETE(request, { params }) {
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

        const { holidayId } = await params;

        if (!holidayId || typeof holidayId !== "string") {
            return NextResponse.json(
                { message: "Invalid holiday ID." },
                { status: 400 }
            );
        }

        const existingHoliday =
            await prisma.sALPublicHoliday.findUnique({
                where: {
                    id: holidayId,
                },
                select: {
                    id: true,
                },
            });

        if (!existingHoliday) {
            return NextResponse.json(
                { message: "Public holiday not found." },
                { status: 404 }
            );
        }

        await prisma.sALPublicHoliday.delete({
            where: {
                id: holidayId,
            },
        });

        return NextResponse.json({
            message: "Public holiday deleted successfully.",
            holidayId,
        });
    } catch (error) {
        console.error(
            "DELETE /api/sal-calendar/holidays/[holidayId] error:",
            error
        );

        return NextResponse.json(
            { message: "Failed to delete public holiday." },
            { status: 500 }
        );
    }
}
