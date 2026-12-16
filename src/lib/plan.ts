import type { Task } from "./tasks";
import { dateKey, zonedParts, zonedTimeToUtc, type DateKey } from "./time";

/**
 * Lays today's tasks out on a timeline. Tasks with a time keep it; tasks
 * without one get suggested slots in the free time left today, Top 3 first.
 * Whatever doesn't fit before the day ends is listed as overflow.
 */

export const DEFAULT_ESTIMATE = 30;
const MINUTE = 60_000;
const STEP = 5 * MINUTE;
const HOUR = 60 * MINUTE;

export type PlanKind = "done" | "timed" | "planned" | "overdue";

export type PlanItem = {
  task: Task;
  start: number;
  end: number;
  kind: PlanKind;
  /** Planned today but first due on an earlier day. */
  carried: boolean;
};

export type DayPlan = {
  today: DateKey;
  now: number;
  dayStart: number;
  dayEnd: number;
  /** Hour-aligned span to draw, covering the day, now, and every item. */
  rangeStart: number;
  rangeEnd: number;
  /** Done, timed, suggested, and overdue-today items, by start time. */
  items: PlanItem[];
  /** Timed tasks that were due before today. */
  earlier: Task[];
  /** Tasks without a time that don't fit before the day ends. */
  overflow: Task[];
  freeMinutes: number;
  plannedMinutes: number;
  overMinutes: number;
  /** Open tasks on today's plan, done ones excluded. */
  openCount: number;
};

export type DayWindow = { startMinutes: number; endMinutes: number };

export function durationOf(task: Task): number {
  return task.estimate_minutes ?? DEFAULT_ESTIMATE;
}

/** The start of the hour this moment falls in, on the clock of `timeZone`. */
function floorToLocalHour(ms: number, timeZone: string): number {
  const p = zonedParts(ms, timeZone);
  return Math.floor(ms / 1000) * 1000 - (p.minute * 60 + p.second) * 1000;
}

function atMinutes(day: DateKey, minutes: number, timeZone: string): number {
  return zonedTimeToUtc(day, Math.floor(minutes / 60), minutes % 60, timeZone);
}

const PRIORITY: Record<Task["priority"], number> = { high: 0, medium: 1, low: 2 };

function overlap(a0: number, a1: number, b0: number, b1: number): number {
  return Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
}

/** Earliest start at or after `from` where `length` fits between busy blocks and before `limit`. */
function firstFit(busy: [number, number][], from: number, length: number, limit: number): number | null {
  let start = from;
  for (const [b0, b1] of busy) {
    if (b1 <= start) continue;
    if (b0 >= start + length) break;
    start = Math.ceil(Math.max(start, b1) / STEP) * STEP;
  }
  return start + length <= limit ? start : null;
}

export function planDay(tasks: Task[], now: number, timeZone: string, window: DayWindow): DayPlan {
  const today = dateKey(now, timeZone);
  const dayStart = atMinutes(today, window.startMinutes, timeZone);
  const dayEnd = atMinutes(today, window.endMinutes, timeZone);

  const items: PlanItem[] = [];
  const earlier: Task[] = [];
  const candidates: Task[] = [];
  const busy: [number, number][] = [];

  for (const task of tasks) {
    if (task.status === "done") {
      if (task.completed_at) {
        const at = Date.parse(task.completed_at);
        if (dateKey(at, timeZone) === today) items.push({ task, start: at, end: at, kind: "done", carried: false });
      }
      continue;
    }
    const onToday = task.top_rank !== null || (task.due_on !== null && task.due_on <= today);
    if (!onToday) continue;
    if (task.due_at) {
      const start = Date.parse(task.due_at);
      const end = start + durationOf(task) * MINUTE;
      const day = dateKey(start, timeZone);
      if (day < today) earlier.push(task);
      else if (day > today) continue;
      else if (start < now) items.push({ task, start, end, kind: "overdue", carried: false });
      else {
        items.push({ task, start, end, kind: "timed", carried: false });
        busy.push([start, end]);
      }
      continue;
    }
    candidates.push(task);
  }

  busy.sort((a, b) => a[0] - b[0]);
  const from = Math.max(dayStart, Math.ceil(now / STEP) * STEP);
  const freeTotal = Math.max(0, dayEnd - Math.max(now, dayStart));
  const taken = busy.reduce((sum, [b0, b1]) => sum + overlap(b0, b1, Math.max(now, dayStart), dayEnd), 0);
  const freeMinutes = Math.max(0, Math.round((freeTotal - taken) / MINUTE));

  const rank = (t: Task) => (t.top_rank !== null ? t.top_rank : 9);
  const carriedOver = (t: Task) => t.due_on !== null && t.due_on < today;
  candidates.sort(
    (a, b) =>
      rank(a) - rank(b) ||
      Number(carriedOver(b)) - Number(carriedOver(a)) ||
      (a.due_on ?? today).localeCompare(b.due_on ?? today) ||
      PRIORITY[a.priority] - PRIORITY[b.priority] ||
      a.created_at.localeCompare(b.created_at) ||
      a.id.localeCompare(b.id),
  );

  const overflow: Task[] = [];
  let plannedMinutes = 0;
  let overMinutes = 0;
  for (const task of candidates) {
    const length = durationOf(task) * MINUTE;
    const start = firstFit(busy, from, length, dayEnd);
    if (start === null) {
      overflow.push(task);
      overMinutes += durationOf(task);
      continue;
    }
    items.push({ task, start, end: start + length, kind: "planned", carried: carriedOver(task) });
    plannedMinutes += durationOf(task);
    busy.push([start, start + length]);
    busy.sort((a, b) => a[0] - b[0]);
  }

  items.sort((a, b) => a.start - b.start || a.task.id.localeCompare(b.task.id));

  const starts = [dayStart, now, ...items.map((i) => i.start)];
  // Keep some line after "now" so its marker never sits on the edge.
  const ends = [dayEnd, now + 30 * MINUTE, ...items.map((i) => i.end)];
  // Whole hours on the user's clock, not UTC: India is UTC+5:30, Nepal +5:45.
  const rangeStart = floorToLocalHour(Math.min(...starts), timeZone);
  const lastEnd = Math.max(...ends);
  const endFloor = floorToLocalHour(lastEnd, timeZone);
  const rangeEnd = endFloor === lastEnd ? lastEnd : endFloor + HOUR;

  const openCount = items.filter((i) => i.kind !== "done").length + earlier.length + overflow.length;

  return {
    today,
    now,
    dayStart,
    dayEnd,
    rangeStart,
    rangeEnd,
    items,
    earlier,
    overflow,
    freeMinutes,
    plannedMinutes,
    overMinutes,
    openCount,
  };
}

/** The first open item that starts now or later: the one to do next. */
export function nextUp(plan: DayPlan): PlanItem | null {
  return plan.items.find((i) => (i.kind === "timed" || i.kind === "planned") && i.end > plan.now) ?? null;
}
