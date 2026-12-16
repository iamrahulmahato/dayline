import type { Priority } from "./tasks";
import {
  addDays,
  dateKey,
  formatShortDay,
  isDateKey,
  makeKey,
  parseKey,
  weekdayOf,
  zonedTimeToUtc,
  type DateKey,
} from "./time";

/**
 * Reads a task typed in plain words: "Call mom tomorrow 6pm 15 min !high"
 * becomes the title "Call mom", due tomorrow at 18:00, 15 minutes, high
 * priority. Used by quick add and the Telegram bot.
 */

export type ParseKind = "day" | "time" | "estimate" | "priority";

export type ParsedTask = {
  /** The text with the recognised parts taken out. Empty if nothing else was typed. */
  title: string;
  dueOn: DateKey | null;
  time: { hour: number; minute: number } | null;
  estimate: number | null;
  priority: Priority | null;
  /** The kinds that were found, in the order they appear in the text. */
  found: ParseKind[];
};

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_RE = "(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\\.?";
const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
};
const WEEKDAYS_SHORT: Record<string, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  tues: 2,
  wed: 3,
  weds: 3,
  thu: 4,
  thur: 4,
  thurs: 4,
  fri: 5,
  sat: 6,
};
const PART_OF_DAY: Record<string, number> = { morning: 9, afternoon: 14, evening: 18, night: 20 };

// A part must stand alone: start of text or a space before, and a space,
// punctuation, or the end after.
const START = "(?:^|\\s)";
const END = "(?=$|[\\s.,;!?])";

type Match = { index: number; length: number; groups: string[] };

function find(text: string, pattern: string): Match | null {
  const m = new RegExp(pattern, "i").exec(text);
  if (!m) return null;
  return { index: m.index, length: m[0].length, groups: m.slice(1).map((g) => g ?? "") };
}

function cut(text: string, m: Match): string {
  return `${text.slice(0, m.index)} ${text.slice(m.index + m.length)}`;
}

function monthIndex(name: string): number {
  return MONTHS.indexOf(name.slice(0, 3).toLowerCase());
}

/** The next date with this month and day, this year or next. */
function nextDate(today: DateKey, month: number, day: number, year?: number): DateKey | null {
  const t = parseKey(today);
  if (year !== undefined) {
    const key = makeKey(year < 100 ? 2000 + year : year, month + 1, day);
    return isDateKey(key) ? key : null;
  }
  let key = makeKey(t.year, month + 1, day);
  if (!isDateKey(key)) return null;
  if (key < today) key = makeKey(t.year + 1, month + 1, day);
  return isDateKey(key) ? key : null;
}

/** The next weekday after today, 1 to 7 days ahead. */
function nextWeekday(today: DateKey, weekday: number): DateKey {
  const delta = (weekday - weekdayOf(today) + 7) % 7 || 7;
  return addDays(today, delta);
}

function to24(hour: number, meridiem: string): number {
  const pm = meridiem.toLowerCase().startsWith("p");
  if (hour === 12) return pm ? 12 : 0;
  return pm ? hour + 12 : hour;
}

