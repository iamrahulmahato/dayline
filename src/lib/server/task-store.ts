import "server-only";
import { randomUUID } from "node:crypto";
import { describeParsed, parsedDueAt, parseTask } from "@/lib/parse";
import { DONE_WINDOW_DAYS, type Priority, type Step, type Task, type TaskStatus } from "@/lib/tasks";
import { addDays, dateKey, snoozeOneHour, zonedParts, zonedTimeToUtc } from "@/lib/time";
import { collections, duplicateKey, type Collections, type TaskDoc } from "./mongo";
import { applyTaskRules } from "./task-rules";

/** Tasks in MongoDB. Every function takes the owner's id and only touches that user's tasks. */

export class TopTakenError extends Error {
  constructor() {
    super("That Top 3 slot is taken.");
  }
}

export type NewTask = {
  id: string;
  title: string;
  notes: string;
  priority: Priority;
  due_on: string | null;
  due_at: string | null;
  estimate_minutes: number | null;
  steps: Step[];
  top_rank: number | null;
};

export type TaskPatch = Partial<{
  title: string;
  notes: string;
  priority: Priority;
  due_on: string | null;
  due_at: string | null;
  estimate_minutes: number | null;
  steps: Step[];
  top_rank: number | null;
  status: TaskStatus;
}> & {
  /** Set on purpose (snooze); otherwise the rules work it out. */
  remind_at?: Date | null;
};

export function toTask(doc: TaskDoc): Task {
  return {
    id: doc._id,
    title: doc.title,
    notes: doc.notes,
    status: doc.status,
    priority: doc.priority,
    due_on: doc.due_on,
    due_at: doc.due_at ? doc.due_at.toISOString() : null,
    estimate_minutes: doc.estimate_minutes,
    steps: Array.isArray(doc.steps) ? doc.steps : [],
    top_rank: doc.top_rank,
    completed_at: doc.completed_at ? doc.completed_at.toISOString() : null,
    created_at: doc.created_at.toISOString(),
    updated_at: doc.updated_at.toISOString(),
  };
}

async function leadMinutes(c: Collections, userId: string): Promise<number> {
  const user = await c.users.findOne({ _id: userId }, { projection: { remind_lead_minutes: 1 } });
  return user?.remind_lead_minutes ?? 0;
}

async function userZone(c: Collections, userId: string): Promise<string> {
  const user = await c.users.findOne({ _id: userId }, { projection: { timezone: 1 } });
  return user?.timezone ?? "UTC";
}

/** Adds a task. A retried add with the same id returns the task saved the first time. */
export async function insertTask(userId: string, input: NewTask, now = new Date()): Promise<{ task: Task; created: boolean }> {
  const c = await collections();
  const state = applyTaskRules(
    null,
    {
      status: "open",
      due_on: input.due_on,
      due_at: input.due_at ? new Date(input.due_at) : null,
      top_rank: input.top_rank,
      remind_at: null,
      nag_count: 0,
      completed_at: null,
    },
    { now, leadMinutes: await leadMinutes(c, userId) },
  );
  const doc: TaskDoc = {
    _id: input.id,
    user_id: userId,
    title: input.title,
    notes: input.notes,
    priority: input.priority,
    estimate_minutes: input.estimate_minutes,
    steps: input.steps,
    reminded_at: null,
    created_at: now,
    updated_at: now,
    ...state,
  };
  try {
    await c.tasks.insertOne(doc);
    return { task: toTask(doc), created: true };
  } catch (err) {
    const key = duplicateKey(err);
    if (key === "_id") {
      const existing = await c.tasks.findOne({ _id: input.id, user_id: userId });
      if (existing) return { task: toTask(existing), created: false };
    }
    if (key?.includes("top_rank")) throw new TopTakenError();
    throw err;
  }
}

/**
 * Changes a task and keeps its status, Top 3 place, and reminder consistent.
 * Returns null when the task isn't the user's (or isn't open, with onlyOpen).
 */
