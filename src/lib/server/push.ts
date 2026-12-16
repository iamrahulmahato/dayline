import "server-only";
import { randomUUID } from "node:crypto";
import { sendNotification } from "web-push";
import { vapid } from "./env";
import { collections } from "./mongo";

/** What the service worker turns into a notification. */
export type PushPayload = {
  title: string;
  body: string;
  /** Opened when the notification is tapped. */
  url: string;
  /** Replaces an earlier notification with the same tag. */
  tag: string;
  /** Signed token for the Done and Snooze 1h buttons. Omit for messages without buttons. */
  token?: string;
};

export type PushResult = { sent: number; removed: number; failed: number };

/** Saves a browser's push subscription. An endpoint belongs to one browser, so it moves to whoever signed in last. */
export async function saveSubscription(userId: string, endpoint: string, p256dh: string, auth: string) {
  const c = await collections();
  await c.push.updateOne(
    { endpoint },
    { $set: { user_id: userId, p256dh, auth }, $setOnInsert: { _id: randomUUID(), created_at: new Date() } },
    { upsert: true },
  );
}

export async function removeSubscription(userId: string, endpoint: string) {
  const c = await collections();
  await c.push.deleteOne({ endpoint, user_id: userId });
}

export async function sendPushToUser(userId: string, payload: PushPayload): Promise<PushResult> {
  const config = vapid();
  const result: PushResult = { sent: 0, removed: 0, failed: 0 };
  if (!config) return result;

  const c = await collections();
  const subscriptions = await c.push.find({ user_id: userId }).toArray();
  const expired: string[] = [];
  const body = JSON.stringify(payload);
  await Promise.all(
    subscriptions.map(async (s) => {
      try {
        await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, body, {
          vapidDetails: config,
          TTL: 6 * 60 * 60,
          urgency: "high",
          timeout: 10_000,
        });
        result.sent++;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          expired.push(s._id);
        } else {
          result.failed++;
          console.error("push: send failed", status ?? (err as Error).message);
        }
      }
    }),
  );

  if (expired.length > 0) {
    await c.push.deleteMany({ _id: { $in: expired } });
    result.removed = expired.length;
  }
  return result;
}
