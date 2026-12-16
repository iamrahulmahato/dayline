import { randomBytes } from "node:crypto";
import { telegram } from "@/lib/server/env";
import { fail, json, requireUser } from "@/lib/server/http";
import { collections } from "@/lib/server/mongo";
import { getBotUsername, sendTelegramMessage } from "@/lib/server/telegram";

/** Creates a one-time link that connects the user's Telegram chat to the bot. */
export async function POST(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  if (!telegram()) return fail(503, "Telegram isn't set up on this server yet.");
  const username = await getBotUsername();
  if (!username) return fail(502, "Couldn't reach Telegram. Try again in a minute.");
  try {
    const c = await collections();
    const code = randomBytes(18).toString("base64url");
    await c.linkCodes.insertOne({ _id: code, user_id: auth.user.id, expires_at: new Date(Date.now() + 15 * 60_000) });
    return json({ url: `https://t.me/${username}?start=${code}` });
  } catch (err) {
    console.error("POST /api/telegram/link", (err as Error).message);
    return fail(500, "Couldn't create the link.");
  }
}

/** Disconnects Telegram. */
export async function DELETE(request: Request) {
  const auth = await requireUser(request);
  if (!auth.ok) return auth.response;
  try {
    const c = await collections();
    const before = await c.users.findOneAndUpdate(
      { _id: auth.user.id },
      { $set: { telegram_chat_id: null, telegram_username: null, updated_at: new Date() } },
      { projection: { telegram_chat_id: 1 } },
    );
    if (before?.telegram_chat_id) {
      await sendTelegramMessage(before.telegram_chat_id, "Disconnected. Reminders won't come here anymore.");
    }
    return json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/telegram/link", (err as Error).message);
    return fail(500, "Couldn't disconnect Telegram.");
  }
}
