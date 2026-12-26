
const MINUTES_PER_HOUR = 60;
const MILLISECONDS_PER_SECOND = 1000;
const MILLISECONDS_PER_MINUTE = 60 * MILLISECONDS_PER_SECOND;

export const SAL_SERVICE_RULES = {
  FCL: {
    category: "SEA_FREIGHT",
    clockType: "CONTINUOUS_HOURS",
    slaTargetMinutes: 24 * MINUTES_PER_HOUR,
  },
  LCL: {
    category: "SEA_FREIGHT",
    clockType: "CONTINUOUS_HOURS",
    slaTargetMinutes: 24 * MINUTES_PER_HOUR,
  },
  AIR_FREIGHT: {
    category: "AIR_FREIGHT",
    clockType: "WORKING_HOURS",
    slaTargetMinutes: 4 * MINUTES_PER_HOUR,
  },
  LAND_TRANSPORTATION: {
    category: "INLAND_TRANSPORTATION",
    clockType: "WORKING_HOURS",
    slaTargetMinutes: 4 * MINUTES_PER_HOUR,
  },
  CUSTOMS_CLEARANCE: {
    category: "CUSTOMS_CLEARANCE",
    clockType: "WORKING_HOURS",
    slaTargetMinutes: 4 * MINUTES_PER_HOUR,
  },
  IOR: {
    category: "IOR",
    clockType: "NOT_APPLICABLE",
    slaTargetMinutes: null,
  },
};

export function getDefaultSALCalendar() {
  return {
    timeZone: "Africa/Cairo",
    workingDays: [0, 1, 2, 3, 4],
    openingTime: "09:00",
    closingTime: "17:00",
  };
}

export function validateSALCalendar(calendar) {
  if (
    !calendar ||
    typeof calendar.timeZone !== "string" ||
    !Array.isArray(calendar.workingDays) ||
    calendar.workingDays.length === 0 ||
    calendar.workingDays.some(
      (day) => !Number.isInteger(day) || day < 0 || day > 6
    ) ||
    new Set(calendar.workingDays).size !==
      calendar.workingDays.length
  ) {
    throw new Error("INVALID_CALENDAR_SETTINGS");
  }

  try {
    new Intl.DateTimeFormat("en-US", {
      timeZone: calendar.timeZone,
    }).format(new Date());
  } catch {
    throw new Error("INVALID_CALENDAR_TIME_ZONE");
  }

  const openingMinutes = parseTime(calendar.openingTime);
  const closingMinutes = parseTime(calendar.closingTime);

  if (closingMinutes <= openingMinutes) {
    throw new Error("INVALID_CALENDAR_HOURS");
  }

  return true;
}

function parseTime(value) {
  if (typeof value !== "string") {
    throw new Error("INVALID_CALENDAR_TIME");
  }

  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);

  if (!match) {
    throw new Error("INVALID_CALENDAR_TIME");
  }

  return Number(match[1]) * MINUTES_PER_HOUR +
    Number(match[2]);
}

function getLocalParts(date, timeZone) {
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  const values = {};

  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  }

  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
    second: values.second,
    millisecond: date.getUTCMilliseconds(),
  };
}

function getDateKey(year, month, day) {
  return [
    String(year).padStart(4, "0"),
    String(month).padStart(2, "0"),
    String(day).padStart(2, "0"),
  ].join("-");
}

function getWeekday(year, month, day) {
  return new Date(
    Date.UTC(year, month - 1, day)
  ).getUTCDay();
}

function addLocalDays(year, month, day, days) {
  const date = new Date(
    Date.UTC(year, month - 1, day + days)
  );

  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

function localDateTimeToUtc(parts, timeZone) {
  const targetUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second || 0,
    parts.millisecond || 0
  );

  let result = targetUtc;

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const local = getLocalParts(
      new Date(result),
      timeZone
    );

    const representedUtc = Date.UTC(
      local.year,
      local.month - 1,
      local.day,
      local.hour,
      local.minute,
      local.second,
      local.millisecond
    );

    const difference = targetUtc - representedUtc;

    if (difference === 0) {
      return new Date(result);
    }

    result += difference;
  }

  const finalParts = getLocalParts(
    new Date(result),
    timeZone
  );

  if (
    finalParts.year !== parts.year ||
    finalParts.month !== parts.month ||
    finalParts.day !== parts.day ||
    finalParts.hour !== parts.hour ||
    finalParts.minute !== parts.minute ||
    finalParts.second !== (parts.second || 0) ||
    finalParts.millisecond !== (parts.millisecond || 0)
  ) {
    throw new Error("CALENDAR_TIME_CONVERSION_FAILED");
  }

  return new Date(result);
}

function normalizeHolidayDates(holidays) {
  return new Set(
    (holidays || []).map((holiday) => {
      const value = holiday instanceof Date
        ? holiday
        : new Date(holiday.date || holiday);

      if (Number.isNaN(value.getTime())) {
        throw new Error("INVALID_HOLIDAY_DATE");
      }

      return value.toISOString().slice(0, 10);
    })
  );
}

export function calculateContinuousDeadline({
  startAt,
  slaTargetMinutes,
}) {
  if (
    !(startAt instanceof Date) ||
    Number.isNaN(startAt.getTime()) ||
    !Number.isInteger(slaTargetMinutes) ||
    slaTargetMinutes < 0
  ) {
    throw new Error("INVALID_SLA_INPUT");
  }

  return new Date(
    startAt.getTime() +
    slaTargetMinutes * MILLISECONDS_PER_MINUTE
  );
}

