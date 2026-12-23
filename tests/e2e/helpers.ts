import { createHash, randomBytes, randomUUID } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { MongoClient, type Db } from "mongodb";
import type { Page } from "@playwright/test";

export const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const SESSION_COOKIE = "st_session";

function env(): Record<string, string> {
  const values: Record<string, string> = {};
  if (!existsSync(".env.local")) return values;
  for (const line of readFileSync(".env.local", "utf8").split(/\r?\n/)) {
    const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
    if (match) values[match[1]] = match[2];
  }
  return values;
}

/**
 * These tests create and wipe data, so they only run against MongoDB on this
 * computer, never an online cluster. The app under test must use the same
 * database (start it with the same MONGODB_URI).
 */
function target(): { uri: string; name: string } {
  const e = env();
  const local = (uri: string | undefined) => !!uri && /^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?(\/|$)/.test(uri);
  const uri = process.env.E2E_MONGODB_URI ?? (local(e.MONGODB_URI) ? e.MONGODB_URI : "mongodb://127.0.0.1:27017");
  if (!local(uri)) throw new Error("E2E tests only run against MongoDB on this computer.");
  return { uri, name: process.env.E2E_MONGODB_DB ?? e.MONGODB_DB ?? "super_todo" };
}

let connection: Promise<Db> | null = null;

export function db(): Promise<Db> {
  if (!connection) {
    const { uri, name } = target();
    connection = new MongoClient(uri).connect().then((client) => client.db(name));
  }
  return connection;
}

export type TaskRow = {
  id: string;
  title: string;
  status: "open" | "done";
  priority: string;
  due_on: string | null;
  due_at: string | null;
  remind_at: string | null;
  reminded_at: string | null;
  nag_count: number;
  top_rank: number | null;
  estimate_minutes: number | null;
  steps: { id: string; title: string; done: boolean }[];
  completed_at: string | null;
};

export type UserRow = {
  id: string;
  login_id: string;
  day_start_minutes: number;
  day_end_minutes: number;
  nag_minutes: number;
  review_minutes: number | null;
  timezone: string;
};

/** A stored document with ISO strings for dates, like the API returns. */
function toRow<T>(doc: Record<string, unknown>): T {
  const row: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(doc)) row[key === "_id" ? "id" : key] = value instanceof Date ? value.toISOString() : value;
  return row as T;
}

export async function ensureUser(loginId: string, displayName = ""): Promise<string> {
  const users = (await db()).collection("users");
  const existing = await users.findOne<{ _id: string }>({ login_id: loginId });
  if (existing) {
    await users.updateOne({ _id: existing._id } as never, { $set: { display_name: displayName, timezone: "Europe/London" } });
    return existing._id;
  }
  const id = randomUUID();
  const now = new Date();
  await users.insertOne({
    _id: id,
    login_id: loginId,
    // Tests sign in with a session cookie, so this account has no usable password.
    password_hash: "!",
    display_name: displayName,
    timezone: "Europe/London",
    remind_lead_minutes: 0,
    day_start_minutes: 480,
    day_end_minutes: 1320,
    nag_minutes: 15,
    review_minutes: 1260,
    review_sent_on: null,
    telegram_chat_id: null,
    telegram_username: null,
    created_at: now,
    updated_at: now,
  } as never);
  return id;
}

export async function getUser(userId: string): Promise<UserRow | null> {
  const doc = await (await db()).collection("users").findOne({ _id: userId } as never);
  return doc ? toRow<UserRow>(doc) : null;
}

export async function updateUser(userId: string, fields: Record<string, unknown>) {
  await (await db()).collection("users").updateOne({ _id: userId } as never, { $set: fields });
}

/** Every test run comes from the same address, so start sign-in tests with fresh attempt counters. */
export async function clearRateLimits() {
  await (await db()).collection("login_attempts").deleteMany({});
}

