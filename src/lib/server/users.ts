import "server-only";
import { randomUUID } from "node:crypto";
import { normalizeLoginId } from "@/lib/login-id";
import { EMPTY_STATS, readStats, type Stats } from "@/lib/stats";
import type { Profile } from "@/lib/tasks";
import { isValidTimeZone } from "@/lib/time";
import { collections, duplicateKey, type UserDoc } from "./mongo";
import { burnPasswordCheck, hashPassword, verifyPassword } from "./passwords";
import { rearmReminders } from "./task-store";

export const DEFAULT_SETTINGS = {
  display_name: "",
  timezone: "UTC",
  remind_lead_minutes: 0,
  day_start_minutes: 480,
  day_end_minutes: 1320,
  nag_minutes: 15,
  review_minutes: 1260,
} as const;

export function toProfile(user: UserDoc): Profile {
  return {
    id: user._id,
    login_id: user.login_id,
    display_name: user.display_name,
    timezone: user.timezone,
    remind_lead_minutes: user.remind_lead_minutes,
    day_start_minutes: user.day_start_minutes,
    day_end_minutes: user.day_end_minutes,
    nag_minutes: user.nag_minutes,
    review_minutes: user.review_minutes,
    telegram_connected: user.telegram_chat_id !== null,
    telegram_username: user.telegram_username,
  };
}

export class LoginIdTakenError extends Error {
  constructor() {
    super("That ID is taken. Try another one.");
  }
}

/** Creates an account. The caller has already checked the ID and password rules. */
export async function createAccount(
  loginId: string,
  password: string,
  settings: Partial<Pick<UserDoc, "display_name" | "timezone">> = {},
): Promise<UserDoc> {
  const c = await collections();
  const now = new Date();
  const timezone = settings.timezone && isValidTimeZone(settings.timezone) ? settings.timezone : DEFAULT_SETTINGS.timezone;
  const user: UserDoc = {
    _id: randomUUID(),
    login_id: normalizeLoginId(loginId),
    password_hash: await hashPassword(password),
    ...DEFAULT_SETTINGS,
    display_name: (settings.display_name ?? "").slice(0, 60),
    timezone,
    review_sent_on: null,
    telegram_chat_id: null,
    telegram_username: null,
    created_at: now,
    updated_at: now,
  };
  try {
    await c.users.insertOne(user);
  } catch (err) {
    if (duplicateKey(err)?.includes("login_id")) throw new LoginIdTakenError();
    throw err;
  }
  return user;
}

/** The account for this ID and password, or null. Takes the same time either way. */
export async function checkLogin(loginId: string, password: string): Promise<UserDoc | null> {
  const c = await collections();
  const user = await c.users.findOne({ login_id: normalizeLoginId(loginId) });
  if (!user) {
    await burnPasswordCheck(password);
    return null;
  }
  return (await verifyPassword(password, user.password_hash)) ? user : null;
}

export async function getUser(userId: string): Promise<UserDoc | null> {
  const c = await collections();
  return c.users.findOne({ _id: userId });
}

export async function loadProfile(userId: string): Promise<Profile | null> {
  const user = await getUser(userId);
  return user ? toProfile(user) : null;
}

export type ProfilePatch = Partial<
  Pick<
    UserDoc,
    | "display_name"
    | "timezone"
    | "remind_lead_minutes"
    | "day_start_minutes"
    | "day_end_minutes"
    | "nag_minutes"
    | "review_minutes"
  >
>;

export class DayWindowError extends Error {
  constructor() {
    super("The day has to end at least an hour after it starts.");
  }
}

export async function updateProfile(userId: string, patch: ProfilePatch): Promise<Profile | null> {
  const c = await collections();
  const before = await c.users.findOne({ _id: userId });
  if (!before) return null;
  const start = patch.day_start_minutes ?? before.day_start_minutes;
  const end = patch.day_end_minutes ?? before.day_end_minutes;
  if (end - start < 60) throw new DayWindowError();
  const after = await c.users.findOneAndUpdate(
    { _id: userId },
    { $set: { ...patch, updated_at: new Date() } },
    { returnDocument: "after" },
  );
  if (!after) return null;
  if (patch.remind_lead_minutes !== undefined && patch.remind_lead_minutes !== before.remind_lead_minutes) {
    await rearmReminders(userId, patch.remind_lead_minutes);
  }
  return toProfile(after);
}

/** Deletes the account and everything in it. */
export async function deleteAccount(userId: string): Promise<void> {
  const c = await collections();
  await Promise.all([
    c.tasks.deleteMany({ user_id: userId }),
    c.push.deleteMany({ user_id: userId }),
    c.focus.deleteMany({ user_id: userId }),
    c.linkCodes.deleteMany({ user_id: userId }),
    c.sessions.deleteMany({ user_id: userId }),
  ]);
  await c.users.deleteOne({ _id: userId });
}

/**
 * Days in a row with something done, up to yesterday, and focus minutes per
 * day for the last 8 days, both in the user's time zone. Stats are extra, so
 * a failure shows zeros instead of an error.
 */
export async function loadStats(userId: string, timeZone: string, now = Date.now()): Promise<Stats> {
  try {
    const c = await collections();
    const zone = isValidTimeZone(timeZone) ? timeZone : "UTC";
    const localDay = { $dateToString: { format: "%Y-%m-%d", timezone: zone } };
    const [doneDays, focusDays] = await Promise.all([
      c.tasks
        .aggregate<{ _id: string }>([
          {
            $match: {
              user_id: userId,
              status: "done",
              completed_at: { $gt: new Date(now - 400 * 24 * 60 * 60 * 1000) },
            },
          },
          { $group: { _id: { $dateToString: { ...localDay.$dateToString, date: "$completed_at" } } } },
          { $sort: { _id: -1 } },
          { $limit: 400 },
        ])
        .toArray(),
      c.focus
        .aggregate<{ _id: string; minutes: number }>([
          { $match: { user_id: userId, started_at: { $gt: new Date(now - 8 * 24 * 60 * 60 * 1000) } } },
          {
            $group: {
              _id: { $dateToString: { ...localDay.$dateToString, date: "$started_at" } },
              minutes: { $sum: "$minutes" },
            },
          },
        ])
        .toArray(),
    ]);
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: zone }).format(new Date(now));
    const days = new Set(doneDays.map((d) => d._id));
    let streak = 0;
    const cursor = new Date(`${today}T12:00:00Z`);
    for (;;) {
      cursor.setUTCDate(cursor.getUTCDate() - 1);
      if (!days.has(cursor.toISOString().slice(0, 10))) break;
      streak++;
    }
    return readStats({
      streak_before_today: streak,
      focus: Object.fromEntries(focusDays.map((d) => [d._id, d.minutes])),
    });
  } catch (err) {
    console.error("stats: load failed", (err as Error).message);
    return EMPTY_STATS;
  }
}
