import "server-only";
import { dateKey, isValidTimeZone, zonedParts } from "@/lib/time";
import { collections, type Collections } from "./mongo";
import type { ClaimedReminder, ClaimedReview } from "./reminders";

/** At most this many repeats after the first reminder. */
export const MAX_REPEATS = 3;

/**
 * Claims due reminders so each goes out once, even when two reminder runs
 * overlap: a task is claimed only if its reminder time is still the one this
 * run read. Claiming also books the next repeat when the user has repeats on.
 */
export async function claimDueReminders(limit = 100, now = new Date(), c?: Collections): Promise<ClaimedReminder[]> {
  const col = c ?? (await collections());
  const due = await col.tasks
    .find(
      { status: "open", remind_at: { $ne: null, $lte: now } },
      { projection: { user_id: 1, title: 1, due_at: 1, remind_at: 1, nag_count: 1 } },
    )
    .sort({ remind_at: 1 })
    .limit(Math.max(1, Math.min(limit, 500)))
    .toArray();
  if (due.length === 0) return [];

  const userIds = [...new Set(due.map((t) => t.user_id))];
  const users = await col.users
    .find({ _id: { $in: userIds } }, { projection: { timezone: 1, telegram_chat_id: 1, nag_minutes: 1 } })
    .toArray();
  const byId = new Map(users.map((u) => [u._id, u]));

  const claimed: ClaimedReminder[] = [];
  for (const task of due) {
    const user = byId.get(task.user_id);
    const nag = user?.nag_minutes ?? 0;
    const next = nag > 0 && task.nag_count < MAX_REPEATS ? new Date(now.getTime() + nag * 60_000) : null;
    const result = await col.tasks.updateOne(
      { _id: task._id, status: "open", remind_at: task.remind_at },
      { $set: { remind_at: next, reminded_at: now }, $inc: { nag_count: 1 } },
    );
    if (result.modifiedCount !== 1) continue;
    claimed.push({
      task_id: task._id,
      user_id: task.user_id,
      title: task.title,
      due_at: task.due_at ? task.due_at.toISOString() : null,
      remind_at: task.remind_at!.toISOString(),
      timezone: user?.timezone ?? "UTC",
      telegram_chat_id: user?.telegram_chat_id ?? null,
      repeat_number: task.nag_count,
      repeats_on: nag > 0,
    });
  }
  return claimed;
}

/**
 * Claims evening check-ins: once per local day, after the user's check-in
 * time. A second run the same day finds review_sent_on already set.
 */
export async function claimDueReviews(limit = 200, now = new Date(), c?: Collections): Promise<ClaimedReview[]> {
  const col = c ?? (await collections());
  const users = await col.users
    .find(
      { review_minutes: { $ne: null } },
      { projection: { timezone: 1, telegram_chat_id: 1, review_minutes: 1, review_sent_on: 1 } },
    )
    .toArray();

  const claimed: ClaimedReview[] = [];
  for (const user of users) {
    if (claimed.length >= limit) break;
    const zone = isValidTimeZone(user.timezone) ? user.timezone : "UTC";
    const localDay = dateKey(now.getTime(), zone);
    if (user.review_sent_on === localDay) continue;
    const parts = zonedParts(now.getTime(), zone);
    if (parts.hour * 60 + parts.minute < (user.review_minutes ?? 1440)) continue;
    const result = await col.users.updateOne(
      { _id: user._id, review_sent_on: { $ne: localDay } },
      { $set: { review_sent_on: localDay } },
    );
    if (result.modifiedCount !== 1) continue;
    const openCount = await col.tasks.countDocuments({
      user_id: user._id,
      status: "open",
      due_on: { $ne: null, $lte: localDay },
    });
    claimed.push({
      user_id: user._id,
      timezone: zone,
      telegram_chat_id: user.telegram_chat_id ?? null,
      local_day: localDay,
      open_count: openCount,
    });
  }
  return claimed;
}
