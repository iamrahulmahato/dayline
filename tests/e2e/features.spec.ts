import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  clearFocus,
  ensureUser,
  findTask,
  focusSessions,
  getUser,
  londonDay,
  resetTasks,
  settled,
  signIn,
  updateUser,
} from "./helpers";

/** Phase 3 flows: the plan, plain-words quick add, the check-in, Focus, and the day window. */

const LOGIN = "plans";
let userId = "";

async function dbTask(title: string) {
  return findTask(userId, title);
}

async function profile() {
  return getUser(userId);
}

function londonTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}

function row(page: Page, title: string): Locator {
  return page.getByRole("main").getByRole("listitem").filter({ hasText: title });
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  userId = await ensureUser(LOGIN, "Plan Tester");
});

test.beforeEach(async () => {
  // A whole-day window, so short suggested slots fit whatever the time.
  await updateUser(userId, { day_start_minutes: 0, day_end_minutes: 1440, nag_minutes: 15 });
  await clearFocus(userId);
});

test("Use this plan gives each suggested task its time, Top 3 first", async ({ page }) => {
  await resetTasks(userId, [
    { title: "Water the plants", dayOffset: 0, estimate: 5 },
    { title: "Pay the electricity bill", dayOffset: 0, estimate: 5, top: 1 },
  ]);
  await signIn(page, LOGIN);
  await page.getByRole("link", { name: "Timeline" }).click();
  await expect(page.getByRole("list", { name: "Today's timeline" })).toBeVisible();

  await page.getByRole("button", { name: "Use this plan · 2 tasks" }).click();
  await expect(page.getByText("Planned 2 tasks. Reminders are on.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^Use this plan/ })).toHaveCount(0);

  await expect.poll(async () => (await dbTask("Water the plants"))?.due_at ?? null).not.toBeNull();
  const top = await dbTask("Pay the electricity bill");
  const other = await dbTask("Water the plants");
  expect(top?.due_on).toBe(londonDay(0));
  expect(Date.parse(top!.due_at!)).toBeLessThan(Date.parse(other!.due_at!));
  expect(top?.remind_at).not.toBeNull();
});

test("quick add reads the day, time, length, and priority from the words", async ({ page }) => {
  await resetTasks(userId, []);
  await signIn(page, LOGIN);
  const input = page.getByRole("textbox", { name: "Add a task" });
  await input.click();
  await input.fill("Call mom tomorrow 6pm 15 min !high");
  await input.press("Enter");

  await expect.poll(async () => (await dbTask("Call mom"))?.due_on ?? "not saved").toBe(londonDay(1));
  const task = await dbTask("Call mom");
  expect(londonTime(task!.due_at!)).toBe("18:00");
  expect(task?.estimate_minutes).toBe(15);
  expect(task?.priority).toBe("high");
});

test("the check-in moves what's left to tomorrow, and Undo puts it all back", async ({ page }) => {
  await resetTasks(userId, [
    { title: "Book train tickets", dayOffset: -1 },
    { title: "Finish the report", dayOffset: 0, top: 1 },
    { title: "Pick up the dry cleaning", dayOffset: 0, at: [18, 0] },
    { title: "Dinner with Sam", dayOffset: 1 },
  ]);
  await signIn(page, LOGIN);
  await page.goto("/review");
  await settled(page);
  const sheet = page.getByRole("dialog", { name: "Sort out what's left" });
  await expect(sheet.getByText("3 still open.", { exact: false })).toBeVisible();

  await sheet.getByRole("button", { name: "Move all to tomorrow" }).click();
  await expect.poll(async () => (await dbTask("Book train tickets"))?.due_on).toBe(londonDay(1));
  // Moves are saved one by one, so wait for the last as well.
  await expect.poll(async () => (await dbTask("Pick up the dry cleaning"))?.due_on).toBe(londonDay(1));
  await expect.poll(async () => (await dbTask("Finish the report"))?.top_rank).toBeNull();
  const moved = await dbTask("Pick up the dry cleaning");
  expect(londonTime(moved!.due_at!)).toBe("18:00");
  expect((await dbTask("Finish the report"))?.top_rank).toBeNull();
  expect((await dbTask("Dinner with Sam"))?.due_on).toBe(londonDay(1));

  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(async () => (await dbTask("Finish the report"))?.top_rank).toBe(1);
  await expect.poll(async () => (await dbTask("Book train tickets"))?.due_on).toBe(londonDay(-1));
  await expect.poll(async () => (await dbTask("Pick up the dry cleaning"))?.due_on).toBe(londonDay(0));
});

test("Focus counts down, and Done completes the task and saves the time", async ({ page }) => {
  await resetTasks(userId, [{ title: "Write the summary", dayOffset: 0, estimate: 25 }]);
  await signIn(page, LOGIN);
  await row(page, "Write the summary").getByRole("link").click();
  await page.getByRole("dialog").getByRole("button", { name: "Focus" }).click();

  const focus = page.getByRole("dialog").filter({ has: page.getByRole("timer") });
  await expect(focus.getByRole("heading", { name: "Write the summary" })).toBeVisible();
  await expect(focus.getByRole("timer")).toHaveText(/^2[45]:\d\d$/);
  await expect(page).toHaveURL(/\/focus\/[0-9a-f-]{36}$/);

  await focus.getByRole("button", { name: "Done", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect.poll(async () => (await dbTask("Write the summary"))?.status).toBe("done");
  const task = await dbTask("Write the summary");
  await expect
    .poll(async () => {
      return focusSessions(userId);
    })
    .toEqual([{ task_id: task!.id, minutes: 1 }]);
});

test("Settings change the hours the timeline plans into", async ({ page }) => {
  await resetTasks(userId, []);
  await signIn(page, LOGIN);
  await page.getByRole("link", { name: /^Settings/ }).click();
  const sheet = page.getByRole("dialog", { name: "Settings" });

  await sheet.getByLabel("Starts").fill("09:00");
  await expect.poll(async () => (await profile())?.day_start_minutes).toBe(540);
  await sheet.getByLabel("Ends").fill("18:30");
  await expect.poll(async () => (await profile())?.day_end_minutes).toBe(1110);

  // An end less than an hour after the start is refused, with a reason.
  await sheet.getByLabel("Ends").fill("09:30");
  await expect(sheet.getByRole("alert")).toHaveText("The day has to end at least an hour after it starts.");
  expect((await profile())?.day_end_minutes).toBe(1110);
});
