import { describe, expect, it } from "vitest";
import {
  addDays,
  dateKey,
  daysBetween,
  formatChoiceTime,
  formatDayHeading,
  formatDuration,
  formatMoment,
  formatTime,
  isDateKey,
  isValidTimeZone,
  snoozeChoices,
  snoozeOneHour,
  weekdayName,
  zonedTimeToUtc,
} from "@/lib/time";

const LONDON = "Europe/London";
const KOLKATA = "Asia/Kolkata";
const NEW_YORK = "America/New_York";

describe("dateKey", () => {
  it("uses the wall clock of the zone, not UTC", () => {
    // 2026-12-12 20:00 UTC is already 13 December in Kolkata (UTC+5:30).
    const ms = Date.UTC(2026, 11, 12, 20, 0);
    expect(dateKey(ms, "UTC")).toBe("2026-12-12");
    expect(dateKey(ms, KOLKATA)).toBe("2026-12-13");
    expect(dateKey(ms, NEW_YORK)).toBe("2026-12-12");
  });
});

describe("zonedTimeToUtc", () => {
  it("round-trips wall time in zones with half-hour offsets", () => {
    const ms = zonedTimeToUtc("2026-12-13", 9, 0, KOLKATA);
    expect(new Date(ms).toISOString()).toBe("2026-12-13T03:30:00.000Z");
    expect(formatTime(ms, KOLKATA)).toBe("09:00");
  });

  it("handles daylight saving changes", () => {
    // London summer time (UTC+1) and winter time (UTC+0).
    expect(new Date(zonedTimeToUtc("2026-07-01", 18, 0, LONDON)).toISOString()).toBe(
      "2026-07-01T17:00:00.000Z",
    );
    expect(new Date(zonedTimeToUtc("2026-12-01", 18, 0, LONDON)).toISOString()).toBe(
      "2026-12-01T18:00:00.000Z",
    );
    // The morning after the clocks go back in New York.
    expect(formatTime(zonedTimeToUtc("2026-11-01", 9, 0, NEW_YORK), NEW_YORK)).toBe("09:00");
  });
});

describe("calendar math", () => {
  it("adds days across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-12-12", "2026-12-19")).toBe(7);
  });

  it("validates keys", () => {
    expect(isDateKey("2026-02-28")).toBe(true);
    expect(isDateKey("2026-02-30")).toBe(false);
    expect(isDateKey("12/12/2026")).toBe(false);
  });

  it("validates time zones", () => {
    expect(isValidTimeZone("Europe/London")).toBe(true);
    expect(isValidTimeZone("Mars/Base")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });
});

describe("labels", () => {
  it("names days relative to today", () => {
    expect(weekdayName("2026-12-12")).toBe("Saturday");
    expect(formatDayHeading("2026-12-12", "2026-12-12")).toBe("Today");
    expect(formatDayHeading("2026-12-13", "2026-12-12")).toBe("Tomorrow");
    expect(formatDayHeading("2026-12-11", "2026-12-12")).toBe("Yesterday");
    expect(formatDayHeading("2026-12-14", "2026-12-12")).toBe("Monday 14 December");
    expect(formatDayHeading("2027-01-04", "2026-12-12")).toBe("Monday 4 January 2027");
  });

  it("formats durations", () => {
    expect(formatDuration(15)).toBe("15 min");
    expect(formatDuration(60)).toBe("1 h");
    expect(formatDuration(90)).toBe("1 h 30 min");
  });

  it("formats snooze choice times without repeating the label", () => {
    const now = zonedTimeToUtc("2026-12-12", 10, 0, LONDON); // Saturday
    expect(formatChoiceTime(zonedTimeToUtc("2026-12-12", 19, 15, LONDON), now, LONDON)).toBe("19:15");
    expect(formatChoiceTime(zonedTimeToUtc("2026-12-13", 9, 0, LONDON), now, LONDON)).toBe("Sun 09:00");
    expect(formatChoiceTime(zonedTimeToUtc("2026-12-21", 9, 0, LONDON), now, LONDON)).toBe("Mon 21 Dec 09:00");
  });

  it("formats a moment relative to now", () => {
    const now = zonedTimeToUtc("2026-12-12", 10, 0, LONDON);
    expect(formatMoment(zonedTimeToUtc("2026-12-12", 18, 0, LONDON), now, LONDON)).toBe("18:00");
    expect(formatMoment(zonedTimeToUtc("2026-12-13", 9, 0, LONDON), now, LONDON)).toBe("tomorrow 09:00");
    expect(formatMoment(zonedTimeToUtc("2026-12-14", 9, 0, LONDON), now, LONDON)).toBe("Mon 14 Dec 09:00");
  });
});

describe("snooze", () => {
  it("offers this evening only before 17:00", () => {
    const morning = zonedTimeToUtc("2026-12-12", 10, 7, LONDON);
    const ids = snoozeChoices(morning, LONDON).map((c) => c.id);
    expect(ids).toEqual(["hour", "three-hours", "evening", "tomorrow", "next-week"]);

    const evening = zonedTimeToUtc("2026-12-12", 19, 0, LONDON);
    expect(snoozeChoices(evening, LONDON).map((c) => c.id)).not.toContain("evening");
  });

  it("rounds to five minutes and lands on the right wall times", () => {
    const now = zonedTimeToUtc("2026-12-12", 10, 7, LONDON); // a Saturday
    const choices = Object.fromEntries(snoozeChoices(now, LONDON).map((c) => [c.id, c.until]));
    expect(formatTime(choices.hour, LONDON)).toBe("11:10");
    expect(formatTime(choices.evening, LONDON)).toBe("18:00");
    expect(dateKey(choices.tomorrow, LONDON)).toBe("2026-12-13");
    expect(formatTime(choices.tomorrow, LONDON)).toBe("09:00");
    expect(dateKey(choices["next-week"], LONDON)).toBe("2026-12-14");
    expect(snoozeOneHour(now)).toBe(choices.hour);
  });

  it("skips to the Monday after next when today is Sunday", () => {
    const sunday = zonedTimeToUtc("2026-12-13", 10, 0, LONDON);
    const next = snoozeChoices(sunday, LONDON).find((c) => c.id === "next-week")!;
    expect(dateKey(next.until, LONDON)).toBe("2026-12-21");
  });
});
