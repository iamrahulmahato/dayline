import "server-only";
import { claimDueReminders, claimDueReviews } from "./claims";
import { sendReminder, sendReview, STALE_AFTER_MS } from "./reminders";

export type CycleResult = { claimed: number; sent: number; skipped: number; reviews: number; reviewsSent: number };

/** One run of the reminder job: due reminders and their repeats, then evening check-ins. */
export async function runReminderCycle(): Promise<CycleResult> {
  const [reminders, claimedReviews] = await Promise.all([
    claimDueReminders(100),
    claimDueReviews(200).catch((err: Error) => {
      console.error("cron: review claim failed", err.message);
      return [];
    }),
  ]);

  const now = Date.now();
  let sent = 0;
  let skipped = 0;
  for (let i = 0; i < reminders.length; i += 10) {
    const results = await Promise.all(
      reminders.slice(i, i + 10).map(async (r) => {
        if (now - Date.parse(r.remind_at) > STALE_AFTER_MS) return "skipped" as const;
        try {
          const result = await sendReminder(r, now);
          return result.push > 0 || result.telegram ? ("sent" as const) : ("skipped" as const);
        } catch (err) {
          console.error("cron: reminder failed", r.task_id, (err as Error).message);
          return "skipped" as const;
        }
      }),
    );
    sent += results.filter((r) => r === "sent").length;
    skipped += results.filter((r) => r === "skipped").length;
  }

  const reviews = claimedReviews.filter((r) => r.open_count > 0);
  let reviewsSent = 0;
  for (let i = 0; i < reviews.length; i += 10) {
    const results = await Promise.all(
      reviews.slice(i, i + 10).map((r) =>
        sendReview(r).catch((err: Error) => {
          console.error("cron: review failed", r.user_id, err.message);
          return { push: 0, telegram: false };
        }),
      ),
    );
    reviewsSent += results.filter((r) => r.push > 0 || r.telegram).length;
  }

  return { claimed: reminders.length, sent, skipped, reviews: reviews.length, reviewsSent };
}
