import { fail, json, requireUser } from "@/lib/server/http";
import { sendPushToUser } from "@/lib/server/push";
import { sendTelegramMessage } from "@/lib/server/telegram";
import { getUser } from "@/lib/server/users";

/** Sends a sample reminder to every channel the user has turned on. */
export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  const user = await getUser(auth.user.id);
  const [push, telegram] = await Promise.all([
    sendPushToUser(auth.user.id, {
      title: "Test reminder",
      body: "Reminders will look like this.",
      url: "/today",
      tag: "test-reminder",
    }),
    user?.telegram_chat_id
      ? sendTelegramMessage(user.telegram_chat_id, "<b>Test reminder</b>\nReminders will look like this.")
      : Promise.resolve(false),
  ]);
  if (push.sent === 0 && !telegram) {
    return fail(409, "Turn on phone notifications or connect Telegram first.");
  }
  return json({ push: push.sent, telegram });
}