export function parseTask(
  input: string,
  now: number,
  timeZone: string,
  skip: ReadonlySet<ParseKind> = new Set(),
): ParsedTask {
  const today = dateKey(now, timeZone);
  let rest = ` ${input} `;
  const positions: { kind: ParseKind; index: number }[] = [];
  let dueOn: DateKey | null = null;
  let time: { hour: number; minute: number } | null = null;
  let estimate: number | null = null;
  let priority: Priority | null = null;

  const note = (kind: ParseKind, m: Match) => {
    if (!positions.some((p) => p.kind === kind)) positions.push({ kind, index: m.index });
  };

  // Priority: !high, !h, !!!, !medium, !med, !m, !!, !low, !l
  if (!skip.has("priority")) {
    const m = find(rest, `${START}(!!!|!!|!high|!h|!medium|!med|!m|!low|!l)${END}`);
    if (m) {
      const token = m.groups[0].toLowerCase();
      priority = token === "!!!" || token.startsWith("!h") ? "high" : token === "!!" || token.startsWith("!m") ? "medium" : "low";
      note("priority", m);
      rest = cut(rest, m);
    }
  }

  // Length: "1h 30m", "1.5 hours", "45 min", "half an hour", "an hour"
  if (!skip.has("estimate")) {
    const patterns: [string, (g: string[]) => number][] = [
      [`${START}(?:for\\s+)?(\\d{1,2})\\s*h(?:ours?|rs?)?\\s*(\\d{1,2})\\s*m(?:in(?:ute)?s?)?${END}`, (g) => Number(g[0]) * 60 + Number(g[1])],
      [`${START}(?:for\\s+)?(\\d{1,2}(?:[.,]\\d{1,2})?)\\s*(?:h|hr|hrs|hour|hours)${END}`, (g) => Math.round(Number(g[0].replace(",", ".")) * 60)],
      [`${START}(?:for\\s+)?(\\d{1,3})\\s*(?:m|min|mins|minute|minutes)${END}`, (g) => Number(g[0])],
      [`${START}(?:for\\s+)?half\\s+an\\s+hour${END}`, () => 30],
      [`${START}(?:for\\s+)?(?:an|one)\\s+hour${END}`, () => 60],
    ];
    for (const [pattern, minutes] of patterns) {
      const m = find(rest, pattern);
      if (!m) continue;
      const value = minutes(m.groups);
      if (value >= 1 && value <= 1440) {
        estimate = value;
        note("estimate", m);
        rest = cut(rest, m);
      }
      break;
    }
  }

  // Day, plus the day-and-time phrases "tonight" and "tomorrow morning".
  if (!skip.has("day")) {
    const dayPatterns: [string, (g: string[]) => DateKey | null, ((g: string[]) => number) | null][] = [
      [`${START}(?:the\\s+)?day\\s+after\\s+tomorrow${END}`, () => addDays(today, 2), null],
      [`${START}(?:tomorrow|tmrw|tmr)\\s+(morning|afternoon|evening|night)${END}`, () => addDays(today, 1), (g) => PART_OF_DAY[g[0].toLowerCase()]],
      [`${START}tonight${END}`, () => today, () => 20],
      [`${START}today(?!['’])${END}`, () => today, null],
      [`${START}(?:tomorrow|tmrw|tmr)(?!['’])${END}`, () => addDays(today, 1), null],
      [`${START}next\\s+week${END}`, () => nextWeekday(today, 1), null],
      [`${START}in\\s+(\\d{1,2})\\s+(days?|weeks?)${END}`, (g) => addDays(today, Number(g[0]) * (g[1].toLowerCase().startsWith("w") ? 7 : 1)), null],
      [`${START}(?:on\\s+)?(?:next\\s+|this\\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)(?!['’])${END}`, (g) => nextWeekday(today, WEEKDAYS[g[0].toLowerCase()]), null],
      [`${START}(?:on|next)\\s+(sun|mon|tues?|weds?|thur?s?|fri|sat)${END}`, (g) => nextWeekday(today, WEEKDAYS_SHORT[g[0].toLowerCase()]), null],
      [`${START}(\\d{4})-(\\d{2})-(\\d{2})${END}`, (g) => { const key = `${g[0]}-${g[1]}-${g[2]}`; return isDateKey(key) ? key : null; }, null],
      [`${START}(?:on\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTH_RE}${END}`, (g) => nextDate(today, monthIndex(g[1]), Number(g[0])), null],
      [`${START}(?:on\\s+)?${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?${END}`, (g) => nextDate(today, monthIndex(g[0]), Number(g[1])), null],
      [`${START}(?:on\\s+)?(\\d{1,2})/(\\d{1,2})(?:/(\\d{2,4}))?${END}`, (g) => nextDate(today, Number(g[1]) - 1, Number(g[0]), g[2] ? Number(g[2]) : undefined), null],
    ];
    for (const [pattern, day, hour] of dayPatterns) {
      const m = find(rest, pattern);
      if (!m) continue;
      const key = day(m.groups);
      if (!key) continue;
      dueOn = key;
      note("day", m);
      if (hour && !skip.has("time")) {
        time = { hour: hour(m.groups), minute: 0 };
        note("time", m);
      }
      rest = cut(rest, m);
      break;
    }
  }

  // Time: "6pm", "6:30 pm", "18:00", "at 7", "noon", "this evening"
  if (!skip.has("time") && time === null) {
    const timePatterns: [string, (g: string[]) => { hour: number; minute: number } | null][] = [
      [`${START}(?:at\\s+|@\\s*)?(\\d{1,2})(?:[:.](\\d{2}))?\\s*(am|pm|a\\.m\\.|p\\.m\\.)${END}`, (g) => {
        const h = Number(g[0]);
        const min = g[1] ? Number(g[1]) : 0;
        return h >= 1 && h <= 12 && min < 60 ? { hour: to24(h, g[2]), minute: min } : null;
      }],
      [`${START}(?:at\\s+|@\\s*)?([01]?\\d|2[0-3])[:.]([0-5]\\d)${END}`, (g) => ({ hour: Number(g[0]), minute: Number(g[1]) })],
      [`${START}(?:at|@)\\s*(\\d{1,2})${END}`, (g) => {
        const h = Number(g[0]);
        if (h > 23) return null;
        // "at 7" usually means the evening; "at 9" the morning.
        return { hour: h >= 1 && h <= 7 ? h + 12 : h, minute: 0 };
      }],
      [`${START}(?:at\\s+)?(?:noon|midday)${END}`, () => ({ hour: 12, minute: 0 })],
      [`${START}(?:this|in\\s+the)\\s+(morning|afternoon|evening)${END}`, (g) => ({ hour: PART_OF_DAY[g[0].toLowerCase()], minute: 0 })],
    ];
    for (const [pattern, read] of timePatterns) {
      const m = find(rest, pattern);
      if (!m) continue;
      const value = read(m.groups);
      if (!value) continue;
      time = value;
      note("time", m);
      rest = cut(rest, m);
      break;
    }
  }

  // A time with no day means its next occurrence.
  if (time && dueOn === null) {
    const at = zonedTimeToUtc(today, time.hour, time.minute, timeZone);
    dueOn = at > now ? today : addDays(today, 1);
  }

  let title = rest.replace(/\s+/g, " ").trim();
  for (let i = 0; i < 3; i++) {
    title = title.replace(/\s+(?:at|on|by|for|in|this|next|due|from)$/i, "").replace(/^(?:at|on|by)\s+/i, "");
  }
  title = title.replace(/\s+([.,;!?])$/, "$1").trim();

  return {
    title,
    dueOn,
    time,
    estimate,
    priority,
    found: positions.sort((a, b) => a.index - b.index).map((p) => p.kind),
  };
}

