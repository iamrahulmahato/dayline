import { beforeEach, describe, expect, it, vi } from "vitest";
import { signActionToken, verifyActionToken } from "@/lib/server/action-token";
import { reminderBody, shouldUseTelegram, type ClaimedReminder } from "@/lib/server/reminders";
import { COPY, handleTelegramUpdate, type TelegramDeps } from "@/lib/server/telegram-updates";
import { escapeHtml, reminderKeyboard } from "@/lib/server/telegram";
import { zonedTimeToUtc } from "@/lib/time";

const TASK = "aaaaaaaa-0000-4000-8000-000000000001";
const USER = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  process.env.ACTION_SECRET = "test-secret-with-plenty-of-entropy-0123456789";
  process.env.APP_URL = "https://todo.example.com";
});

describe("notification action tokens", () => {
  it("round-trips the task and user", async () => {
    const token = await signActionToken({ taskId: TASK, userId: USER });
    expect(await verifyActionToken(token)).toEqual({ taskId: TASK, userId: USER });
  });

  it("rejects tampered and expired tokens", async () => {
    const token = await signActionToken({ taskId: TASK, userId: USER });
    const [payload, signature] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ t: TASK, u: "22222222-2222-4222-8222-222222222222", e: 9e9 })).toString(
      "base64url",
    );
    expect(await verifyActionToken(`${forged}.${signature}`)).toBeNull();
    expect(await verifyActionToken(`${payload}.${signature}x`)).toBeNull();
    expect(await verifyActionToken("not-a-token")).toBeNull();

    const old = await signActionToken({ taskId: TASK, userId: USER }, 1_000);
    expect(await verifyActionToken(old)).toBeNull();
  });

  it("rejects tokens signed with another secret", async () => {
    const token = await signActionToken({ taskId: TASK, userId: USER });
    process.env.ACTION_SECRET = "a-different-secret-0123456789-abcdefghijkl";
    expect(await verifyActionToken(token)).toBeNull();
  });
});

describe("reminder text", () => {
  const tz = "Europe/London";
  it("says when the task is due", () => {
    const now = zonedTimeToUtc("2026-12-12", 17, 59, tz);
    const due = new Date(zonedTimeToUtc("2026-12-12", 18, 0, tz)).toISOString();
    expect(reminderBody(due, tz, now)).toBe("Due 18:00");
  });

  it("says when a late reminder was due", () => {
    const now = zonedTimeToUtc("2026-12-12", 20, 0, tz);
    const due = new Date(zonedTimeToUtc("2026-12-12", 18, 0, tz)).toISOString();
    expect(reminderBody(due, tz, now)).toBe("Overdue since 18:00");
  });

  it("escapes HTML for Telegram and uses plain button labels", () => {
    expect(escapeHtml("Fish & <chips>")).toBe("Fish &amp; &lt;chips&gt;");
    const keyboard = reminderKeyboard(TASK);
    expect(keyboard.inline_keyboard[0].map((b) => b.text)).toEqual(["Done", "Snooze 1h"]);
    expect(keyboard.inline_keyboard[1][0].url).toBe(`https://todo.example.com/tasks/${TASK}`);
  });
});

function fakeDeps(overrides: Partial<TelegramDeps> = {}): TelegramDeps & { sent: string[]; answers: string[]; edits: string[] } {
  const sent: string[] = [];
  const answers: string[] = [];
  const edits: string[] = [];
  return {
    sent,
    answers,
    edits,
    send: async (_chat, html) => void sent.push(html),
    answer: async (_id, text) => void answers.push(text),
    edit: async (_chat, _message, html) => void edits.push(html),
    linkChat: vi.fn(async () => "linked" as const),
    unlinkChat: vi.fn(async () => true),
    userForChat: vi.fn(async () => USER),
    complete: vi.fn(async () => ({ title: "Call <Sam>" })),
    snooze: vi.fn(async () => ({
      title: "Call Sam",
      until: zonedTimeToUtc("2026-12-12", 19, 0, "Europe/London"),
      timeZone: "Europe/London",
    })),
    create: vi.fn(async (_user: string, text: string) => ({ id: TASK, title: text.split(" tomorrow")[0], when: "Tomorrow 18:00 · 15 min" })),
    undo: vi.fn(async () => ({ title: "Call Sam" })),
    moveLeftToTomorrow: vi.fn(async () => 3),
    openKeyboard: () => undefined,
    addedKeyboard: () => ({ inline_keyboard: [[{ text: "Undo", callback_data: `undo:${TASK}` }]] }),
    escape: escapeHtml,
    now: () => zonedTimeToUtc("2026-12-12", 18, 0, "Europe/London"),
    ...overrides,
  };
}

const message = (text: string, type = "private") => ({
  message: { message_id: 1, chat: { id: 42, type }, from: { id: 42, username: "ana" }, text },
});

const callback = (data: string) => ({
  callback_query: { id: "cb1", from: { id: 42 }, data, message: { message_id: 7, chat: { id: 42 }, text: "Call Sam" } },
});

