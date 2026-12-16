import "server-only";
import { z } from "zod";
import { isDateKey, isValidTimeZone } from "@/lib/time";

const id = z.uuid();
const dateKey = z.string().refine(isDateKey, "Expected YYYY-MM-DD");
const instant = z.iso.datetime({ offset: true });
const title = z.string().trim().min(1).max(300);

export const stepSchema = z.strictObject({
  id,
  title: z.string().trim().min(1).max(200),
  done: z.boolean(),
});

const fields = {
  title,
  notes: z.string().max(5000),
  priority: z.enum(["high", "medium", "low"]),
  due_on: dateKey.nullable(),
  due_at: instant.nullable(),
  estimate_minutes: z.number().int().min(1).max(1440).nullable(),
  steps: z.array(stepSchema).max(50),
  top_rank: z.number().int().min(1).max(3).nullable(),
};

export const createTaskSchema = z
  .strictObject({
    id,
    title,
    notes: fields.notes.default(""),
    priority: fields.priority.default("low"),
    due_on: fields.due_on.default(null),
    due_at: fields.due_at.default(null),
    estimate_minutes: fields.estimate_minutes.default(null),
    steps: fields.steps.default([]),
    top_rank: fields.top_rank.default(null),
  })
  .refine((t) => t.due_at === null || t.due_on !== null, "A time needs a day");

export const updateTaskSchema = z
  .strictObject({
    title: fields.title.optional(),
    notes: fields.notes.optional(),
    priority: fields.priority.optional(),
    due_on: fields.due_on.optional(),
    due_at: fields.due_at.optional(),
    estimate_minutes: fields.estimate_minutes.optional(),
    steps: fields.steps.optional(),
    top_rank: fields.top_rank.optional(),
    status: z.enum(["open", "done"]).optional(),
  })
  .refine((t) => Object.keys(t).length > 0, "Nothing to update")
  .refine((t) => !(t.due_at && t.due_on === null), "A time needs a day");

export const snoozeSchema = z.strictObject({
  until: instant,
  due_on: dateKey,
});

export const topThreeSchema = z.strictObject({
  ids: z.array(id).max(3),
});

export const profileSchema = z
  .strictObject({
    display_name: z.string().trim().max(60).optional(),
    timezone: z.string().refine(isValidTimeZone, "Unknown time zone").optional(),
    remind_lead_minutes: z.literal([0, 5, 10, 15, 30, 60]).optional(),
    day_start_minutes: z.number().int().min(0).max(1380).optional(),
    day_end_minutes: z.number().int().min(60).max(1440).optional(),
    nag_minutes: z.literal([0, 10, 15, 30, 60]).optional(),
    review_minutes: z.number().int().min(0).max(1439).nullable().optional(),
  })
  .refine((p) => Object.keys(p).length > 0, "Nothing to update")
  .refine(
    (p) =>
      p.day_start_minutes === undefined ||
      p.day_end_minutes === undefined ||
      p.day_end_minutes - p.day_start_minutes >= 60,
    "The day must be at least an hour long",
  );

/** Several tasks moved at once: "Use this plan", "Move to tomorrow". */
export const bulkSchema = z.strictObject({
  updates: z
    .array(
      z.strictObject({
        id,
        due_on: dateKey.nullable().optional(),
        due_at: instant.nullable().optional(),
        // Moving frees a Top 3 place (null); Undo puts it back (1 to 3).
        top_rank: z.number().int().min(1).max(3).nullable().optional(),
      }),
    )
    .min(1)
    .max(50),
});

export const focusSchema = z.strictObject({
  task_id: id.nullable(),
  started_at: instant,
  minutes: z.number().int().min(1).max(600),
});

/** Sign-in: the rules for IDs and passwords are checked in the route, for clearer messages. */
export const credentialsSchema = z.strictObject({
  id: z.string().max(100),
  password: z.string().max(500),
  /** The device's time zone, so a new account starts in the right one. */
  timezone: z.string().max(64).optional(),
});

export const pushSubscriptionSchema = z.object({
  endpoint: z.url().max(1000).refine((u) => u.startsWith("https://"), "Push endpoints use HTTPS"),
  keys: z.object({
    p256dh: z.string().min(1).max(200),
    auth: z.string().min(1).max(100),
  }),
});

export const unsubscribeSchema = z.strictObject({
  endpoint: z.url().max(1000),
});

export const reminderActionSchema = z.strictObject({
  token: z.string().min(10).max(600),
  action: z.enum(["done", "snooze"]),
});
