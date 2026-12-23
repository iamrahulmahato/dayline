/**
 * Time-zone aware date helpers. Every "today", overdue, and snooze decision
 * goes through here with an explicit IANA zone, so the server render and the
 * phone agree on what day it is.
 *
 * A DateKey is a calendar day written as YYYY-MM-DD.
 */

export type DateKey = string;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const formatters = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    });
    formatters.set(timeZone, f);
  }
  return f;
}

export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone || timeZone.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export type ZonedParts = {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second: number;
};

export function zonedParts(ms: number, timeZone: string): ZonedParts {
  const out: ZonedParts = { year: 0, month: 0, day: 0, hour: 0, minute: 0, second: 0 };
  for (const p of partsFormatter(timeZone).formatToParts(ms)) {
    if (p.type === "year") out.year = Number(p.value);
    else if (p.type === "month") out.month = Number(p.value);
    else if (p.type === "day") out.day = Number(p.value);
    else if (p.type === "hour") out.hour = Number(p.value) % 24;
    else if (p.type === "minute") out.minute = Number(p.value);
    else if (p.type === "second") out.second = Number(p.value);
  }
  return out;
}

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function makeKey(year: number, month: number, day: number): DateKey {
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function dateKey(ms: number, timeZone: string): DateKey {
  const p = zonedParts(ms, timeZone);
  return makeKey(p.year, p.month, p.day);
}

export function parseKey(key: DateKey): { year: number; month: number; day: number } {
  const [y, m, d] = key.split("-").map(Number);
  return { year: y, month: m, day: d };
}

export function isDateKey(value: unknown): value is DateKey {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const { year, month, day } = parseKey(value);
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

export function addDays(key: DateKey, days: number): DateKey {
  const { year, month, day } = parseKey(key);
  const d = new Date(Date.UTC(year, month - 1, day + days));
  return makeKey(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: DateKey, b: DateKey): number {
  const pa = parseKey(a);
  const pb = parseKey(b);
  return Math.round(
    (Date.UTC(pb.year, pb.month - 1, pb.day) - Date.UTC(pa.year, pa.month - 1, pa.day)) / (24 * HOUR),
  );
}

/** 0 = Sunday. */
export function weekdayOf(key: DateKey): number {
  const { year, month, day } = parseKey(key);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

function offsetAt(utcMs: number, timeZone: string): number {
  const p = zonedParts(utcMs, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

/** The instant when the wall clock in `timeZone` shows `key` at hour:minute. */
export function zonedTimeToUtc(key: DateKey, hour: number, minute: number, timeZone: string): number {
  const { year, month, day } = parseKey(key);
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const first = offsetAt(guess, timeZone);
  let utc = guess - first;
  const second = offsetAt(utc, timeZone);
  if (second !== first) utc = guess - second;
  return utc;
}

export function formatTime(ms: number, timeZone: string): string {
  const p = zonedParts(ms, timeZone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** "18:30" for an input[type=time]. */
export function timeInputValue(ms: number, timeZone: string): string {
  return formatTime(ms, timeZone);
}

export function weekdayName(key: DateKey): string {
  return WEEKDAYS[weekdayOf(key)];
}

/** "Mon" */
export function weekdayShort(key: DateKey): string {
  return WEEKDAYS_SHORT[weekdayOf(key)];
}

/** "08:30" for minutes after midnight; 1440 is "24:00". */
export function minutesLabel(minutes: number): string {
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** Minutes after midnight from "08:30", or null. */
export function parseMinutesLabel(value: string): number | null {
  const m = /^(\d{2}):(\d{2})$/.exec(value);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 24 || min > 59 || (h === 24 && min > 0)) return null;
  return h * 60 + min;
}

/** "December", or "Dec" when short. */
export function monthName(month: number, short = false): string {
  return (short ? MONTHS_SHORT : MONTHS)[month - 1] ?? "";
}

/** "12 December" */
export function formatLongDate(key: DateKey): string {
  const { month, day } = parseKey(key);
  return `${day} ${MONTHS[month - 1]}`;
}

/** "Today", "Tomorrow", "Yesterday", or "Monday 15 December" (plus the year if it differs). */
export function formatDayHeading(key: DateKey, today: DateKey): string {
  const diff = daysBetween(today, key);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  const { year } = parseKey(key);
  const base = `${weekdayName(key)} ${formatLongDate(key)}`;
  return year === parseKey(today).year ? base : `${base} ${year}`;
}

/** "today", "tomorrow", "yesterday", "Thu 10 Dec" */
export function formatShortDay(key: DateKey, today: DateKey): string {
  const diff = daysBetween(today, key);
  if (diff === 0) return "today";
  if (diff === 1) return "tomorrow";
  if (diff === -1) return "yesterday";
  const { year, month, day } = parseKey(key);
  const base = `${WEEKDAYS_SHORT[weekdayOf(key)]} ${day} ${MONTHS_SHORT[month - 1]}`;
  return year === parseKey(today).year ? base : `${base} ${year}`;
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** "18:00", "tomorrow 09:00", "Mon 15 Dec 09:00" relative to now. */
export function formatMoment(ms: number, now: number, timeZone: string): string {
  const day = dateKey(ms, timeZone);
  const today = dateKey(now, timeZone);
  const time = formatTime(ms, timeZone);
  if (day === today) return time;
  return `${formatShortDay(day, today)} ${time}`;
}

export function formatMomentCapitalized(ms: number, now: number, timeZone: string): string {
  return capitalize(formatMoment(ms, now, timeZone));
}

/** For snooze choices: "19:15" today, "Mon 09:00" within a week, "Mon 21 Dec 09:00" after that. */
export function formatChoiceTime(ms: number, now: number, timeZone: string): string {
  const day = dateKey(ms, timeZone);
  const today = dateKey(now, timeZone);
  const time = formatTime(ms, timeZone);
  if (day === today) return time;
  const diff = daysBetween(today, day);
  if (diff > 0 && diff < 7) return `${WEEKDAYS_SHORT[weekdayOf(day)]} ${time}`;
  const { month, day: d } = parseKey(day);
  return `${WEEKDAYS_SHORT[weekdayOf(day)]} ${d} ${MONTHS_SHORT[month - 1]} ${time}`;
}

/** "15 min", "1 h", "1 h 30 min" */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

export function roundUpToMinutes(ms: number, step: number): number {
  const size = step * MINUTE;
  return Math.ceil(ms / size) * size;
}

export type SnoozeChoice = {
  id: "hour" | "three-hours" | "evening" | "tomorrow" | "next-week";
  label: string;
  until: number;
};

/** The snooze presets that make sense right now, soonest first. */
export function snoozeChoices(now: number, timeZone: string): SnoozeChoice[] {
  const today = dateKey(now, timeZone);
  const { hour } = zonedParts(now, timeZone);
  const choices: SnoozeChoice[] = [
    { id: "hour", label: "In 1 hour", until: roundUpToMinutes(now + HOUR, 5) },
    { id: "three-hours", label: "In 3 hours", until: roundUpToMinutes(now + 3 * HOUR, 5) },
  ];
  if (hour < 17) {
    choices.push({ id: "evening", label: "This evening", until: zonedTimeToUtc(today, 18, 0, timeZone) });
  }
  choices.push({
    id: "tomorrow",
    label: "Tomorrow morning",
    until: zonedTimeToUtc(addDays(today, 1), 9, 0, timeZone),
  });
  const weekday = weekdayOf(today);
  let toMonday = (8 - weekday) % 7 || 7;
  if (toMonday === 1) toMonday = 8;
  choices.push({
    id: "next-week",
    label: "Next week",
    until: zonedTimeToUtc(addDays(today, toMonday), 9, 0, timeZone),
  });
  return choices.sort((a, b) => a.until - b.until);
}

/** One hour from now, on a five-minute mark. Used by "Snooze 1h" in reminders. */
export function snoozeOneHour(now: number): number {
  return roundUpToMinutes(now + HOUR, 5);
}

export const TIME = { MINUTE, HOUR };
