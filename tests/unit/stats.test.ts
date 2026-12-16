import { describe, expect, it } from "vitest";
import { currentStreak, lastSevenDays, readStats } from "@/lib/stats";
import type { Task } from "@/lib/tasks";
import { minutesLabel, parseMinutesLabel, zonedTimeToUtc } from "@/lib/time";

const TZ = "Europe/London";
const NOW = zonedTimeToUtc("2026-12-12", 10, 0, TZ);

function done(id: number, day: string, hour: number): Task {
  return {
    id: `00000000-0000-4000-8000-${String(id).padStart(12, "0")}`,
    title: `t${id}`,
    notes: "",
    status: "done",
    priority: "low",
    due_on: day,
    due_at: null,
    estimate_minutes: null,
    steps: [],
    top_rank: null,
    completed_at: new Date(zonedTimeToUtc(day, hour, 0, TZ)).toISOString(),
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
  };
}

describe("stats", () => {
  it("counts the last seven days ending today", () => {
    const days = lastSevenDays(
      [done(1, "2026-12-12", 8), done(2, "2026-12-12", 9), done(3, "2026-12-10", 20), done(4, "2026-12-01", 9)],
      { streak_before_today: 0, focus: { "2026-12-11": 50 } },
      NOW,
      TZ,
    );
    expect(days.map((d) => `${d.label}:${d.done}`)).toEqual(["Sun:0", "Mon:0", "Tue:0", "Wed:0", "Thu:1", "Fri:0", "Sat:2"]);
    expect(days[5].focusMinutes).toBe(50);
    expect(days[6].isToday).toBe(true);
  });

  it("adds today to the streak once something is done", () => {
    expect(currentStreak({ streak_before_today: 4, focus: {} }, 0)).toBe(4);
    expect(currentStreak({ streak_before_today: 4, focus: {} }, 2)).toBe(5);
  });

  it("reads server stats defensively", () => {
    expect(readStats(null)).toEqual({ streak_before_today: 0, focus: {} });
    expect(readStats({ streak_before_today: 3, focus: { "2026-12-11": 25, bad: 9, "2026-12-10": "x" } })).toEqual({
      streak_before_today: 3,
      focus: { "2026-12-11": 25 },
    });
  });

  it("converts day times", () => {
    expect(minutesLabel(510)).toBe("08:30");
    expect(minutesLabel(1440)).toBe("24:00");
    expect(parseMinutesLabel("22:15")).toBe(1335);
    expect(parseMinutesLabel("24:30")).toBeNull();
    expect(parseMinutesLabel("8:30")).toBeNull();
  });
});
