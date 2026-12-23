import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import {
  clearRateLimits,
  deleteUserByLogin,
  ensureUser,
  findTask,
  openQuickAdd,
  resetTasks,
  settled,
  signIn,
  topTitles,
  updateTaskRow,
  updateUser,
} from "./helpers";

const LOGIN = "flows";
let userId = "";

function envValue(name: string): string {
  const line = readFileSync(".env.local", "utf8")
    .split(/\r?\n/)
    .find((l) => l.startsWith(`${name}=`));
  return line ? line.slice(name.length + 1) : "";
}

async function dbTask(title: string) {
  return findTask(userId, title);
}

function row(page: Page, title: string): Locator {
  return page.getByRole("main").getByRole("listitem").filter({ hasText: title });
}

async function swipe(page: Page, target: Locator, dx: number) {
  // Motion loads its drag code after first paint.
  await page.waitForLoadState("networkidle");
  // Clear of the floating menu at the bottom, as a thumb would be.
  await target.evaluate((el) => el.scrollIntoView({ block: "center" }));
  const box = await target.boundingBox();
  if (!box) throw new Error("row not visible");
  const y = box.y + box.height / 2;
  const x = box.x + box.width / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(x + (dx * i) / 12, y + i * 0.3);
  await page.mouse.up();
}

test.describe.configure({ mode: "serial" });

test.beforeAll(async () => {
  userId = await ensureUser(LOGIN, "Flow Tester");
});

test.beforeEach(async ({ page }) => {
  await resetTasks(userId, [
    { title: "Water the plants", dayOffset: 0 },
    { title: "Pay the electricity bill", dayOffset: 0, priority: "medium" },
    { title: "Fix the bike light", dayOffset: null },
  ]);
  await signIn(page, LOGIN);
});

test("quick add puts the task on Today at once and saves it", async ({ page }) => {
  const input = await openQuickAdd(page);
  await expect(page.getByRole("button", { name: "Today" })).toHaveAttribute("aria-pressed", "true");
  await input.fill("Buy oat milk");
  await input.press("Enter");
  await expect(row(page, "Buy oat milk")).toBeVisible();
  await expect.poll(async () => (await dbTask("Buy oat milk"))?.due_on ?? "not saved").toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await page.reload();
  await settled(page);
  await expect(row(page, "Buy oat milk")).toBeVisible();
});

test("adding for tomorrow offers a way to see it", async ({ page }) => {
  const input = await openQuickAdd(page);
  await page.getByRole("button", { name: "Tomorrow" }).click();
  await input.fill("Post the parcel");
  await input.press("Enter");
  await expect(page.getByRole("status").getByText("Added to Upcoming")).toBeVisible();
  await page.getByRole("button", { name: "Show" }).click();
  await expect(page).toHaveURL(/\/upcoming$/);
  await expect(page.getByRole("main").getByRole("heading", { name: "Tomorrow" })).toBeVisible();
  await expect(row(page, "Post the parcel")).toBeVisible();
});

test("completing checks the row, moves it to Done, and can be undone", async ({ page }) => {
  await expect(page.getByText("0 of 2 done")).toBeVisible();
  await row(page, "Water the plants").getByRole("checkbox").click();
  await expect(row(page, "Water the plants").getByRole("checkbox")).toHaveAttribute("aria-checked", "true");
  await expect(row(page, "Water the plants")).toHaveCount(0, { timeout: 3000 });
  await expect(page.getByText("1 of 2 done")).toBeVisible();
  await expect.poll(async () => (await dbTask("Water the plants"))?.status).toBe("done");

  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect(row(page, "Water the plants")).toBeVisible();
  await expect.poll(async () => (await dbTask("Water the plants"))?.status).toBe("open");
});

test("swipe right completes, swipe left offers snooze times", async ({ page }) => {
  await swipe(page, row(page, "Water the plants"), 150);
  await expect(row(page, "Water the plants")).toHaveCount(0, { timeout: 3000 });
  await expect.poll(async () => (await dbTask("Water the plants"))?.status).toBe("done");

  await swipe(page, row(page, "Pay the electricity bill"), -150);
  const sheet = page.getByRole("dialog", { name: "Snooze until" });
  await expect(sheet).toBeVisible();
  await sheet.getByRole("button", { name: /^Tomorrow morning/ }).click();
  await expect(page.getByRole("status").getByText(/Snoozed until tomorrow 09:00/)).toBeVisible();
  await expect(row(page, "Pay the electricity bill")).toHaveCount(0);
  await expect.poll(async () => (await dbTask("Pay the electricity bill"))?.due_at ?? null).not.toBeNull();
  const snoozed = await dbTask("Pay the electricity bill");
  expect(Date.parse(snoozed!.remind_at!)).toBe(Date.parse(snoozed!.due_at!));
  expect(Date.parse(snoozed!.due_at!)).toBeGreaterThan(Date.now());
});

test("a failed save puts the row back and offers Retry", async ({ page }) => {
  await page.route("**/api/tasks/*", (route) =>
    route.request().method() === "PATCH" ? route.fulfill({ status: 500, body: "{}" }) : route.continue(),
  );
  await row(page, "Water the plants").getByRole("checkbox").click();
  await expect(page.getByRole("status").getByText("Couldn't save the change.")).toBeVisible();
  await expect(row(page, "Water the plants").getByRole("checkbox")).toHaveAttribute("aria-checked", "false");
  expect((await dbTask("Water the plants"))?.status).toBe("open");

  await page.unroute("**/api/tasks/*");
  await page.getByRole("status").getByRole("button", { name: "Retry" }).click();
  await expect(row(page, "Water the plants")).toHaveCount(0, { timeout: 3000 });
  await expect.poll(async () => (await dbTask("Water the plants"))?.status).toBe("done");
});

