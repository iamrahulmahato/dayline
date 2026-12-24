import { describe, expect, it } from "vitest";
import { nextUp, planDay } from "@/lib/plan";
import type { Task } from "@/lib/tasks";
import { formatTime, zonedTimeToUtc } from "@/lib/time";

const TZ = "Europe/London";
const WINDOW = { startMinutes: 8 * 60, endMinutes: 22 * 60 };
const at = (day: string, h: number, m = 0) => new Date(zonedTimeToUtc(day, h, m, TZ)).toISOString();

let seq = 0;
function task(fields: Partial<Task>): Task {
  seq += 1;
  return {
    id: `00000000-0000-4000-8000-${String(seq).padStart(12, "0")}`,
    title: `Task ${seq}`,
    notes: "",
    status: "open",
    priority: "low",
    due_on: "2026-12-12",
    due_at: null,
    estimate_minutes: null,
    steps: [],
    top_rank: null,
    completed_at: null,
    created_at: `2026-12-12T07:00:${String(seq % 60).padStart(2, "0")}.000Z`,
    updated_at: "2026-12-12T07:00:00.000Z",
    ...fields,
  };
}

const times = (plan: ReturnType<typeof planDay>) =>
  plan.items.map((i) => `${i.task.title}@${formatTime(i.start, TZ)}:${i.kind}`);

describe("planDay", () => {
  const now = zonedTimeToUtc("2026-12-12", 10, 2, TZ);

  it("keeps timed tasks and fits the rest around them, Top 3 first", () => {
    const plan = planDay(
      [
        task({ title: "Meeting", due_at: at("2026-12-12", 10, 30), estimate_minutes: 60 }),
        task({ title: "Email", estimate_minutes: 15 }),
        task({ title: "Top", top_rank: 1, estimate_minutes: 30 }),
        task({ title: "Report", priority: "high", estimate_minutes: 60 }),
      ],
      now,
      TZ,
      WINDOW,
    );
    // Slots start at 10:05. Top would run into the 10:30 meeting there, so it goes after it.
    expect(times(plan)).toEqual([
      "Meeting@10:30:timed",
      "Top@11:30:planned",
      "Report@12:00:planned",
      "Email@10:05:planned",
    ].sort((a, b) => a.split("@")[1].localeCompare(b.split("@")[1])));
    expect(plan.plannedMinutes).toBe(105);
    expect(plan.overflow).toEqual([]);
  });

  it("puts done, overdue, and earlier tasks in their places", () => {
    const plan = planDay(
      [
        task({ title: "Run", status: "done", completed_at: at("2026-12-12", 7, 40) }),
        task({ title: "Late", due_at: at("2026-12-12", 9, 0) }),
        task({ title: "Yesterday", due_on: "2026-12-11", due_at: at("2026-12-11", 17, 0) }),
        task({ title: "Carried", due_on: "2026-12-10" }),
        task({ title: "Tomorrow", due_on: "2026-12-13" }),
      ],
      now,
      TZ,
      WINDOW,
    );
    expect(times(plan)).toEqual(["Run@07:40:done", "Late@09:00:overdue", "Carried@10:05:planned"]);
    expect(plan.items.find((i) => i.task.title === "Carried")?.carried).toBe(true);
    expect(plan.earlier.map((t) => t.title)).toEqual(["Yesterday"]);
    expect(plan.openCount).toBe(3);
    // The drawn range starts at the hour of the earliest item.
    expect(formatTime(plan.rangeStart, TZ)).toBe("07:00");
    expect(formatTime(plan.rangeEnd, TZ)).toBe("22:00");
  });

  it("counts what doesn't fit before the day ends", () => {
    const late = zonedTimeToUtc("2026-12-12", 20, 40, TZ);
    const plan = planDay(
      [
        task({ title: "A", estimate_minutes: 60 }),
        task({ title: "B", estimate_minutes: 60 }),
        task({ title: "C", estimate_minutes: 30 }),
      ],
      late,
      TZ,
      WINDOW,
    );
    expect(plan.freeMinutes).toBe(80);
    expect(times(plan)).toEqual(["A@20:40:planned"]);
    expect(plan.overflow.map((t) => t.title)).toEqual(["B", "C"]);
    expect(plan.overMinutes).toBe(90);
  });

  it("finds the next thing to do", () => {
    const plan = planDay(
      [task({ title: "Soon", due_at: at("2026-12-12", 11, 0) }), task({ title: "Loose", estimate_minutes: 20 })],
      now,
      TZ,
      WINDOW,
    );
    expect(nextUp(plan)?.task.title).toBe("Loose");
  });

  it("plans nothing after the day has ended", () => {
    const plan = planDay([task({ title: "A" })], zonedTimeToUtc("2026-12-12", 23, 0, TZ), TZ, WINDOW);
    expect(plan.freeMinutes).toBe(0);
    expect(plan.overflow.map((t) => t.title)).toEqual(["A"]);
    expect(formatTime(plan.rangeEnd, TZ)).toBe("00:00");
  });
});

describe("planDay hour lines", () => {
  it("starts and ends on whole local hours in a half-hour time zone", () => {
    const zone = "Asia/Kolkata";
    const now = zonedTimeToUtc("2026-12-12", 14, 44, zone);
    const plan = planDay([], now, zone, { startMinutes: 8 * 60, endMinutes: 22 * 60 });
    expect(formatTime(plan.rangeStart, zone)).toBe("08:00");
    expect(formatTime(plan.rangeEnd, zone)).toBe("22:00");
  });
});
