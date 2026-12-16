import "server-only";
import { formatMoment, formatTime } from "@/lib/time";
import { signActionToken } from "./action-token";
import { sendPushToUser } from "./push";
import { escapeHtml, reminderKeyboard, reviewKeyboard, sendTelegramMessage } from "./telegram";

export type ClaimedReminder = {
  task_id: string;
  user_id: string;
  title: string;
  due_at: string | null;
  remind_at: string;
  timezone: string;
  telegram_chat_id: number | null;
  /** 0 for the first reminder, then 1, 2, 3 for repeats. */
  repeat_number: number;
  /** Whether this user gets repeat reminders. */
  repeats_on: boolean;
};

export type ClaimedReview = {
  user_id: string;
  timezone: string;
  telegram_chat_id: number | null;
  local_day: string;
  open_count: number;
};

/** Reminders more than six hours late are dropped instead of sent. */
export const STALE_AFTER_MS = 6 * 60 * 60 * 1000;

export function reminderBody(dueAt: string | null, timeZone: string, now: number, repeatNumber = 0): string {
  if (!dueAt) return repeatNumber > 0 ? "Still open" : "Reminder";
  const due = Date.parse(dueAt);
  const late = due < now - 60_000;
  if (repeatNumber > 0) {
    return late ? `Still open · was due ${formatMoment(due, now, timeZone)}` : `Still open · due ${formatTime(due, timeZone)}`;
  }
  if (late) return `Overdue since ${formatMoment(due, now, timeZone)}`;
  return `Due ${formatTime(due, timeZone)}`;
}

/**
 * The first reminder goes to the phone. If it's ignored, the repeats go to
 * Telegram as well. Users without repeats, or without phone notifications,
 * get Telegram straight away.
 */
export function shouldUseTelegram(reminder: ClaimedReminder, pushSent: number): boolean {
  if (!reminder.telegram_chat_id) return false;
  return !reminder.repeats_on || reminder.repeat_number > 0 || pushSent === 0;
}

export async function sendReminder(reminder: ClaimedReminder, now = Date.now()) {
  const body = reminderBody(reminder.due_at, reminder.timezone, now, reminder.repeat_number);
  const token = await signActionToken({ taskId: reminder.task_id, userId: reminder.user_id });
  const push = await sendPushToUser(reminder.user_id, {
    title: reminder.title,
    body,
    url: `/tasks/${reminder.task_id}`,
    tag: reminder.task_id,
    token,
  });
  const telegram =
    shouldUseTelegram(reminder, push.sent) && reminder.telegram_chat_id
      ? await sendTelegramMessage(
          reminder.telegram_chat_id,
          `<b>${escapeHtml(reminder.title)}</b>\n${escapeHtml(body)}`,
          reminderKeyboard(reminder.task_id),
        )
      : false;
  return { push: push.sent, telegram };
}

export function reviewTitle(count: number): string {
  return `${count} ${count === 1 ? "task" : "tasks"} left today`;
}

/** The evening check-in: what's still open, with a way to move it all to tomorrow. */
export async function sendReview(review: ClaimedReview) {
  if (review.open_count === 0) return { push: 0, telegram: false };
  const title = reviewTitle(review.open_count);
  const push = await sendPushToUser(review.user_id, {
    title,
    body: "Tap to sort them out for tomorrow.",
    url: "/review",
    tag: "review",
  });
  const telegram = review.telegram_chat_id
    ? await sendTelegramMessage(
        review.telegram_chat_id,
        `<b>${escapeHtml(title)}</b>\nMove them to tomorrow, or open the app to sort them out.`,
        reviewKeyboard(),
      )
    : false;
  return { push: push.sent, telegram };
}
