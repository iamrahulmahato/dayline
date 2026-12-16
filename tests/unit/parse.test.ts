import { describe, expect, it } from "vitest";
import { describeParsed, parsedDueAt, parseTask } from "@/lib/parse";
import { formatTime, zonedTimeToUtc } from "@/lib/time";

const TZ = "Europe/London";
// Saturday 12 December 2026, 10:00 in London.
const NOW = zonedTimeToUtc("2026-12-12", 10, 0, TZ);
const parse = (text: string, skip?: Set<"day" | "time" | "estimate" | "priority">) => parseTask(text, NOW, TZ, skip);

describe("parseTask", () => {
  it("reads the full example", () => {
    const p = parse("Call mom tomorrow 6pm 15 min !high");
    expect(p.title).toBe("Call mom");
    expect(p.dueOn).toBe("2026-12-13");
    expect(p.time).toEqual({ hour: 18, minute: 0 });
    expect(p.estimate).toBe(15);
    expect(p.priority).toBe("high");
    expect(p.found).toEqual(["day", "time", "estimate", "priority"]);
    expect(formatTime(parsedDueAt(p, TZ)!, TZ)).toBe("18:00");
  });

  it("leaves plain titles alone", () => {
    const p = parse("Buy oat milk");
    expect(p).toMatchObject({ title: "Buy oat milk", dueOn: null, time: null, estimate: null, priority: null, found: [] });
  });

  it("does not read words that only look like dates", () => {
    expect(parse("Morning run").title).toBe("Morning run");
    expect(parse("Finish today's report").dueOn).toBeNull();
    expect(parse("Buy sun cream").dueOn).toBeNull();
    expect(parse("Wed anniversary gift").dueOn).toBeNull();
    expect(parse("Read 3 chapters").estimate).toBeNull();
  });

  it("reads days", () => {
    expect(parse("Dentist today").dueOn).toBe("2026-12-12");
    expect(parse("Dentist tmrw").dueOn).toBe("2026-12-13");
    expect(parse("Dentist the day after tomorrow").dueOn).toBe("2026-12-14");
    expect(parse("Dentist on Monday").dueOn).toBe("2026-12-14");
    expect(parse("Dentist on sat").dueOn).toBe("2026-12-19");
    expect(parse("Dentist next week").dueOn).toBe("2026-12-14");
    expect(parse("Dentist in 3 days").dueOn).toBe("2026-12-15");
    expect(parse("Dentist in 2 weeks").dueOn).toBe("2026-12-26");
    expect(parse("Dentist 15 dec").dueOn).toBe("2026-12-15");
    expect(parse("Dentist Jan 4th").dueOn).toBe("2027-01-04");
    expect(parse("Dentist 3/1").dueOn).toBe("2027-01-03");
    expect(parse("Dentist 2027-02-01").dueOn).toBe("2027-02-01");
    expect(parse("Dentist 31/2").dueOn).toBeNull();
  });

  it("reads times", () => {
    expect(parse("Call at 6:30pm").time).toEqual({ hour: 18, minute: 30 });
    expect(parse("Call 12am").time).toEqual({ hour: 0, minute: 0 });
    expect(parse("Call 12pm").time).toEqual({ hour: 12, minute: 0 });
    expect(parse("Call 18:45").time).toEqual({ hour: 18, minute: 45 });
    expect(parse("Call at 7").time).toEqual({ hour: 19, minute: 0 });
    expect(parse("Call at 9").time).toEqual({ hour: 9, minute: 0 });
    expect(parse("Call at noon").time).toEqual({ hour: 12, minute: 0 });
    expect(parse("Call this evening").time).toEqual({ hour: 18, minute: 0 });
  });

  it("puts a time that already passed on the next day", () => {
    expect(parse("Call 9am").dueOn).toBe("2026-12-13");
    expect(parse("Call 11am").dueOn).toBe("2026-12-12");
  });

  it("reads day and time phrases together", () => {
    expect(parse("Pack bags tonight")).toMatchObject({ title: "Pack bags", dueOn: "2026-12-12", time: { hour: 20, minute: 0 } });
    expect(parse("Run tomorrow morning")).toMatchObject({ title: "Run", dueOn: "2026-12-13", time: { hour: 9, minute: 0 } });
  });

  it("reads lengths", () => {
    expect(parse("Write 45 min").estimate).toBe(45);
    expect(parse("Write for 2 hours").estimate).toBe(120);
    expect(parse("Write 1.5h").estimate).toBe(90);
    expect(parse("Write 1h 30m").estimate).toBe(90);
    expect(parse("Write for half an hour").estimate).toBe(30);
    expect(parse("Write for an hour").estimate).toBe(60);
  });

  it("reads priorities", () => {
    expect(parse("Taxes !!!").priority).toBe("high");
    expect(parse("Taxes !!").priority).toBe("medium");
    expect(parse("Taxes !med").priority).toBe("medium");
    expect(parse("Taxes !low").priority).toBe("low");
    expect(parse("Done!").priority).toBeNull();
  });

  it("drops words left hanging after a part is taken out", () => {
    expect(parse("Submit the report by friday").title).toBe("Submit the report");
    expect(parse("Meet Sam at 6pm").title).toBe("Meet Sam");
  });

  it("keeps a skipped part in the title", () => {
    const p = parse("Black Friday shopping", new Set(["day"]));
    expect(p.title).toBe("Black Friday shopping");
    expect(p.dueOn).toBeNull();
    expect(parse("Black Friday shopping").dueOn).toBe("2026-12-18");
  });

  it("describes what it found", () => {
    const labels = describeParsed(parse("Call mom tomorrow 6pm 15 min !high"), NOW, TZ).map((l) => l.label);
    expect(labels).toEqual(["Tomorrow 18:00", "15 min", "High priority"]);
  });
});
