
import {
  calculateSALDeadline,
  getDefaultSALCalendar,
} from "./src/lib/sal-calendar.js";

const calendar = getDefaultSALCalendar();

const tests = [
  {
    name: "Air Freight — Sunday 10:00",
    serviceType: "AIR_FREIGHT",
    startAt: "2027-01-03T08:00:00.000Z",
  },
  {
    name: "Air Freight — Sunday 15:00",
    serviceType: "AIR_FREIGHT",
    startAt: "2027-01-03T13:00:00.000Z",
  },
  {
    name: "Customs — Sunday 18:00",
    serviceType: "CUSTOMS_CLEARANCE",
    startAt: "2027-01-03T16:00:00.000Z",
  },
  {
    name: "Inland — Friday 10:00",
    serviceType: "LAND_TRANSPORTATION",
    startAt: "2027-01-08T08:00:00.000Z",
  },
  {
    name: "Sea Freight — Thursday 16:00",
    serviceType: "FCL",
    startAt: "2027-01-07T14:00:00.000Z",
  },
  {
    name: "IOR — no SLA",
    serviceType: "IOR",
    startAt: "2027-01-03T08:00:00.000Z",
  },
];

for (const test of tests) {
  const result = calculateSALDeadline({
    serviceType: test.serviceType,
    startAt: new Date(test.startAt),
    calendar,
  });

  console.log({
    test: test.name,
    deadlineUTC: result.deadlineAt?.toISOString() ?? null,
    deadlineCairo: result.deadlineAt
      ? new Intl.DateTimeFormat("en-GB", {
          timeZone: "Africa/Cairo",
          dateStyle: "medium",
          timeStyle: "short",
        }).format(result.deadlineAt)
      : "Not applicable",
  });
}
const edgeCases = [
  {
    name: "Air Freight — preserve seconds",
    serviceType: "AIR_FREIGHT",
    startAt: "2027-01-03T08:00:37.000Z",
    holidays: [],
  },
  {
    name: "Air Freight — Sunday is a public holiday",
    serviceType: "AIR_FREIGHT",
    startAt: "2027-01-03T08:00:00.000Z",
    holidays: [{ date: new Date("2027-01-03T00:00:00.000Z") }],
  },
];

for (const test of edgeCases) {
  const result = calculateSALDeadline({
    serviceType: test.serviceType,
    startAt: new Date(test.startAt),
    calendar,
    holidays: test.holidays,
  });

  console.log({
    test: test.name,
    deadlineUTC: result.deadlineAt?.toISOString() ?? null,
    deadlineCairo: result.deadlineAt
      ? new Intl.DateTimeFormat("en-GB", {
          timeZone: "Africa/Cairo",
          dateStyle: "medium",
          timeStyle: "long",
        }).format(result.deadlineAt)
      : "Not applicable",
  });
}