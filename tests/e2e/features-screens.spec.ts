import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { clearFocus, ensureUser, findTask, resetTasks, settled, signIn, updateUser } from "./helpers";

/** Screenshots of the timeline, focus, check-in, stats, and plain-words quick add. */

const LOGIN = "features";

/** A day built around "now": done, overdue, timed, and tasks waiting for a slot. */
export const LIVE_DAY = [
  { title: "Morning run", doneMinutesAgo: 150 },
  { title: "Reply to Maya about the venue", doneMinutesAgo: 70 },
  { title: "Send the invoice to Ortega & Co", inMinutes: -50, estimate: 15 },
  { title: "Call the dentist", inMinutes: 40, estimate: 15, priority: "high" as const },
  { title: "Team planning", inMinutes: 150, estimate: 60 },
  { title: "Finish the quarterly report draft", dayOffset: 0, estimate: 60, top: 1 },
  { title: "Pay the electricity bill", dayOffset: 0, estimate: 15, priority: "medium" as const },
  { title: "Water the plants", dayOffset: 0, estimate: 10 },
  { title: "Book train tickets to Leeds", dayOffset: -1, estimate: 20 },
  { title: "Dinner with Sam", dayOffset: 1, at: [19, 30] as [number, number] },
];

async function shot(page: Page, project: string, name: string) {
  const dir = `screenshots/${project}`;
  mkdirSync(dir, { recursive: true });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${dir}/${name}.png` });
}

for (const scheme of ["light", "dark"] as const) {
  test(`new screens in ${scheme} mode`, async ({ page }, info) => {
    const project = info.project.name;
    await page.emulateMedia({ colorScheme: scheme });
    const userId = await ensureUser(LOGIN, "Ana Moreno");
    await updateUser(userId, { day_start_minutes: 0, day_end_minutes: 1440 });
    await resetTasks(userId, LIVE_DAY);
    await clearFocus(userId);
    await signIn(page, LOGIN);

    await shot(page, project, `today-v2-${scheme}`);

    await page.getByRole("link", { name: "Timeline" }).click();
    await expect(page.getByRole("list", { name: "Today's timeline" })).toBeVisible();
    await shot(page, project, `timeline-${scheme}`);
    await page.evaluate(() => window.scrollTo({ top: 0 }));
    await shot(page, project, `timeline-top-${scheme}`);

    await page.getByRole("link", { name: "Done", exact: true }).click();
    await expect(page.getByRole("heading", { name: "This week" })).toBeVisible();
    await shot(page, project, `done-stats-${scheme}`);

    await page.getByRole("link", { name: "Today", exact: true }).click();
    const input = page.getByRole("textbox", { name: "Add a task" });
    await input.click();
    await input.fill("Call mom tomorrow 6pm 15 min !high");
    await shot(page, project, `quick-add-parsed-${scheme}`);
    await page.keyboard.press("Escape");

    await page.goto("/review");
    await settled(page);
    await expect(page.getByRole("dialog", { name: "Sort out what's left" })).toBeVisible();
    await shot(page, project, `review-${scheme}`);

    const data = await findTask(userId, "Call the dentist");
    await page.goto(`/focus/${data!.id}`);
    await settled(page);
    await expect(page.getByRole("dialog", { name: "Call the dentist" })).toBeVisible();
    await page.waitForTimeout(1500);
    await shot(page, project, `focus-${scheme}`);
    await page.getByRole("button", { name: "End focus" }).click();
  });
}
