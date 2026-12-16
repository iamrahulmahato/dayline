import { describe, expect, it } from "vitest";
import { canAddToCalendar, googleCalendarUrl, icsFileName, icsFor } from "@/lib/calendar";
import type { Task } from "@/lib/tasks";

const NOW = Date.UTC(2026, 11, 14, 9, 0);
const APP = "https://dayline.example/";

function task(fields: Partial<Task> = {}): Task {
  return {
    id: "aaaaaaaa-0000-4000-8000-000000000001",
    title: "Call the dentist",
    notes: "",
    status: "open",
    priority: "low",
    due_on: "2026-12-14",
    due_at: "2026-12-14T11:00:00.000Z",
    estimate_minutes: 15,
    steps: [],
    top_rank: null,
    completed_at: null,
    created_at: "2026-12-14T08:00:00.000Z",
    updated_at: "2026-12-14T08:00:00.000Z",
    ...fields,
  };
}

describe("add to calendar", () => {
  it("makes a timed event with an alarm at the reminder time", () => {
    const ics = icsFor(task(), { leadMinutes: 10, appUrl: APP, now: NOW });
    expect(ics).toContain("DTSTART:20261214T110000Z\r\n");
    expect(ics).toContain("DTEND:20261214T111500Z\r\n");
    expect(ics).toContain("BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Call the dentist\r\nTRIGGER:-PT10M\r\n");
    expect(ics).toContain("UID:aaaaaaaa-0000-4000-8000-000000000001@dayline");
    expect(ics).toContain("URL:https://dayline.example/tasks/aaaaaaaa-0000-4000-8000-000000000001");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
  });

  it("makes an all-day event that rings at 9:00 for tasks without a time", () => {
    const ics = icsFor(task({ due_at: null }), { leadMinutes: 0, appUrl: APP, now: NOW });
    expect(ics).toContain("DTSTART;VALUE=DATE:20261214\r\nDTEND;VALUE=DATE:20261215\r\n");
    expect(ics).toContain("TRIGGER:PT9H");
  });

  it("escapes text and folds long lines", () => {
    const ics = icsFor(task({ title: "Pay rent, water; gas\\power", notes: "Line one\nline two ".repeat(10) }), {
      leadMinutes: 0,
      appUrl: APP,
      now: NOW,
    });
    expect(ics).toContain("SUMMARY:Pay rent\\, water\\; gas\\\\power");
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });

  it("only offers it for open tasks with a day", () => {
    expect(canAddToCalendar(task())).toBe(true);
    expect(canAddToCalendar(task({ due_on: null, due_at: null }))).toBe(false);
    expect(canAddToCalendar(task({ status: "done" }))).toBe(false);
  });

  it("builds a Google Calendar link and a safe file name", () => {
    const url = new URL(googleCalendarUrl(task(), APP));
    expect(url.hostname).toBe("calendar.google.com");
    expect(url.searchParams.get("dates")).toBe("20261214T110000Z/20261214T111500Z");
    expect(url.searchParams.get("text")).toBe("Call the dentist");
    expect(icsFileName(task({ title: "Call mom! (6pm)" }))).toBe("call-mom-6pm.ics");
    expect(icsFileName(task({ title: "!!!" }))).toBe("task.ics");
  });
});
