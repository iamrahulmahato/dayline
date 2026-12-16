import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

/*
 * The data layer against a real MongoDB: the server on this computer, in a
 * separate database that is dropped afterwards. Skipped when no MongoDB is
 * running (start the MongoDB service, or set TEST_MONGODB_URI).
 */
const URI = process.env.TEST_MONGODB_URI ?? "mongodb://127.0.0.1:27017";
const DB = "super_todo_test";

async function reachable(): Promise<boolean> {
  const probe = new MongoClient(URI, { serverSelectionTimeoutMS: 1500 });
  try {
    await probe.connect();
    await probe.db("admin").command({ ping: 1 });
    return true;
  } catch {
    return false;
  } finally {
    await probe.close().catch(() => undefined);
  }
}

const available = await reachable();
process.env.MONGODB_URI = URI;
process.env.MONGODB_DB = DB;
delete process.env.DEMO_ID;

const { closeDatabase, collections, database } = await import("@/lib/server/mongo");
const store = await import("@/lib/server/task-store");
const users = await import("@/lib/server/users");
const { claimDueReminders, claimDueReviews } = await import("@/lib/server/claims");
const { overLimit, clearLimit } = await import("@/lib/server/rate-limit");

const MIN = 60_000;

async function newUser(id = `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`) {
  return users.createAccount(id, "password-1234", { timezone: "Europe/London" });
}

function task(fields: Partial<Parameters<typeof store.insertTask>[1]> = {}) {
  return {
    id: randomUUID(),
    title: "A task",
    notes: "",
    priority: "low" as const,
    due_on: "2026-12-14",
    due_at: null,
    estimate_minutes: null,
    steps: [],
    top_rank: null,
    ...fields,
  };
}