describe("Telegram updates", () => {
  it("links a chat from a /start code", async () => {
    const deps = fakeDeps();
    await handleTelegramUpdate(message("/start abcdefghijklmnopqrstuvwx"), deps);
    expect(deps.linkChat).toHaveBeenCalledWith("abcdefghijklmnopqrstuvwx", 42, "ana");
    expect(deps.sent).toEqual([COPY.linked]);
  });

  it("explains expired links and bare /start", async () => {
    const deps = fakeDeps({ linkChat: vi.fn(async () => "invalid" as const) });
    await handleTelegramUpdate(message("/start abcdefghijklmnopqrstuvwx"), deps);
    await handleTelegramUpdate(message("/start"), deps);
    await handleTelegramUpdate(message("/start bad code!"), deps);
    expect(deps.sent).toEqual([COPY.invalidLink, COPY.welcome, COPY.welcome]);
  });

  it("ignores group chats", async () => {
    const deps = fakeDeps();
    await handleTelegramUpdate(message("/start abcdefghijklmnopqrstuvwx", "group"), deps);
    expect(deps.sent).toEqual([]);
    expect(deps.linkChat).not.toHaveBeenCalled();
  });

  it("marks a task done from the Done button and escapes the title", async () => {
    const deps = fakeDeps();
    await handleTelegramUpdate(callback(`done:${TASK}`), deps);
    expect(deps.complete).toHaveBeenCalledWith(USER, TASK);
    expect(deps.answers).toEqual(["Marked done"]);
    expect(deps.edits).toEqual(["<s>Call &lt;Sam&gt;</s>\nDone"]);
  });

  it("snoozes an hour from the Snooze 1h button", async () => {
    const deps = fakeDeps();
    await handleTelegramUpdate(callback(`snooze:${TASK}`), deps);
    expect(deps.snooze).toHaveBeenCalledWith(USER, TASK);
    expect(deps.answers).toEqual(["Snoozed until 19:00"]);
    expect(deps.edits[0]).toBe("<b>Call Sam</b>\nSnoozed until 19:00");
  });

  it("refuses buttons from chats that aren't linked, and malformed data", async () => {
    const deps = fakeDeps({ userForChat: vi.fn(async () => null) });
    await handleTelegramUpdate(callback(`done:${TASK}`), deps);
    await handleTelegramUpdate(callback("done:not-a-uuid"), deps);
    expect(deps.complete).not.toHaveBeenCalled();
    expect(deps.answers).toEqual([COPY.notConnected, COPY.help]);
  });

  it("tells the user when the task is gone", async () => {
    const deps = fakeDeps({ complete: vi.fn(async () => null) });
    await handleTelegramUpdate(callback(`done:${TASK}`), deps);
    expect(deps.answers).toEqual([COPY.gone]);
  });

  it("adds a task from a plain message", async () => {
    const deps = fakeDeps();
    await handleTelegramUpdate(message("Call <Sam> tomorrow 6pm 15 min"), deps);
    expect(deps.create).toHaveBeenCalledWith(USER, "Call <Sam> tomorrow 6pm 15 min");
    expect(deps.sent).toEqual(["Added: <b>Call &lt;Sam&gt;</b>\nTomorrow 18:00 · 15 min"]);
  });

  it("won't add tasks from chats that aren't linked", async () => {
    const deps = fakeDeps({ userForChat: vi.fn(async () => null) });
    await handleTelegramUpdate(message("Buy milk"), deps);
    expect(deps.create).not.toHaveBeenCalled();
    expect(deps.sent).toEqual([COPY.notConnected]);
  });

  it("undoes a task it just added", async () => {
    const deps = fakeDeps();
    await handleTelegramUpdate(callback(`undo:${TASK}`), deps);
    expect(deps.undo).toHaveBeenCalledWith(USER, TASK);
    expect(deps.edits).toEqual(["Removed: <s>Call Sam</s>"]);

    const late = fakeDeps({ undo: vi.fn(async () => null) });
    await handleTelegramUpdate(callback(`undo:${TASK}`), late);
    expect(late.answers).toEqual([COPY.undoTooLate]);
  });

  it("moves what's left to tomorrow from the check-in", async () => {
    const deps = fakeDeps();
    await handleTelegramUpdate(callback("review:tomorrow"), deps);
    expect(deps.moveLeftToTomorrow).toHaveBeenCalledWith(USER);
    expect(deps.answers).toEqual(["Moved 3 tasks to tomorrow."]);
  });
});

describe("repeat reminders", () => {
  const tz = "Europe/London";
  const base: ClaimedReminder = {
    task_id: TASK,
    user_id: USER,
    title: "Call Sam",
    due_at: new Date(zonedTimeToUtc("2026-12-12", 18, 0, tz)).toISOString(),
    remind_at: new Date(zonedTimeToUtc("2026-12-12", 18, 0, tz)).toISOString(),
    timezone: tz,
    telegram_chat_id: 42,
    repeat_number: 0,
    repeats_on: true,
  };

  it("says a repeat is still open", () => {
    const now = zonedTimeToUtc("2026-12-12", 18, 15, tz);
    expect(reminderBody(base.due_at, tz, now, 1)).toBe("Still open · was due 18:00");
    expect(reminderBody(base.due_at, tz, zonedTimeToUtc("2026-12-12", 17, 50, tz), 1)).toBe("Still open · due 18:00");
  });

  it("sends the first reminder to the phone and repeats to Telegram too", () => {
    expect(shouldUseTelegram(base, 1)).toBe(false);
    expect(shouldUseTelegram({ ...base, repeat_number: 1 }, 1)).toBe(true);
    expect(shouldUseTelegram(base, 0)).toBe(true);
    expect(shouldUseTelegram({ ...base, repeats_on: false }, 1)).toBe(true);
    expect(shouldUseTelegram({ ...base, telegram_chat_id: null, repeat_number: 2 }, 0)).toBe(false);
  });
});
