import "server-only";
import { randomUUID } from "node:crypto";
import type { Db } from "mongodb";
import { normalizeLoginId } from "@/lib/login-id";
import { addDays, dateKey, zonedTimeToUtc } from "@/lib/time";
import { demoAccount } from "./env";
import { collectionsOf, type TaskDoc } from "./mongo";
import { hashPassword } from "./passwords";
import { DEFAULT_SETTINGS } from "./users";

/**
 * The test account (DEMO_ID and DEMO_PASSWORD). Created once, with a day of
 * sample tasks around the moment it's made, so the timeline has something
 * to show. If the account exists, nothing changes.
 */
export async function ensureDemoAccount(db: Db): Promise<void> {
  const demo = demoAccount();
  if (!demo) return;
  const c = collectionsOf(db);
  const loginId = normalizeLoginId(demo.loginId);
  if (await c.users.findOne({ login_id: loginId }, { projection: { _id: 1 } })) return;

  const now = new Date();
  const zone = demo.timeZone;
  const userId = randomUUID();
  try {
    await c.users.insertOne({
      _id: userId,
      login_id: loginId,
      password_hash: await hashPassword(demo.password),
      ...DEFAULT_SETTINGS,
      display_name: "Demo",
      timezone: zone,
      review_sent_on: null,
      telegram_chat_id: null,
      telegram_username: null,
      created_at: now,
      updated_at: now,
    });
  } catch {
    // Another server instance made it first.
    return;
  }

  const today = dateKey(now.getTime(), zone);
  const minute = 60_000;
  // Times on 5-minute steps, like the app's own suggestions.
  const at = (offsetMinutes: number) => new Date(Math.round((now.getTime() + offsetMinutes * minute) / (5 * minute)) * 5 * minute);
  const localAt = (days: number, hour: number, min: number) => new Date(zonedTimeToUtc(addDays(today, days), hour, min, zone));
  const dayOf = (d: Date) => dateKey(d.getTime(), zone);
  const base = (title: string, fields: Partial<TaskDoc>, order: number): TaskDoc => {
    const created = new Date(now.getTime() - (40 - order) * minute);
    return {
      _id: randomUUID(),
      user_id: userId,
      title,
      notes: "",
      status: "open",
      priority: "low",
      due_on: today,
      due_at: null,
      estimate_minutes: null,
      steps: [],
      top_rank: null,
      remind_at: null,
      reminded_at: null,
      nag_count: 0,
      completed_at: null,
      created_at: created,
      updated_at: created,
      ...fields,
    };
  };
  const timed = (title: string, due: Date, fields: Partial<TaskDoc>, order: number) =>
    base(title, { due_on: dayOf(due), due_at: due, remind_at: due > now ? due : null, ...fields }, order);

  const dinner = localAt(1, 19, 30);
  const tasks: TaskDoc[] = [
    base("Morning run", { status: "done", completed_at: at(-150) }, 1),
    base("Reply to Maya about the venue", { status: "done", completed_at: at(-70) }, 2),
    timed("Send the invoice to Ortega & Co", at(-40), { estimate_minutes: 15 }, 3),
    timed("Call the dentist", at(45), { estimate_minutes: 15, priority: "high" }, 4),
    timed("Team planning", at(180), { estimate_minutes: 60 }, 5),
    base(
      "Finish the quarterly report draft",
      {
        estimate_minutes: 60,
        priority: "high",
        top_rank: 1,
        steps: [
          { id: randomUUID(), title: "Pull the numbers", done: true },
          { id: randomUUID(), title: "Write the summary", done: false },
          { id: randomUUID(), title: "Charts", done: false },
        ],
      },
      6,
    ),
    base("Pay the electricity bill", { estimate_minutes: 15, priority: "medium" }, 7),
    base("Water the plants", { estimate_minutes: 10 }, 8),
    timed("Dinner with Sam", dinner, {}, 9),
    base("Renew the passport", { due_on: addDays(today, 2), priority: "high", estimate_minutes: 30 }, 10),
    base("Read The Overstory", { due_on: null }, 11),
  ];
  await c.tasks.insertMany(tasks);
}