export function calculateWorkingDeadline({
  startAt,
  slaTargetMinutes,
  calendar,
  holidays = [],
}) {
  if (
    !(startAt instanceof Date) ||
    Number.isNaN(startAt.getTime()) ||
    !Number.isInteger(slaTargetMinutes) ||
    slaTargetMinutes < 0
  ) {
    throw new Error("INVALID_SLA_INPUT");
  }

  validateSALCalendar(calendar);

  const holidayDates = normalizeHolidayDates(holidays);
  const workingDays = new Set(calendar.workingDays);

  const openingMinutes = parseTime(calendar.openingTime);
  const closingMinutes = parseTime(calendar.closingTime);

  const openingMilliseconds =
    openingMinutes * MILLISECONDS_PER_MINUTE;

  const closingMilliseconds =
    closingMinutes * MILLISECONDS_PER_MINUTE;

  let remainingMilliseconds =
    slaTargetMinutes * MILLISECONDS_PER_MINUTE;

  let current = getLocalParts(
    startAt,
    calendar.timeZone
  );

  if (remainingMilliseconds === 0) {
    return new Date(startAt);
  }

  const maximumIterations = 366 * 10;

  for (
    let iteration = 0;
    iteration < maximumIterations;
    iteration += 1
  ) {
    const dateKey = getDateKey(
      current.year,
      current.month,
      current.day
    );

    const weekday = getWeekday(
      current.year,
      current.month,
      current.day
    );

    const isWorkingDay = workingDays.has(weekday);
    const isHoliday = holidayDates.has(dateKey);

    if (!isWorkingDay || isHoliday) {
      const nextDate = addLocalDays(
        current.year,
        current.month,
        current.day,
        1
      );

      current = {
        ...nextDate,
        hour: Math.floor(openingMinutes / MINUTES_PER_HOUR),
        minute: openingMinutes % MINUTES_PER_HOUR,
        second: 0,
        millisecond: 0,
      };

      continue;
    }

    let currentMilliseconds =
      current.hour * 60 * MILLISECONDS_PER_MINUTE +
      current.minute * MILLISECONDS_PER_MINUTE +
      current.second * MILLISECONDS_PER_SECOND +
      current.millisecond;

    if (currentMilliseconds >= closingMilliseconds) {
      const nextDate = addLocalDays(
        current.year,
        current.month,
        current.day,
        1
      );

      current = {
        ...nextDate,
        hour: Math.floor(openingMinutes / MINUTES_PER_HOUR),
        minute: openingMinutes % MINUTES_PER_HOUR,
        second: 0,
        millisecond: 0,
      };

      continue;
    }

    if (currentMilliseconds < openingMilliseconds) {
      currentMilliseconds = openingMilliseconds;

      current = {
        ...current,
        hour: Math.floor(openingMinutes / MINUTES_PER_HOUR),
        minute: openingMinutes % MINUTES_PER_HOUR,
        second: 0,
        millisecond: 0,
      };
    }

    const availableMilliseconds =
      closingMilliseconds - currentMilliseconds;

    if (remainingMilliseconds <= availableMilliseconds) {
      const deadlineMilliseconds =
        currentMilliseconds + remainingMilliseconds;

      const deadlineHours = Math.floor(
        deadlineMilliseconds /
        (60 * MILLISECONDS_PER_MINUTE)
      );

      const remainingAfterHours =
        deadlineMilliseconds -
        deadlineHours * 60 * MILLISECONDS_PER_MINUTE;

      const deadlineMinutes = Math.floor(
        remainingAfterHours / MILLISECONDS_PER_MINUTE
      );

      const remainingAfterMinutes =
        remainingAfterHours -
        deadlineMinutes * MILLISECONDS_PER_MINUTE;

      const deadlineSeconds = Math.floor(
        remainingAfterMinutes / MILLISECONDS_PER_SECOND
      );

      const deadlineMillisecondsPart =
        remainingAfterMinutes -
        deadlineSeconds * MILLISECONDS_PER_SECOND;

      return localDateTimeToUtc(
        {
          year: current.year,
          month: current.month,
          day: current.day,
          hour: deadlineHours,
          minute: deadlineMinutes,
          second: deadlineSeconds,
          millisecond: deadlineMillisecondsPart,
        },
        calendar.timeZone
      );
    }

    remainingMilliseconds -= availableMilliseconds;

    const nextDate = addLocalDays(
      current.year,
      current.month,
      current.day,
      1
    );

    current = {
      ...nextDate,
      hour: Math.floor(openingMinutes / MINUTES_PER_HOUR),
      minute: openingMinutes % MINUTES_PER_HOUR,
      second: 0,
      millisecond: 0,
    };
  }

  throw new Error("SAL_DEADLINE_CALCULATION_LIMIT");
}

export function calculateSALDeadline({
  serviceType,
  startAt,
  calendar,
  holidays = [],
}) {
  const rule = SAL_SERVICE_RULES[serviceType];

  if (!rule) {
    throw new Error("UNSUPPORTED_SERVICE_TYPE");
  }

  if (rule.clockType === "NOT_APPLICABLE") {
    return {
      ...rule,
      deadlineAt: null,
    };
  }

  const deadlineAt =
    rule.clockType === "CONTINUOUS_HOURS"
      ? calculateContinuousDeadline({
          startAt,
          slaTargetMinutes: rule.slaTargetMinutes,
        })
      : calculateWorkingDeadline({
          startAt,
          slaTargetMinutes: rule.slaTargetMinutes,
          calendar,
          holidays,
        });

  return {
    ...rule,
    deadlineAt,
  };
}