/** Removes an account made during a test, with everything in it. */
export async function deleteUserByLogin(loginId: string) {
  const d = await db();
  const user = await d.collection("users").findOne<{ _id: string }>({ login_id: loginId });
  if (!user) return;
  for (const name of ["tasks", "sessions", "focus_sessions", "push_subscriptions"]) {
    await d.collection(name).deleteMany({ user_id: user._id });
  }
  await d.collection("users").deleteOne({ _id: user._id } as never);
}

/** Signs in by handing the browser a real session cookie, then opens Today. */
export async function signIn(page: Page, loginId: string) {
  const d = await db();
  const user = await d.collection("users").findOne<{ _id: string }>({ login_id: loginId });
  if (!user) throw new Error(`No test user ${loginId}`);
  const token = randomBytes(32).toString("base64url");
  await d.collection("sessions").insertOne({
    _id: createHash("sha256").update(token).digest("base64url"),
    user_id: user._id,
    created_at: new Date(),
    expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
  } as never);
  await page.context().addCookies([{ name: SESSION_COOKIE, value: token, url: BASE_URL, httpOnly: true, sameSite: "Lax" }]);
  await page.goto("/today");
  await page.waitForURL("**/today");
  await settled(page);
}

/** Opens quick add with the + in the bottom menu, and returns its text field (focused). */
export async function openQuickAdd(page: Page) {
  await page.getByRole("navigation", { name: "Lists" }).getByRole("button", { name: "Add a task" }).click();
  const input = page.getByRole("textbox", { name: "Add a task" });
  await input.waitFor({ state: "visible" });
  await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Add a task");
  return input;
}

/** The list streams in after the static shell; wait until it has replaced the placeholder. */
export async function settled(page: Page) {
  await page.waitForFunction(() => !document.querySelector('div[hidden][id^="S:"]') && !!document.querySelector("main#list"));
}

export async function findTask(userId: string, title: string): Promise<TaskRow | null> {
  const doc = await (await db()).collection("tasks").findOne({ user_id: userId, title });
  return doc ? toRow<TaskRow>(doc) : null;
}

export async function updateTaskRow(id: string, fields: Record<string, unknown>) {
  await (await db()).collection("tasks").updateOne({ _id: id } as never, { $set: fields });
}

/** Titles of the Top 3, in order. */
export async function topTitles(userId: string): Promise<string> {
  const docs = await (await db())
    .collection("tasks")
    .find({ user_id: userId, top_rank: { $ne: null } })
    .sort({ top_rank: 1 })
    .toArray();
  return docs.map((d) => d.title).join(", ");
}

export async function focusSessions(userId: string): Promise<{ task_id: string | null; minutes: number }[]> {
  const docs = await (await db()).collection("focus_sessions").find({ user_id: userId }).toArray();
  return docs.map((d) => ({ task_id: d.task_id ?? null, minutes: d.minutes }));
}

export async function clearFocus(userId: string) {
  await (await db()).collection("focus_sessions").deleteMany({ user_id: userId });
}

type Seed = {
  title: string;
  dayOffset?: number | null;
  at?: [number, number] | null;
  /** Due this many minutes from now (negative for the past). Overrides dayOffset and at. */
  inMinutes?: number;
  /** Done this many minutes ago. */
  doneMinutesAgo?: number;
  priority?: "high" | "medium" | "low";
  estimate?: number;
  steps?: [string, boolean][];
  top?: number;
  doneAt?: [number, number, number?];
  notes?: string;
};

/** Wall time in London as an instant, `days` from today. */
function londonInstant(days: number, hour: number, minute: number): Date {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date());
  const [y, m, d] = today.split("-").map(Number);
  const guess = Date.UTC(y, m - 1, d + days, hour, minute);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/London",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(guess);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const offset = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute")) - guess;
  return new Date(guess - offset);
}

/** Today in London plus `days`, as YYYY-MM-DD. */
export function londonDay(days: number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date(Date.now() + days * 86_400_000));
}