test("a task opens as a sheet with its own URL, and edits save", async ({ page }) => {
  await row(page, "Water the plants").getByRole("link").click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toBeVisible();
  await expect(page).toHaveURL(/\/tasks\/[0-9a-f-]{36}$/);

  const title = sheet.getByRole("textbox", { name: "Title" });
  await title.fill("Water the plants and the herbs");
  await title.press("Enter");
  await sheet.getByRole("radio", { name: "High" }).click();
  await sheet.getByRole("button", { name: "30 min" }).click();
  const step = sheet.getByRole("textbox", { name: "Add a step" });
  await step.fill("Fill the can");
  await step.press("Enter");
  await expect(sheet.getByRole("textbox", { name: "Step", exact: true })).toHaveValue("Fill the can");
  await sheet.getByRole("button", { name: "Add to Top 3" }).click();

  await expect
    .poll(async () => {
      const t = await dbTask("Water the plants and the herbs");
      return t && `${t.priority}|${t.estimate_minutes}|${t.steps.length}|${t.top_rank}`;
    })
    .toBe("high|30|1|1");

  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/today$/);
  await expect(page.getByRole("main").getByRole("heading", { name: "Top 3" })).toBeVisible();

  // Straight to the URL, as a notification does.
  const id = (await dbTask("Water the plants and the herbs"))!.id;
  await page.goto(`/tasks/${id}`);
  await settled(page);
  await expect(page.getByRole("dialog").getByRole("textbox", { name: "Title" })).toHaveValue(
    "Water the plants and the herbs",
  );
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await expect(page).toHaveURL(/\/today$/);
});

test("Top 3 reorders with a long press and drag", async ({ page }) => {
  await resetTasks(userId, [
    { title: "First thing", dayOffset: 0, top: 1 },
    { title: "Second thing", dayOffset: 0, top: 2 },
    { title: "Third thing", dayOffset: 0, top: 3 },
  ]);
  await page.reload();
  await settled(page);
  await page.waitForLoadState("networkidle");
  const first = row(page, "First thing");
  const third = row(page, "Third thing");
  // The tiles push the list down; bring all three rows above the floating menu.
  await first.evaluate((el) => el.scrollIntoView({ block: "start" }));
  const from = (await first.boundingBox())!;
  const to = (await third.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(500);
  const steps = 16;
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2 + ((to.y - from.y + 20) * i) / steps);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
  await expect.poll(() => topTitles(userId)).toBe("Second thing, Third thing, First thing");
});

test("the reminder cron claims due reminders, repeats them, and needs its secret", async ({ request }) => {
  await updateUser(userId, { nag_minutes: 15 });
  await resetTasks(userId, [{ title: "Due right now", dayOffset: 0, at: [23, 59] }]);
  const task = await dbTask("Due right now");
  const makeDue = () => updateTaskRow(task!.id, { remind_at: new Date(Date.now() - 60_000) });
  const runCron = () =>
    request.post("/api/cron/reminders", { headers: { Authorization: `Bearer ${envValue("CRON_SECRET")}` } });
  await makeDue();

  const denied = await request.post("/api/cron/reminders");
  expect(denied.status()).toBe(401);

  const ok = await runCron();
  expect(ok.status()).toBe(200);
  // The app also runs this job itself every minute, and it claims every due
  // reminder in the database. What matters is that this one went out once.
  const sent = await dbTask("Due right now");
  expect(sent?.reminded_at).not.toBeNull();
  expect(sent?.nag_count).toBe(1);
  // Not answered yet, so the same reminder is booked again 15 minutes later.
  expect(Date.parse(sent!.remind_at!) - Date.parse(sent!.reminded_at!)).toBeCloseTo(15 * 60_000, -3);

  // A second run right away finds nothing new to send for it.
  expect((await runCron()).status()).toBe(200);
  expect((await dbTask("Due right now"))?.nag_count).toBe(1);

  // With repeats turned off, the next send is the last one.
  await updateUser(userId, { nag_minutes: 0 });
  await makeDue();
  expect((await runCron()).status()).toBe(200);
  const last = await dbTask("Due right now");
  expect(last?.nag_count).toBe(2);
  expect(last?.remind_at).toBeNull();
  await updateUser(userId, { nag_minutes: 15 });
});

test("creating an account and signing in with an ID and password", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  const loginId = `e2e-${Date.now()}`;
  const password = "a-good-password-1";
  await clearRateLimits();

  try {
    await page.goto("/login");
    await page.getByRole("button", { name: "Create an account" }).click();
    await expect(page.getByRole("heading", { name: "Create an account" })).toBeVisible();
    await page.getByRole("textbox", { name: "Your ID" }).fill(loginId);
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.locator("#login-error")).toHaveText("Your password needs at least 8 characters.");

    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForURL("**/today");
    await expect(page.getByRole("main").getByText("Nothing planned for today.")).toBeVisible();

    // The same ID can't be taken twice.
    const taken = await page.request.post("/api/auth/signup", {
      data: { id: loginId.toUpperCase(), password },
      headers: { Origin: new URL(page.url()).origin },
    });
    expect(taken.status()).toBe(409);

    // Sign out, then back in with the ID and password.
    await page.getByRole("link", { name: /^Settings/ }).click();
    await page.getByRole("dialog", { name: "Settings" }).getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL("**/login");
    await page.getByRole("textbox", { name: "Your ID" }).fill(loginId);
    await page.getByLabel("Password", { exact: true }).fill("wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.locator("#login-error")).toHaveText("That ID and password don't match.");
    await page.getByLabel("Password", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL("**/today");
    await expect(page.getByRole("main").getByText("Nothing planned for today.")).toBeVisible();
  } finally {
    await deleteUserByLogin(loginId);
    await context.close();
  }
});
