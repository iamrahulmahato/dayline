import { describe, expect, it } from "vitest";
import {
  doneGroups,
  initialsFor,
  nextFreeTopRank,
  taskMeta,
  todayView,
  upcomingGroups,
  type Task,
} from "@/lib/tasks";
import { zonedTimeToUtc } from "@/lib/time";

const TZ = "Europe/London";
const NOW = zonedTimeToUtc("2026-12-12", 12, 0, TZ);

let seq = 0;
function task(overrides: Partial<Task>): Task {
  seq += 1;
  return {
    id: `00000000-0000-4000-8000-${String(seq).padStart(12, "0")}`,
    title: `Task ${seq}`,
    notes: "",
    status: "open",
    priority: "low",
    due_on: null,
    due_at: null,
    estimate_minutes: null,
    steps: [],
    top_rank: null,
    completed_at: null,
    created_at: new Date(NOW - 86_400_000 + seq * 1000).toISOString(),
    updated_at: new Date(NOW).toISOString(),
    ...overrides,
  };
}

const at = (day: string, h: number, m = 0) => new Date(zonedTimeToUtc(day, h, m, TZ)).toISOString();

describe("todayView", () => {
  it("orders overdue first, then timed, then untimed by priority", () => {
    const untimedLow = task({ title: "untimed low", due_on: "2026-12-12" });
    const untimedHigh = task({ title: "untimed high", due_on: "2026-12-12", priority: "high" });
    const timedLate = task({ title: "18:00", due_on: "2026-12-12", due_at: at("2026-12-12", 18) });
    const timedSoon = task({ title: "12:30", due_on: "2026-12-12", due_at: at("2026-12-12", 12, 30) });
    const overdueToday = task({ title: "09:00", due_on: "2026-12-12", due_at: at("2026-12-12", 9) });
    const overdueYesterday = task({ title: "yesterday", due_on: "2026-12-11" });
    const tomorrow = task({ title: "tomorrow", due_on: "2026-12-13" });
    const undated = task({ title: "undated" });

    const view = todayView(
      [untimedLow, untimedHigh, timedLate, timedSoon, overdueToday, overdueYesterday, tomorrow, undated],
      NOW,
      TZ,
    );
    expect(view.rest.map((t) => t.title)).toEqual([
      "yesterday",
      "09:00",
      "12:30",
      "18:00",
      "untimed high",
      "untimed low",
    ]);
    expect(view.top).toEqual([]);
  });

  it("puts Top 3 first in rank order and counts today's progress", () => {
    const a = task({ title: "second", top_rank: 2, due_on: "2026-12-14" });
    const b = task({ title: "first", top_rank: 1 });
    const c = task({ title: "plain", due_on: "2026-12-12" });
    const doneToday = task({ status: "done", completed_at: at("2026-12-12", 8) });
    const doneYesterday = task({ status: "done", completed_at: at("2026-12-11", 20) });

    const view = todayView([a, b, c, doneToday, doneYesterday], NOW, TZ);
    expect(view.top.map((t) => t.title)).toEqual(["first", "second"]);
    expect(view.rest.map((t) => t.title)).toEqual(["plain"]);
    expect(view.doneToday).toBe(1);
    expect(view.total).toBe(4);
    expect(view.open).toBe(3);
  });
});

describe("upcomingGroups", () => {
  it("groups later tasks by day and keeps undated ones last", () => {
    const monday = task({ title: "monday", due_on: "2026-12-14" });
    const tomorrowTimed = task({ title: "tomorrow 10", due_on: "2026-12-13", due_at: at("2026-12-13", 10) });
    const tomorrowUntimed = task({ title: "tomorrow", due_on: "2026-12-13" });
    const pinned = task({ title: "pinned", due_on: "2026-12-13", top_rank: 1 });
    const undated = task({ title: "someday" });
    const today = task({ title: "today", due_on: "2026-12-12" });

    const groups = upcomingGroups([monday, tomorrowTimed, tomorrowUntimed, pinned, undated, today], NOW, TZ);
    expect(groups.map((g) => g.label)).toEqual(["Tomorrow", "Monday 14 December", "No date"]);
    expect(groups[0].tasks.map((t) => t.title)).toEqual(["tomorrow 10", "tomorrow"]);
    expect(groups[2].tasks.map((t) => t.title)).toEqual(["someday"]);
  });
});

describe("doneGroups", () => {
  it("groups by completion day, newest first", () => {
    const early = task({ title: "early", status: "done", completed_at: at("2026-12-12", 8) });
    const late = task({ title: "late", status: "done", completed_at: at("2026-12-12", 11) });
    const old = task({ title: "old", status: "done", completed_at: at("2026-12-10", 11) });
    const groups = doneGroups([early, old, late], NOW, TZ);
    expect(groups.map((g) => g.label)).toEqual(["Today", "Thursday 10 December"]);
    expect(groups[0].tasks.map((t) => t.title)).toEqual(["late", "early"]);
  });
});

describe("taskMeta", () => {
  it("joins due time, estimate, and steps", () => {
    const t = task({
      due_on: "2026-12-12",
      due_at: at("2026-12-12", 18),
      estimate_minutes: 30,
      steps: [
        { id: "a", title: "a", done: true },
        { id: "b", title: "b", done: false },
      ],
    });
    expect(taskMeta(t, "today", NOW, TZ)).toEqual([
      { text: "Due 18:00", tone: "plain" },
      { text: "30 min", tone: "plain" },
      { text: "1/2 steps", tone: "plain" },
    ]);
  });

  it("marks soon and overdue tasks", () => {
    const soon = task({ due_on: "2026-12-12", due_at: at("2026-12-12", 12, 45) });
    expect(taskMeta(soon, "today", NOW, TZ)[0]).toEqual({ text: "Due 12:45", tone: "due" });

    const late = task({ due_on: "2026-12-12", due_at: at("2026-12-12", 9) });
    expect(taskMeta(late, "today", NOW, TZ)[0]).toEqual({ text: "Overdue · 09:00", tone: "overdue" });

    const lastWeek = task({ due_on: "2026-12-10" });
    expect(taskMeta(lastWeek, "today", NOW, TZ)[0]).toEqual({ text: "Overdue · Thu 10 Dec", tone: "overdue" });
  });

  it("shows completion time on the Done list", () => {
    const t = task({ status: "done", completed_at: at("2026-12-12", 9, 41) });
    expect(taskMeta(t, "done", NOW, TZ)).toEqual([{ text: "Done 09:41", tone: "plain" }]);
  });
});

describe("helpers", () => {
  it("builds initials from the name or the sign-in ID", () => {
    expect(initialsFor({ display_name: "Rahul Sharma", login_id: "xyz" })).toBe("RS");
    expect(initialsFor({ display_name: "", login_id: "rahul.sharma" })).toBe("RS");
    expect(initialsFor({ display_name: "", login_id: "iamra" })).toBe("IA");
  });

  it("finds the next free Top 3 slot", () => {
    expect(nextFreeTopRank([task({ top_rank: 1 }), task({ top_rank: 3 })])).toBe(2);
    expect(nextFreeTopRank([task({ top_rank: 1 }), task({ top_rank: 2 }), task({ top_rank: 3 })])).toBeNull();
  });
});
