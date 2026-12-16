import type { Task } from "./tasks";
import { addDays, dateKey, weekdayShort, type DateKey } from "./time";

/** From the server: days in a row up to yesterday, and focus minutes per day. */
export type Stats = {
  streak_before_today: number;
  focus: Record<DateKey, number>;
};

export const EMPTY_STATS: Stats = { streak_before_today: 0, focus: {} };

export function readStats(value: unknown): Stats {
  if (!value || typeof value !== "object") return EMPTY_STATS;
  const v = value as Record<string, unknown>;
  const streak = typeof v.streak_before_today === "number" ? v.streak_before_today : 0;
  const focus: Record<DateKey, number> = {};
  if (v.focus && typeof v.focus === "object") {
    for (const [day, minutes] of Object.entries(v.focus as Record<string, unknown>)) {
      if (typeof minutes === "number" && /^\d{4}-\d{2}-\d{2}$/.test(day)) focus[day] = minutes;
    }
  }
  return { streak_before_today: Math.max(0, Math.floor(streak)), focus };
}

export type WeekDay = {
  key: DateKey;
  label: string;
  done: number;
  focusMinutes: number;
  isToday: boolean;
};

/** The last seven days ending today, with tasks done and minutes focused. */
export function lastSevenDays(tasks: Task[], stats: Stats, now: number, timeZone: string): WeekDay[] {
  const today = dateKey(now, timeZone);
  const counts = new Map<DateKey, number>();
  for (const t of tasks) {
    if (t.status !== "done" || !t.completed_at) continue;
    const key = dateKey(Date.parse(t.completed_at), timeZone);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from({ length: 7 }, (_, i) => {
    const key = addDays(today, i - 6);
    return {
      key,
      label: weekdayShort(key),
      done: counts.get(key) ?? 0,
      focusMinutes: stats.focus[key] ?? 0,
      isToday: i === 6,
    };
  });
}

/** Days in a row with something done. Today counts once a task is done. */
export function currentStreak(stats: Stats, doneToday: number): number {
  return stats.streak_before_today + (doneToday > 0 ? 1 : 0);
}