/** The due instant for a parsed task, or null when it has no time. */
export function parsedDueAt(parsed: ParsedTask, timeZone: string): number | null {
  if (!parsed.time || !parsed.dueOn) return null;
  return zonedTimeToUtc(parsed.dueOn, parsed.time.hour, parsed.time.minute, timeZone);
}

/** "Tomorrow 18:00", "15 min", "High priority": labels for what was found. */
export function describeParsed(parsed: ParsedTask, now: number, timeZone: string) {
  const today = dateKey(now, timeZone);
  const labels: { kind: ParseKind; label: string }[] = [];
  if (parsed.dueOn) {
    const day = formatShortDay(parsed.dueOn, today);
    const dayLabel = day.charAt(0).toUpperCase() + day.slice(1);
    const time = parsed.time
      ? ` ${String(parsed.time.hour).padStart(2, "0")}:${String(parsed.time.minute).padStart(2, "0")}`
      : "";
    labels.push({ kind: parsed.found.includes("day") ? "day" : "time", label: `${dayLabel}${time}` });
  }
  if (parsed.estimate) {
    const h = Math.floor(parsed.estimate / 60);
    const m = parsed.estimate % 60;
    labels.push({
      kind: "estimate",
      label: parsed.estimate < 60 ? `${parsed.estimate} min` : m === 0 ? `${h} h` : `${h} h ${m} min`,
    });
  }
  if (parsed.priority) {
    labels.push({ kind: "priority", label: `${parsed.priority.charAt(0).toUpperCase()}${parsed.priority.slice(1)} priority` });
  }
  return labels;
}