const londonKey = (ms: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date(ms));

/** Replaces the user's tasks with these, stored the way the app stores them. */
export async function resetTasks(userId: string, seeds: Seed[] = []) {
  const tasks = (await db()).collection("tasks");
  await tasks.deleteMany({ user_id: userId });
  if (seeds.length === 0) return;
  const now = Date.now();
  const docs = seeds.map((s, i) => {
    const relative = s.inMinutes !== undefined ? now + s.inMinutes * 60_000 : null;
    const doneMs = s.doneMinutesAgo !== undefined ? now - s.doneMinutesAgo * 60_000 : null;
    const dueAt =
      relative !== null
        ? new Date(Math.round(relative / 300_000) * 300_000)
        : s.at && s.dayOffset !== null && s.dayOffset !== undefined
          ? londonInstant(s.dayOffset, s.at[0], s.at[1])
          : null;
    const done = s.doneAt !== undefined || doneMs !== null;
    const created = new Date(now - (seeds.length - i) * 60_000);
    return {
      _id: randomUUID(),
      user_id: userId,
      title: s.title,
      notes: s.notes ?? "",
      status: done ? "done" : "open",
      priority: s.priority ?? "low",
      due_on:
        relative !== null
          ? londonKey(relative)
          : s.dayOffset === null || s.dayOffset === undefined
            ? null
            : londonDay(s.dayOffset),
      due_at: dueAt,
      estimate_minutes: s.estimate ?? null,
      steps: (s.steps ?? []).map(([title, stepDone], j) => ({
        id: `00000000-0000-4000-8000-${String(i * 100 + j).padStart(12, "0")}`,
        title,
        done: stepDone,
      })),
      top_rank: done ? null : (s.top ?? null),
      remind_at: !done && dueAt && dueAt.getTime() > now ? dueAt : null,
      reminded_at: null,
      nag_count: 0,
      completed_at: doneMs !== null ? new Date(doneMs) : s.doneAt ? londonInstant(s.doneAt[2] ?? 0, s.doneAt[0], s.doneAt[1]) : null,
      created_at: created,
      updated_at: created,
    };
  });
  await tasks.insertMany(docs as never);
}

/** A realistic day: Top 3, a few loose tasks, two already done, some later. */
export const SAMPLE_DAY: Seed[] = [
  {
    title: "Finish the quarterly report draft",
    dayOffset: 0,
    at: [16, 0],
    priority: "high",
    estimate: 60,
    steps: [
      ["Pull the numbers", true],
      ["Write the summary", true],
      ["Charts", false],
      ["Send to Priya", false],
      ["Final read", false],
    ],
    top: 1,
  },
  { title: "Call the dentist about Thursday", dayOffset: 0, estimate: 15, top: 2 },
  { title: "Book train tickets to Leeds", dayOffset: 1, priority: "medium", top: 3 },
  { title: "Reply to Maya about the venue", dayOffset: 0, at: [9, 0] },
  { title: "Pick up the dry cleaning", dayOffset: 0, at: [18, 0], estimate: 15 },
  { title: "Pay the electricity bill", dayOffset: 0, priority: "medium" },
  { title: "Water the plants", dayOffset: 0 },
  { title: "Morning run", dayOffset: 0, doneAt: [7, 40] },
  { title: "Send the invoice to Ortega & Co", dayOffset: 0, doneAt: [10, 5] },
  { title: "Dinner with Sam", dayOffset: 1, at: [19, 30] },
  { title: "Renew the passport", dayOffset: 2, priority: "high", estimate: 30 },
  { title: "Team planning", dayOffset: 3, at: [10, 0], estimate: 60 },
  { title: "Read The Overstory", dayOffset: null },
  { title: "Fix the bike light", dayOffset: null, estimate: 30 },
  { title: "Sort the photo backup", dayOffset: 0, doneAt: [21, 10, -1] },
];
