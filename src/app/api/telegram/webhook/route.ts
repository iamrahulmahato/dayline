import { telegram } from "@/lib/server/env";
import { fail, json, secretsMatch } from "@/lib/server/http";
import { collections } from "@/lib/server/mongo";
import {
  completeForUser,
  createFromText,
  deleteRecentForUser,
  moveLeftToTomorrow,
  snoozeHourForUser,
} from "@/lib/server/task-store";
import { addedKeyboard, escapeHtml, openOnlyKeyboard, sendTelegramMessage, telegramCall } from "@/lib/server/telegram";
import { handleTelegramUpdate, type TelegramDeps, type TelegramUpdate } from "@/lib/server/telegram-updates";

const deps: TelegramDeps = {
  send: (chatId, html, markup) => sendTelegramMessage(chatId, html, markup),
  answer: (id, text) => telegramCall("answerCallbackQuery", { callback_query_id: id, text }),
  edit: (chatId, messageId, html, markup) =>
    telegramCall("editMessageText", {
      chat_id: chatId,
      message_id: messageId,
      text: html,
      parse_mode: "HTML",
      ...(markup ? { reply_markup: markup } : {}),
    }),
  async linkChat(code, chatId, username) {
    const c = await collections();
    // One use only: the code is deleted as it's read.
    const row = await c.linkCodes.findOneAndDelete({ _id: code, expires_at: { $gt: new Date() } });
    if (!row) return "invalid";
    // A chat belongs to one account at a time.
    await c.users.updateMany(
      { telegram_chat_id: chatId, _id: { $ne: row.user_id } },
      { $set: { telegram_chat_id: null, telegram_username: null } },
    );
    await c.users.updateOne(
      { _id: row.user_id },
      { $set: { telegram_chat_id: chatId, telegram_username: username, updated_at: new Date() } },
    );
    await c.linkCodes.deleteMany({ user_id: row.user_id });
    return "linked";
  },
  async unlinkChat(chatId) {
    const c = await collections();
    const result = await c.users.updateMany(
      { telegram_chat_id: chatId },
      { $set: { telegram_chat_id: null, telegram_username: null } },
    );
    return result.modifiedCount > 0;
  },
  async userForChat(chatId) {
    const c = await collections();
    const user = await c.users.findOne({ telegram_chat_id: chatId }, { projection: { _id: 1 } });
    return user?._id ?? null;
  },
  complete: completeForUser,
  snooze: (userId, taskId) => snoozeHourForUser(userId, taskId),
  create: (userId, text) => createFromText(userId, text),
  undo: deleteRecentForUser,
  moveLeftToTomorrow: (userId) => moveLeftToTomorrow(userId),
  openKeyboard: openOnlyKeyboard,
  addedKeyboard,
  escape: escapeHtml,
  now: () => Date.now(),
};

/** Receives updates from Telegram. Registered by `npm run setup:telegram`. */
export async function POST(request: Request) {
  const config = telegram();
  if (!config) return fail(404, "Not found.");
  const secret = request.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!(await secretsMatch(secret, config.webhookSecret))) return fail(401, "Unauthorized.");
  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return json({ ok: true });
  }
  try {
    await handleTelegramUpdate(update, deps);
  } catch (err) {
    console.error("telegram: update failed", (err as Error).message);
  }
  // Always 200, or Telegram retries the same update.
  return json({ ok: true });
}
