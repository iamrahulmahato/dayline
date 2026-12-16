import "server-only";
import { MongoClient, MongoServerError, type Collection, type Db } from "mongodb";
import type { Priority, Step, TaskStatus } from "@/lib/tasks";
import { demoAccount, mongoDbName, mongoUri } from "./env";

/*
 * MongoDB holds everything: accounts, sessions, tasks, and the rest.
 * There is no row level security, so every query on user data filters by
 * user_id. Ids are UUID strings (tasks get theirs from the client).
 */

export type UserDoc = {
  _id: string;
  /** Lowercase sign-in ID, unique. */
  login_id: string;
  password_hash: string;
  display_name: string;
  timezone: string;
  remind_lead_minutes: number;
  day_start_minutes: number;
  day_end_minutes: number;
  nag_minutes: number;
  review_minutes: number | null;
  /** Local day the last evening check-in went out. */
  review_sent_on: string | null;
  telegram_chat_id: number | null;
  telegram_username: string | null;
  created_at: Date;
  updated_at: Date;
};

export type SessionDoc = {
  /** SHA-256 of the cookie token, so a database leak can't be replayed as a cookie. */
  _id: string;
  user_id: string;
  created_at: Date;
  expires_at: Date;
};

export type TaskDoc = {
  _id: string;
  user_id: string;
  title: string;
  notes: string;
  status: TaskStatus;
  priority: Priority;
  due_on: string | null;
  due_at: Date | null;
  estimate_minutes: number | null;
  steps: Step[];
  top_rank: number | null;
  remind_at: Date | null;
  reminded_at: Date | null;
  /** Reminders sent since the time was last set. */
  nag_count: number;
  completed_at: Date | null;
  created_at: Date;
  updated_at: Date;
};

export type PushDoc = {
  _id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  created_at: Date;
};

export type FocusDoc = {
  _id: string;
  user_id: string;
  task_id: string | null;
  started_at: Date;
  minutes: number;
  created_at: Date;
};

export type LinkCodeDoc = { _id: string; user_id: string; expires_at: Date };

export type AttemptDoc = { _id: string; count: number; expires_at: Date };

type Cache = { client: MongoClient | null; db: Promise<Db> | null; ready: Promise<void> | null };

// One client per server process, kept across hot reloads in development.
const holder = globalThis as unknown as { __superTodoMongo?: Cache };
const cache: Cache = (holder.__superTodoMongo ??= { client: null, db: null, ready: null });

function connect(): Promise<Db> {
  if (!cache.db) {
    const client = new MongoClient(mongoUri(), {
      appName: "super-todo",
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 8000,
    });
    cache.client = client;
    cache.db = client
      .connect()
      .then((c) => c.db(mongoDbName()))
      .catch((err: unknown) => {
        cache.db = null;
        cache.client = null;
        throw err;
      });
  }
  return cache.db;
}

async function ensureIndexes(db: Db) {
  await Promise.all([
    db.collection("users").createIndexes([
      { key: { login_id: 1 }, name: "login_id_unique", unique: true },
      {
        key: { telegram_chat_id: 1 },
        name: "telegram_chat_unique",
        unique: true,
        partialFilterExpression: { telegram_chat_id: { $type: "number" } },
      },
    ]),
    db.collection("sessions").createIndexes([
      { key: { expires_at: 1 }, name: "expires_ttl", expireAfterSeconds: 0 },
      { key: { user_id: 1 }, name: "user" },
    ]),
    db.collection("tasks").createIndexes([
      { key: { user_id: 1, status: 1, created_at: 1 }, name: "user_status_created" },
      { key: { user_id: 1, status: 1, completed_at: -1 }, name: "user_status_completed" },
      { key: { remind_at: 1 }, name: "remind_due", partialFilterExpression: { remind_at: { $type: "date" } } },
      {
        key: { user_id: 1, top_rank: 1 },
        name: "top_rank_unique",
        unique: true,
        partialFilterExpression: { top_rank: { $type: "number" } },
      },
    ]),
    db.collection("push_subscriptions").createIndexes([
      { key: { endpoint: 1 }, name: "endpoint_unique", unique: true },
      { key: { user_id: 1 }, name: "user" },
    ]),
    db.collection("focus_sessions").createIndexes([{ key: { user_id: 1, started_at: -1 }, name: "user_started" }]),
    db.collection("telegram_link_codes").createIndexes([
      { key: { expires_at: 1 }, name: "expires_ttl", expireAfterSeconds: 0 },
      { key: { user_id: 1 }, name: "user" },
    ]),
    db.collection("login_attempts").createIndexes([
      { key: { expires_at: 1 }, name: "expires_ttl", expireAfterSeconds: 0 },
    ]),
  ]);
}

/** The database, with its indexes (and the test account, when configured) in place. */
export async function database(): Promise<Db> {
  const db = await connect();
  if (!cache.ready) {
    cache.ready = (async () => {
      await ensureIndexes(db);
      if (demoAccount()) {
        const { ensureDemoAccount } = await import("./demo");
        await ensureDemoAccount(db);
      }
    })().catch((err: unknown) => {
      cache.ready = null;
      throw err;
    });
  }
  await cache.ready;
  return db;
}

export type Collections = {
  users: Collection<UserDoc>;
  sessions: Collection<SessionDoc>;
  tasks: Collection<TaskDoc>;
  push: Collection<PushDoc>;
  focus: Collection<FocusDoc>;
  linkCodes: Collection<LinkCodeDoc>;
  attempts: Collection<AttemptDoc>;
};

export function collectionsOf(db: Db): Collections {
  return {
    users: db.collection<UserDoc>("users"),
    sessions: db.collection<SessionDoc>("sessions"),
    tasks: db.collection<TaskDoc>("tasks"),
    push: db.collection<PushDoc>("push_subscriptions"),
    focus: db.collection<FocusDoc>("focus_sessions"),
    linkCodes: db.collection<LinkCodeDoc>("telegram_link_codes"),
    attempts: db.collection<AttemptDoc>("login_attempts"),
  };
}

export async function collections(): Promise<Collections> {
  return collectionsOf(await database());
}

/** Closes the connection. Tests only; the app keeps one open for its lifetime. */
export async function closeDatabase(): Promise<void> {
  const client = cache.client;
  cache.client = null;
  cache.db = null;
  cache.ready = null;
  await client?.close();
}

/** Which unique index a duplicate-key error hit, if any. */
export function duplicateKey(err: unknown): string | null {
  if (!(err instanceof MongoServerError) || err.code !== 11000) return null;
  const pattern = (err as MongoServerError & { keyPattern?: Record<string, unknown> }).keyPattern;
  return pattern ? Object.keys(pattern).join(",") : "unknown";
}