describe.skipIf(!available)("MongoDB data layer", () => {
  beforeEach(async () => {
    const db = await database();
    await Promise.all(["users", "tasks", "sessions", "focus_sessions", "login_attempts"].map((c) => db.collection(c).deleteMany({})));
  });

  afterAll(async () => {
    const db = await database();
    await db.dropDatabase();
    await closeDatabase();
  });

  it("makes IDs unique regardless of case, and checks passwords", async () => {
    await users.createAccount("Rahul", "password-1234");
    await expect(users.createAccount("rahul", "another-pass")).rejects.toBeInstanceOf(users.LoginIdTakenError);
    expect((await users.checkLogin("RAHUL", "password-1234"))?.login_id).toBe("rahul");
    expect(await users.checkLogin("rahul", "wrong-password")).toBeNull();
    expect(await users.checkLogin("nobody", "password-1234")).toBeNull();
  });

  it("keeps each user's tasks to themselves", async () => {
    const a = await newUser();
    const b = await newUser();
    const t = task();
    await store.insertTask(a._id, t);
    expect(await store.patchTask(b._id, t.id, { title: "Taken over" })).toBeNull();
    await store.removeTask(b._id, t.id);
    expect((await store.listTasks(a._id, Date.now())).map((x) => x.title)).toEqual(["A task"]);
    expect(await store.listTasks(b._id, Date.now())).toEqual([]);
  });

  it("returns the first save when a create is retried", async () => {
    const u = await newUser();
    const t = task({ title: "Once" });
    expect((await store.insertTask(u._id, t)).created).toBe(true);
    const again = await store.insertTask(u._id, { ...t, title: "Twice" });
    expect(again.created).toBe(false);
    expect(again.task.title).toBe("Once");
  });

  it("allows each Top 3 place once, and reorders without tripping", async () => {
    const u = await newUser();
    const [x, y, z] = [task({ title: "x", top_rank: 1 }), task({ title: "y", top_rank: 2 }), task({ title: "z" })];
    for (const t of [x, y, z]) await store.insertTask(u._id, t);
    await expect(store.patchTask(u._id, z.id, { top_rank: 1 })).rejects.toBeInstanceOf(store.TopTakenError);
    await store.setTopThree(u._id, [z.id, x.id, y.id]);
    const ranks = Object.fromEntries((await store.listTasks(u._id, Date.now())).map((t) => [t.title, t.top_rank]));
    expect(ranks).toEqual({ x: 2, y: 3, z: 1 });
  });

  it("claims a due reminder once, even when two runs overlap, and books the repeat", async () => {
    const u = await newUser();
    const t = task({ due_at: new Date(Date.now() + 60 * MIN).toISOString() });
    await store.insertTask(u._id, t);
    const c = await collections();
    await c.tasks.updateOne({ _id: t.id }, { $set: { remind_at: new Date(Date.now() - MIN) } });

    const now = new Date();
    const [first, second] = await Promise.all([claimDueReminders(100, now), claimDueReminders(100, now)]);
    expect(first.length + second.length).toBe(1);
    const claimed = [...first, ...second][0];
    expect(claimed.repeat_number).toBe(0);
    expect(claimed.repeats_on).toBe(true);
    const after = await c.tasks.findOne({ _id: t.id });
    expect(after?.nag_count).toBe(1);
    expect(after?.remind_at?.getTime()).toBe(now.getTime() + 15 * MIN);
  });

  it("stops after three repeats", async () => {
    const u = await newUser();
    const t = task({ due_at: new Date(Date.now() + 60 * MIN).toISOString() });
    await store.insertTask(u._id, t);
    const c = await collections();
    const sent: number[] = [];
    for (let i = 0; i < 5; i++) {
      await c.tasks.updateOne({ _id: t.id, remind_at: { $ne: null } }, { $set: { remind_at: new Date(Date.now() - MIN) } });
      sent.push(...(await claimDueReminders()).map((r) => r.repeat_number));
    }
    expect(sent).toEqual([0, 1, 2, 3]);
    expect((await c.tasks.findOne({ _id: t.id }))?.remind_at).toBeNull();
  });

  it("snoozing reminds exactly at the new time and starts the count again", async () => {
    const u = await newUser();
    const t = task({ due_at: new Date(Date.now() + 5 * MIN).toISOString() });
    await store.insertTask(u._id, t);
    const c = await collections();
    await c.tasks.updateOne({ _id: t.id }, { $set: { nag_count: 2 } });
    const until = new Date(Date.now() + 60 * MIN);
    const doc = await store.patchTask(u._id, t.id, { due_at: until.toISOString(), due_on: "2026-12-14", remind_at: until });
    expect(doc?.remind_at?.getTime()).toBe(until.getTime());
    expect(doc?.nag_count).toBe(0);
  });

  it("moves to tomorrow free Top 3 places, and an undo can hand them back", async () => {
    const u = await newUser();
    const t = task({ title: "Report", top_rank: 1 });
    await store.insertTask(u._id, t);
    await store.moveTasks(u._id, [{ id: t.id, due_on: "2026-12-15", due_at: null, top_rank: null }]);
    expect((await store.listTasks(u._id, Date.now()))[0].top_rank).toBeNull();
    await store.moveTasks(u._id, [{ id: t.id, due_on: "2026-12-14", due_at: null, top_rank: 1 }]);
    expect((await store.listTasks(u._id, Date.now()))[0].top_rank).toBe(1);
  });

  it("sends the evening check-in once per local day", async () => {
    const u = await newUser();
    await users.updateProfile(u._id, { review_minutes: 0 });
    await store.insertTask(u._id, task({ due_on: new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London" }).format(new Date()) }));
    const [first, second] = [await claimDueReviews(), await claimDueReviews()];
    expect(first.map((r) => [r.user_id, r.open_count])).toEqual([[u._id, 1]]);
    expect(second).toEqual([]);
  });

  it("counts days in a row up to yesterday", async () => {
    const u = await newUser();
    const c = await collections();
    const day = 24 * 60 * MIN;
    for (const ago of [1, 2, 4]) {
      const t = task({ title: `done ${ago}` });
      await store.insertTask(u._id, t);
      await c.tasks.updateOne({ _id: t.id }, { $set: { status: "done", completed_at: new Date(Date.now() - ago * day) } });
    }
    expect((await users.loadStats(u._id, "Europe/London")).streak_before_today).toBe(2);
  });

  it("refuses a day window shorter than an hour", async () => {
    const u = await newUser();
    await expect(users.updateProfile(u._id, { day_start_minutes: 600, day_end_minutes: 630 })).rejects.toBeInstanceOf(
      users.DayWindowError,
    );
  });

  it("deleting an account removes everything in it", async () => {
    const u = await newUser();
    await store.insertTask(u._id, task());
    await users.deleteAccount(u._id);
    const c = await collections();
    expect(await c.users.countDocuments({ _id: u._id })).toBe(0);
    expect(await c.tasks.countDocuments({ user_id: u._id })).toBe(0);
  });

  it("limits attempts within a window", async () => {
    const key = `test:${randomUUID()}`;
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await overLimit(key, 3, 60_000));
    expect(results).toEqual([false, false, false, true]);
    await clearLimit(key);
    expect(await overLimit(key, 3, 60_000)).toBe(false);
  });
});