export async function patchTask(
  userId: string,
  id: string,
  patch: TaskPatch,
  options: { now?: Date; onlyOpen?: boolean } = {},
): Promise<TaskDoc | null> {
  const now = options.now ?? new Date();
  const c = await collections();
  const lead = await leadMinutes(c, userId);
  for (let attempt = 0; attempt < 3; attempt++) {
    const before = await c.tasks.findOne({ _id: id, user_id: userId });
    if (!before || (options.onlyOpen && before.status !== "open")) return null;
    const remindAtGiven =
      patch.remind_at !== undefined && (patch.remind_at?.getTime() ?? null) !== (before.remind_at?.getTime() ?? null);
    const state = applyTaskRules(
      before,
      {
        status: patch.status ?? before.status,
        due_on: patch.due_on !== undefined ? patch.due_on : before.due_on,
        due_at: patch.due_at !== undefined ? (patch.due_at === null ? null : new Date(patch.due_at)) : before.due_at,
        top_rank: patch.top_rank !== undefined ? patch.top_rank : before.top_rank,
        remind_at: patch.remind_at !== undefined ? patch.remind_at : before.remind_at,
        nag_count: before.nag_count,
        completed_at: before.completed_at,
      },
      { now, leadMinutes: lead, remindAtGiven },
    );
    const set: Partial<TaskDoc> = { ...state, updated_at: now };
    if (patch.title !== undefined) set.title = patch.title;
    if (patch.notes !== undefined) set.notes = patch.notes;
    if (patch.priority !== undefined) set.priority = patch.priority;
    if (patch.estimate_minutes !== undefined) set.estimate_minutes = patch.estimate_minutes;
    if (patch.steps !== undefined) set.steps = patch.steps;
    try {
      // Matching updated_at too: if something else changed the task in
      // between, read it again so the rules see the latest version.
      const after = await c.tasks.findOneAndUpdate(
        { _id: id, user_id: userId, updated_at: before.updated_at },
        { $set: set },
        { returnDocument: "after" },
      );
      if (after) return after;
    } catch (err) {
      if (duplicateKey(err)?.includes("top_rank")) throw new TopTakenError();
      throw err;
    }
  }
  throw new Error("The task kept changing. Try again.");
}

export async function removeTask(userId: string, id: string): Promise<void> {
  const c = await collections();
  await c.tasks.deleteOne({ _id: id, user_id: userId });
}

