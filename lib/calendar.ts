import { createEvents, type EventAttributes } from "ics";

type CalendarEvent = {
  title: string;
  type: string;
  date: string | null;
  time: string | null;
  end_time: string | null;
  source_line: string;
};

function toPurdueUTC(date: string, time: string): [number, number, number, number, number] {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);

  const target = Date.UTC(year, month - 1, day, hour, minute);
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Indiana/Indianapolis",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

  let utc = target;

  for (let i = 0; i < 2; i++) {
    const parts = formatter.formatToParts(new Date(utc));
    const values: Record<string, number> = {};

    for (const part of parts) {
      if (part.type !== "literal") {
        values[part.type] = Number(part.value);
      }
    }

    const represented = Date.UTC(
      values.year,
      values.month - 1,
      values.day,
      values.hour,
      values.minute,
      values.second
    );

    utc = target - (represented - utc);
  }

  const result = new Date(utc);

  return [
    result.getUTCFullYear(),
    result.getUTCMonth() + 1,
    result.getUTCDate(),
    result.getUTCHours(),
    result.getUTCMinutes(),
  ];
}

function nextDay(date: string): [number, number, number] {
  const [year, month, day] = date.split("-").map(Number);
  const next = new Date(Date.UTC(year, month - 1, day + 1));

  return [
    next.getUTCFullYear(),
    next.getUTCMonth() + 1,
    next.getUTCDate(),
  ];
}

export function downloadCalendar(
  events: CalendarEvent[],
  course: string | null
) {
  if (events.length === 0) {
    throw new Error("There are no events to export.");
  }

  const datedEvents = events.filter((event) => Boolean(event.date));
  if (datedEvents.length === 0) {
    throw new Error("There are no dated events to export. Add a date to an event first.");
  }
  const calendarEvents: EventAttributes[] = datedEvents.map((event) => {
    const date = event.date!;
    const title = course
      ? `${course} — ${event.title}`
      : event.title;

    if (!event.time) {
      return {
        title,
        description: event.source_line,
        start: date.split("-").map(Number) as [number, number, number],
        end: nextDay(date),
      };
    }

    const start = toPurdueUTC(date, event.time);

    if (event.end_time) {
      return {
        title,
        description: event.source_line,
        start,
        startInputType: "utc",
        end: toPurdueUTC(date, event.end_time),
        endInputType: "utc",
      };
    }

    return {
      title,
      description: event.source_line,
      start,
      startInputType: "utc",
      duration: { hours: 1 },
    };
  });

  const result = createEvents(calendarEvents, {
    calName: "Course Calendar",
  });

  if (result.error || !result.value) {
    throw result.error ?? new Error("Could not create calendar file.");
  }

  const blob = new Blob([result.value], {
    type: "text/calendar;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "course-calendar.ics";
  link.click();

  URL.revokeObjectURL(url);
}
