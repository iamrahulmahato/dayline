import type { TaskStatus } from "@/lib/tasks";

/**
 * The rules every task write follows, in one pure function so they're easy
 * to test:
 *
 * - A done task has a completion time, no Top 3 place, and no reminder.
 * - A reminder is armed when a task is created or its time changes, and
 *   re-armed when a done task is reopened: the due time minus the lead time,
 *   or none if that time has passed. A reminder time written on purpose
 *   (snooze, or the reminder job booking a repeat) is kept as written.
 * - A new time, or reopening, starts the repeat count again.
 */

export type TaskState = {
  status: TaskStatus;
  due_on: string | null;
  due_at: Date | null;
  top_rank: number | null;
  remind_at: Date | null;
  nag_count: number;
  completed_at: Date | null;
};

export class TaskRuleError extends Error {}

function sameTime(a: Date | null, b: Date | null): boolean {
  return (a?.getTime() ?? null) === (b?.getTime() ?? null);
}

export function applyTaskRules(
  before: TaskState | null,
  after: TaskState,
  options: { now: Date; leadMinutes: number; remindAtGiven?: boolean },
): TaskState {
  if (after.due_at !== null && after.due_on === null) throw new TaskRuleError("A time needs a day.");
  const next: TaskState = { ...after };

  if (next.status === "done") {
    next.completed_at = before?.status === "done" ? (before.completed_at ?? options.now) : (next.completed_at ?? options.now);
    next.top_rank = null;
    next.remind_at = null;
    return next;
  }

  next.completed_at = null;
  let rearm: boolean;
  if (before === null) {
    rearm = !options.remindAtGiven;
    next.nag_count = 0;
  } else {
    const newTime = !sameTime(before.due_at, next.due_at);
    if (newTime || before.status === "done") next.nag_count = 0;
    rearm = options.remindAtGiven ? false : newTime || before.status === "done";
  }

  if (rearm) {
    next.remind_at =
      next.due_at === null || next.due_at.getTime() <= options.now.getTime()
        ? null
        : new Date(next.due_at.getTime() - options.leadMinutes * 60_000);
  }
  return next;
}