/** Open tasks, plus tasks done in the last two weeks. */
export async function listTasks(userId: string, now: number): Promise<Task[]> {
  const c = await collections();
  const since = new Date(now - DONE_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const [open, done] = await Promise.all([
    c.tasks.find({ user_id: userId, status: "open" }).sort({ created_at: 1 }).limit(1000).toArray(),
    c.tasks
      .find({ user_id: userId, status: "done", completed_at: { $gte: since } })
      .sort({ completed_at: -1 })
      .limit(300)
      .toArray(),
  ]);
  return [...open, ...done].map(toTask);
}

/** Replaces the Top 3 with these tasks, in order. Clears first, so the unique index never trips. */
export async function setTopThree(userId: string, ids: string[], now = new Date()): Promise<void> {
  const c = await collections();
  await c.tasks.updateMany({ user_id: userId, top_rank: { $ne: null } }, { $set: { top_rank: null, updated_at: now } });
  for (let i = 0; i < ids.length; i++) {
    await c.tasks.updateOne({ _id: ids[i], user_id: userId, status: "open" }, { $set: { top_rank: i + 1, updated_at: now } });
  }
}

export type Move = { id: string; due_on?: string | null; due_at?: string | null; top_rank?: number | null };

/** Several moves at once ("Use this plan", "Move all to tomorrow", and their Undo). Open tasks only. */
export async function moveTasks(userId: string, moves: Move[], now = new Date()): Promise<Task[]> {
  const moved: Task[] = [];
  // One by one: an Undo can hand Top 3 places back, and the unique index
  // must never see two tasks holding the same place.
  for (const { id, ...patch } of moves) {
    const doc = await patchTask(userId, id, patch, { now, onlyOpen: true });
    if (doc) moved.push(toTask(doc));
  }
  return moved;
}

/** When the reminder lead time changes, move reminders that haven't gone out yet. */
export async function rearmReminders(userId: string, lead: number, now = new Date()): Promise<void> {
  const c = await collections();
  await c.tasks.updateMany(
    { user_id: userId, status: "open", nag_count: 0, remind_at: { $ne: null }, due_at: { $gt: now } },
    [{ $set: { remind_at: { $dateSubtract: { startDate: "$due_at", unit: "minute", amount: lead } }, updated_at: now } }],
  );
}

// For notification buttons and the Telegram bot ------------------------------

type Changed = { id: string; title: string };

export async function completeForUser(userId: string, taskId: string): Promise<Changed | null> {
  const doc = await patchTask(userId, taskId, { status: "done" }, { onlyOpen: true });
  return doc ? { id: doc._id, title: doc.title } : null;
}

/** Moves a task one hour ahead and reminds again then. */
export async function snoozeHourForUser(
  userId: string,
  taskId: string,
  now = Date.now(),
): Promise<(Changed & { until: number; timeZone: string }) | null> {
  const c = await collections();
  const timeZone = await userZone(c, userId);
  const until = snoozeOneHour(now);
  const doc = await patchTask(
    userId,
    taskId,
    { due_at: new Date(until).toISOString(), due_on: dateKey(until, timeZone), remind_at: new Date(until) },
    { now: new Date(now), onlyOpen: true },
  );
  return doc ? { id: doc._id, title: doc.title, until, timeZone } : null;
}

/** Creates a task from a typed message, e.g. "buy milk tomorrow 9am". Defaults to today. */
export async function createFromText(
  userId: string,
  text: string,
  now = Date.now(),
): Promise<{ id: string; title: string; when: string } | null> {
  const c = await collections();
  const timeZone = await userZone(c, userId);
  const parsed = parseTask(text, now, timeZone);
  const title = (parsed.title || text).trim().slice(0, 300);
  if (!title) return null;
  const dueOn = parsed.dueOn ?? dateKey(now, timeZone);
  const dueAt = parsedDueAt(parsed, timeZone);
  try {
    const { task } = await insertTask(
      userId,
      {
        id: randomUUID(),
        title,
        notes: "",
        priority: parsed.priority ?? "low",
        due_on: dueOn,
        due_at: dueAt === null ? null : new Date(dueAt).toISOString(),
        estimate_minutes: parsed.estimate,
        steps: [],
        top_rank: null,
      },
      new Date(now),
    );
    const labels = describeParsed({ ...parsed, dueOn }, now, timeZone).map((l) => l.label);
    return { id: task.id, title: task.title, when: labels.join(" · ") };
  } catch (err) {
    console.error("telegram: create failed", (err as Error).message);
    return null;
  }
}

/** Deletes a task the bot just created, when its Undo button is tapped within an hour. */
export async function deleteRecentForUser(userId: string, taskId: string): Promise<Changed | null> {
  const c = await collections();
  const since = new Date(Date.now() - 60 * 60_000);
  const doc = await c.tasks.findOneAndDelete({ _id: taskId, user_id: userId, created_at: { $gte: since } });
  return doc ? { id: doc._id, title: doc.title } : null;
}

/** Moves every open task from today and earlier to tomorrow, keeping times of day. */
export async function moveLeftToTomorrow(userId: string, now = Date.now()): Promise<number> {
  const c = await collections();
  const timeZone = await userZone(c, userId);
  const today = dateKey(now, timeZone);
  const tomorrow = addDays(today, 1);
  const left = await c.tasks
    .find({ user_id: userId, status: "open", due_on: { $ne: null, $lte: today } }, { projection: { due_at: 1 } })
    .limit(200)
    .toArray();
  const moves: Move[] = left.map((t) => {
    let dueAt: string | null = null;
    if (t.due_at) {
      const p = zonedParts(t.due_at.getTime(), timeZone);
      dueAt = new Date(zonedTimeToUtc(tomorrow, p.hour, p.minute, timeZone)).toISOString();
    }
    return { id: t._id, due_on: tomorrow, due_at: dueAt, top_rank: null };
  });
  const moved = await moveTasks(userId, moves, new Date(now));
  return moved.length;
}
