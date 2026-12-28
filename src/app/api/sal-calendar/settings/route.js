
import { NextResponse, connection } from "next/server";
import { requireApiUser } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

const SETTINGS_ID = "default";

const DEFAULT_SETTINGS = {
    id: SETTINGS_ID,
    timeZone: "Africa/Cairo",
    workingDays: [0, 1, 2, 3, 4],
    openingTime: "09:00",
    closingTime: "17:00",
};

function serializeSettings(settings) {
    return {
        id: settings.id,
        timeZone: settings.timeZone,
        workingDays: settings.workingDays,
        openingTime: settings.openingTime,
        closingTime: settings.closingTime,
        createdAt: settings.createdAt,
        updatedAt: settings.updatedAt,
        createdBy: settings.createdBy
            ? {
                id: settings.createdBy.id,
                name: settings.createdBy.name,
            }
            : null,
        updatedBy: settings.updatedBy
            ? {
                id: settings.updatedBy.id,
                name: settings.updatedBy.name,
            }
            : null,
    };
}

function isValidTimeZone(timeZone) {
    if (typeof timeZone !== "string" || !timeZone.trim()) {
        return false;
    }

    try {
        new Intl.DateTimeFormat("en-US", {
            timeZone: timeZone.trim(),
        });

        return true;
    } catch {
        return false;
    }
}

function isValidTime(value) {
    return (
        typeof value === "string" &&
        /^([01]\d|2[0-3]):[0-5]\d$/.test(value)
    );
}

function isValidWorkingDays(days) {
    return (
        Array.isArray(days) &&
        days.length >= 1 &&
        days.length <= 7 &&
        days.every(
            (day) =>
                Number.isInteger(day) &&
                day >= 0 &&
                day <= 6
        ) &&
        new Set(days).size === days.length
    );
}

export async function GET() {
    await connection();

    try {
        const { user, response } = await requireApiUser();

        if (response) return response;

        if (user.role !== "SUPER_ADMIN") {
            return NextResponse.json(
                {
                    message:
                        "You do not have permission to manage SAL calendar settings.",
                },
                { status: 403 }
            );
        }

        const settings = await prisma.sALCalendarSettings.findUnique({
            where: {
                id: SETTINGS_ID,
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

        if (!settings) {
            return NextResponse.json({
                configured: false,
                settings: {
                    ...DEFAULT_SETTINGS,
                    createdAt: null,
                    updatedAt: null,
                    createdBy: null,
                    updatedBy: null,
                },
            });
        }

        return NextResponse.json({
            configured: true,
            settings: serializeSettings(settings),
        });
    } catch (error) {
        console.error("GET /api/sal-calendar/settings error:", error);

        return NextResponse.json(
            { message: "Failed to load SAL calendar settings." },
            { status: 500 }
        );
    }
}

export async function PUT(request) {
    await connection();

    try {
        const { user, response } = await requireApiUser();

        if (response) return response;

        if (user.role !== "SUPER_ADMIN") {
            return NextResponse.json(
                {
                    message:
                        "You do not have permission to manage SAL calendar settings.",
                },
                { status: 403 }
            );
        }

        const body = await request.json();

        const timeZone =
            typeof body.timeZone === "string"
                ? body.timeZone.trim()
                : "";

        const workingDays = body.workingDays;
        const openingTime = body.openingTime;
        const closingTime = body.closingTime;

        if (!isValidTimeZone(timeZone)) {
            return NextResponse.json(
                { message: "Enter a valid IANA time zone." },
                { status: 400 }
            );
        }

        if (!isValidWorkingDays(workingDays)) {
            return NextResponse.json(
                {
                    message:
                        "Select at least one valid working day. Days must be unique integers from 0 to 6.",
                },
                { status: 400 }
            );
        }

        if (!isValidTime(openingTime)) {
            return NextResponse.json(
                {
                    message:
                        "Enter a valid opening time in HH:mm format.",
                },
                { status: 400 }
            );
        }

        if (!isValidTime(closingTime)) {
            return NextResponse.json(
                {
                    message:
                        "Enter a valid closing time in HH:mm format.",
                },
                { status: 400 }
            );
        }

        const openingMinutes =
            Number(openingTime.slice(0, 2)) * 60 +
            Number(openingTime.slice(3, 5));

        const closingMinutes =
            Number(closingTime.slice(0, 2)) * 60 +
            Number(closingTime.slice(3, 5));

        if (closingMinutes <= openingMinutes) {
            return NextResponse.json(
                {
                    message:
                        "Closing time must be later than opening time.",
                },
                { status: 400 }
            );
        }

        const settings = await prisma.sALCalendarSettings.upsert({
            where: {
                id: SETTINGS_ID,
            },
            create: {
                id: SETTINGS_ID,
                timeZone,
                workingDays,
                openingTime,
                closingTime,
                createdById: user.id,
            },
            update: {
                timeZone,
                workingDays,
                openingTime,
                closingTime,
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
            message: "SAL calendar settings saved successfully.",
            configured: true,
            settings: serializeSettings(settings),
        });
    } catch (error) {
        console.error("PUT /api/sal-calendar/settings error:", error);

        return NextResponse.json(
            { message: "Failed to save SAL calendar settings." },
            { status: 500 }
        );
    }
}
