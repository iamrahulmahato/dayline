import "server-only";
import { formatMoment } from "@/lib/time";
import type { InlineKeyboard } from "./telegram";

/** The parts of a Telegram Update this bot reads. */
export type TelegramUpdate = {
  update_id?: number;
  message?: {
    message_id: number;
    chat: { id: number; type: string };
    from?: { id: number; username?: string };
    text?: string;
  };
  callback_query?: {
    id: string;
    from: { id: number; username?: string };
    message?: { message_id: number; chat: { id: number; type?: string }; text?: string };
    data?: string;
  };
};

export type TelegramDeps = {
  send(chatId: number, html: string, markup?: InlineKeyboard): Promise<unknown>;
  answer(callbackId: string, text: string): Promise<unknown>;
  edit(chatId: number, messageId: number, html: string, markup?: InlineKeyboard): Promise<unknown>;
  linkChat(code: string, chatId: number, username: string | null): Promise<"linked" | "invalid">;
  unlinkChat(chatId: number): Promise<boolean>;
  userForChat(chatId: number): Promise<string | null>;
  complete(userId: string, taskId: string): Promise<{ title: string } | null>;
  snooze(userId: string, taskId: string): Promise<{ title: string; until: number; timeZone: string } | null>;
  /** Adds a task from a typed message. */
  create(userId: string, text: string): Promise<{ id: string; title: string; when: string } | null>;
  /** Removes a task the bot just added. Null when it's gone or too old to undo here. */
  undo(userId: string, taskId: string): Promise<{ title: string } | null>;
  /** Moves what's left today and earlier to tomorrow; returns how many moved. */
  moveLeftToTomorrow(userId: string): Promise<number>;
  openKeyboard(taskId: string): InlineKeyboard | undefined;
  addedKeyboard(taskId: string): InlineKeyboard;
  escape(text: string): string;
  now(): number;
};

export const COPY = {
  linked:
    "Connected. Reminders will arrive here with Done and Snooze 1h buttons. To add a task, send it as a message, like: Call mom tomorrow 6pm 15 min",
  invalidLink: "That link has expired. Open Super To-Do, go to Settings, and tap Connect Telegram again.",
  welcome:
    "This bot sends reminders from Super To-Do. To connect, open the app, go to Settings, and tap Connect Telegram.",
  disconnected: "Disconnected. Reminders won't come here anymore.",
  notConnected: "This chat isn't connected to Super To-Do. Open the app, go to Settings, and tap Connect Telegram.",
  help: "Send a task as a message to add it, like: Call mom tomorrow 6pm 15 min. Tap Done or Snooze 1h on a reminder to update it.",
  gone: "This task is already done or was deleted.",
  failed: "Couldn't update the task. Try again from the app.",
  addFailed: "Couldn't add that task. Try again in a minute.",
  undoTooLate: "Too late to undo here. Delete it in the app.",
};

const LINK_CODE = /^[A-Za-z0-9_-]{16,64}$/;
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const TASK_CALLBACK = new RegExp(`^(done|snooze|undo):(${UUID})$`, "i");

export async function handleTelegramUpdate(update: TelegramUpdate, deps: TelegramDeps): Promise<void> {
  if (update.message) {
    await handleMessage(update.message, deps);
    return;
  }
  if (update.callback_query) {
    await handleCallback(update.callback_query, deps);
  }
}

async function handleMessage(message: NonNullable<TelegramUpdate["message"]>, deps: TelegramDeps) {
  if (message.chat.type !== "private" || typeof message.text !== "string") return;
  const chatId = message.chat.id;
  const text = message.text.trim();
  const [command, argument] = text.split(/\s+/, 2);

  if (command === "/start") {
    if (argument && LINK_CODE.test(argument)) {
      const result = await deps.linkChat(argument, chatId, message.from?.username ?? null);
      await deps.send(chatId, result === "linked" ? COPY.linked : COPY.invalidLink);
    } else {
      await deps.send(chatId, COPY.welcome);
    }
    return;
  }

  if (command === "/stop") {
    const unlinked = await deps.unlinkChat(chatId);
    await deps.send(chatId, unlinked ? COPY.disconnected : COPY.notConnected);
    return;
  }

  if (command.startsWith("/") || text.length === 0) {
    await deps.send(chatId, COPY.help);
    return;
  }

  // Anything else is a new task.
  const userId = await deps.userForChat(chatId);
  if (!userId) {
    await deps.send(chatId, COPY.notConnected);
    return;
  }
  const task = await deps.create(userId, text.slice(0, 300));
  if (!task) {
    await deps.send(chatId, COPY.addFailed);
    return;
  }
  await deps.send(
    chatId,
    `Added: <b>${deps.escape(task.title)}</b>${task.when ? `\n${deps.escape(task.when)}` : ""}`,
    deps.addedKeyboard(task.id),
  );
}

async function handleCallback(query: NonNullable<TelegramUpdate["callback_query"]>, deps: TelegramDeps) {
  const message = query.message;
  const data = query.data ?? "";
  const taskMatch = TASK_CALLBACK.exec(data);
  if (!message || (!taskMatch && data !== "review:tomorrow")) {
    await deps.answer(query.id, COPY.help);
    return;
  }
  const chatId = message.chat.id;

  const userId = await deps.userForChat(chatId);
  if (!userId) {
    await deps.answer(query.id, COPY.notConnected);
    return;
  }

  try {
    if (data === "review:tomorrow") {
      const moved = await deps.moveLeftToTomorrow(userId);
      const text = moved === 0 ? "Nothing left to move." : `Moved ${moved} ${moved === 1 ? "task" : "tasks"} to tomorrow.`;
      await deps.answer(query.id, text);
      await deps.edit(chatId, message.message_id, deps.escape(text));
      return;
    }

    const [, action, taskId] = taskMatch!;

    if (action === "undo") {
      const task = await deps.undo(userId, taskId);
      if (!task) {
        await deps.answer(query.id, COPY.undoTooLate);
        return;
      }
      await deps.answer(query.id, "Removed");
      await deps.edit(chatId, message.message_id, `Removed: <s>${deps.escape(task.title)}</s>`);
      return;
    }

    if (action === "done") {
      const task = await deps.complete(userId, taskId);
      if (!task) {
        await deps.answer(query.id, COPY.gone);
        await deps.edit(chatId, message.message_id, deps.escape(message.text ?? COPY.gone), deps.openKeyboard(taskId));
        return;
      }
      await deps.answer(query.id, "Marked done");
      await deps.edit(chatId, message.message_id, `<s>${deps.escape(task.title)}</s>\nDone`, deps.openKeyboard(taskId));
      return;
    }

    const task = await deps.snooze(userId, taskId);
    if (!task) {
      await deps.answer(query.id, COPY.gone);
      await deps.edit(chatId, message.message_id, deps.escape(message.text ?? COPY.gone), deps.openKeyboard(taskId));
      return;
    }
    const when = formatMoment(task.until, deps.now(), task.timeZone);
    await deps.answer(query.id, `Snoozed until ${when}`);
    await deps.edit(
      chatId,
      message.message_id,
      `<b>${deps.escape(task.title)}</b>\nSnoozed until ${when}`,
      deps.openKeyboard(taskId),
    );
  } catch (err) {
    console.error("telegram: callback failed", (err as Error).message);
    await deps.answer(query.id, COPY.failed);
  }
}
