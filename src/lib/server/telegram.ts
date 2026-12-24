import "server-only";
import { appUrl, telegram } from "./env";

type TelegramResponse<T> = { ok: boolean; result?: T; description?: string };

export type InlineKeyboard = {
  inline_keyboard: { text: string; callback_data?: string; url?: string }[][];
};

/** Calls the Bot API. Returns null when the bot isn't configured or the call fails. */
export async function telegramCall<T = unknown>(method: string, body: Record<string, unknown>): Promise<T | null> {
  const config = telegram();
  if (!config) return null;
  try {
    const res = await fetch(`https://api.telegram.org/bot${config.token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    const data = (await res.json().catch(() => null)) as TelegramResponse<T> | null;
    if (!data?.ok) {
      console.error(`telegram: ${method} failed`, res.status, data?.description ?? "");
      return null;
    }
    return data.result ?? null;
  } catch (err) {
    console.error(`telegram: ${method} failed`, (err as Error).message);
    return null;
  }
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

let botUsername: string | null = null;

export async function getBotUsername(): Promise<string | null> {
  if (botUsername) return botUsername;
  const me = await telegramCall<{ username?: string }>("getMe", {});
  botUsername = me?.username ?? null;
  return botUsername;
}

// Telegram only accepts public https links on buttons.
function openButton(taskId: string): { text: string; url: string } | null {
  const base = appUrl();
  if (!base.startsWith("https://")) return null;
  return { text: "Open", url: `${base}/tasks/${taskId}` };
}

export function reminderKeyboard(taskId: string): InlineKeyboard {
  const rows: InlineKeyboard["inline_keyboard"] = [
    [
      { text: "Done", callback_data: `done:${taskId}` },
      { text: "Snooze 1h", callback_data: `snooze:${taskId}` },
    ],
  ];
  const open = openButton(taskId);
  if (open) rows.push([open]);
  return { inline_keyboard: rows };
}

export function openOnlyKeyboard(taskId: string): InlineKeyboard | undefined {
  const open = openButton(taskId);
  return open ? { inline_keyboard: [[open]] } : undefined;
}

/** Buttons under a task the bot just added from a message. */
export function addedKeyboard(taskId: string): InlineKeyboard {
  const rows: InlineKeyboard["inline_keyboard"] = [[{ text: "Undo", callback_data: `undo:${taskId}` }]];
  const open = openButton(taskId);
  if (open) rows[0].push(open);
  return { inline_keyboard: rows };
}

/** Buttons under the evening check-in. */
export function reviewKeyboard(): InlineKeyboard {
  const rows: InlineKeyboard["inline_keyboard"] = [[{ text: "Move all to tomorrow", callback_data: "review:tomorrow" }]];
  const base = appUrl();
  if (base.startsWith("https://")) rows.push([{ text: "Open", url: `${base}/review` }]);
  return { inline_keyboard: rows };
}

export async function sendTelegramMessage(
  chatId: number,
  html: string,
  replyMarkup?: InlineKeyboard,
): Promise<boolean> {
  const result = await telegramCall("sendMessage", {
    chat_id: chatId,
    text: html,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
  return result !== null;
}
