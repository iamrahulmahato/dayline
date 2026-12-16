import { durationOf } from "./plan";
import type { Task } from "./tasks";
import { addDays } from "./time";

/**
 * "Add to calendar": the phone's own calendar rings the alarm, so the
 * reminder works with the internet off. Two forms: an .ics file (Apple
 * Calendar, Outlook, Samsung Calendar, and most Android calendars) and a
 * Google Calendar link.
 */

function utcStamp(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function dateStamp(key: string): string {
  return key.replace(/-/g, "");
}

/** RFC 5545 text: escape \ ; , and new lines. */
function escapeText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Lines longer than 75 octets continue on the next line after a space. */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const char of line) {
    const width = new TextEncoder().encode(char).length;
    if (size + width > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += char;
    size += width;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

export function canAddToCalendar(task: Task): boolean {
  return task.status === "open" && task.due_on !== null;
}

export type CalendarOptions = { leadMinutes: number; appUrl: string; now: number };

/** One event with an alarm: at the time minus the lead time, or 9:00 for tasks without a time. */
export function icsFor(task: Task, { leadMinutes, appUrl, now }: CalendarOptions): string {
  const url = `${appUrl.replace(/\/+$/, "")}/tasks/${task.id}`;
  const description = [task.notes.trim(), `Open in Dayline: ${url}`].filter(Boolean).join("\n\n");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Dayline//Tasks//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    // The same id each time, so adding a task again updates its event.
    `UID:${task.id}@dayline`,
    `DTSTAMP:${utcStamp(now)}`,
  ];
  if (task.due_at) {
    const start = Date.parse(task.due_at);
    lines.push(`DTSTART:${utcStamp(start)}`, `DTEND:${utcStamp(start + durationOf(task) * 60_000)}`);
  } else {
    lines.push(`DTSTART;VALUE=DATE:${dateStamp(task.due_on!)}`, `DTEND;VALUE=DATE:${dateStamp(addDays(task.due_on!, 1))}`);
  }
  lines.push(
    `SUMMARY:${escapeText(task.title)}`,
    `DESCRIPTION:${escapeText(description)}`,
    `URL:${url}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeText(task.title)}`,
    task.due_at ? `TRIGGER:-PT${Math.max(0, leadMinutes)}M` : "TRIGGER:PT9H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  );
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

/** Opens Google Calendar with the event filled in; Google adds its default reminder. */
export function googleCalendarUrl(task: Task, appUrl: string): string {
  const dates = task.due_at
    ? `${utcStamp(Date.parse(task.due_at))}/${utcStamp(Date.parse(task.due_at) + durationOf(task) * 60_000)}`
    : `${dateStamp(task.due_on!)}/${dateStamp(addDays(task.due_on!, 1))}`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: task.title,
    dates,
    details: [task.notes.trim(), `Open in Dayline: ${appUrl.replace(/\/+$/, "")}/tasks/${task.id}`].filter(Boolean).join("\n\n"),
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** A file name that works on every phone: letters, digits, and dashes. */
export function icsFileName(task: Task): string {
  const base = task.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `${base || "task"}.ics`;
}
