import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { ensureUser, findTask, openQuickAdd, resetTasks, SAMPLE_DAY, signIn } from "./helpers";

/**
 * Captures every screen at each project's viewport in light and dark mode,
 * for review against the design rules. Output: screenshots/<project>/.
 */

const LOGIN = "screens";
const SCHEMES = ["light", "dark"] as const;

async function shot(page: Page, project: string, name: string) {
  const dir = `screenshots/${project}`;
  mkdirSync(dir, { recursive: true });
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${dir}/${name}.png`, fullPage: false });
}

test.describe.configure({ mode: "serial" });

for (const scheme of SCHEMES) {
  test(`screens in ${scheme} mode`, async ({ page }, info) => {
    const project = info.project.name;
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "no-preference" });

    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
    await shot(page, project, `login-${scheme}`);

    const userId = await ensureUser(LOGIN, "Rahul Sharma");
    await resetTasks(userId, SAMPLE_DAY);
    await signIn(page, LOGIN);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await shot(page, project, `today-${scheme}`);

    // The Top 3 tickets and the rows under them.
    await page.getByRole("heading", { name: "Top 3" }).evaluate((el) => el.scrollIntoView({ block: "start" }));
    await page.waitForTimeout(600);
    await shot(page, project, `today-top-${scheme}`);
    await page.evaluate(() => window.scrollTo({ top: 0 }));

    await page.getByRole("link", { name: "Upcoming" }).click();
    await expect(page.getByRole("heading", { name: "Upcoming", level: 1 })).toBeVisible();
    await shot(page, project, `upcoming-${scheme}`);

    await page.getByRole("link", { name: "Done", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Done", level: 1 })).toBeVisible();
    await shot(page, project, `done-${scheme}`);

    await page.getByRole("link", { name: "Today", exact: true }).click();
    await page
      .getByRole("main")
      .getByRole("listitem")
      .filter({ hasText: "Finish the quarterly report draft" })
      .getByRole("link")
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await shot(page, project, `task-sheet-${scheme}`);

    await page.getByRole("button", { name: "Snooze", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Snooze until" })).toBeVisible();
    await shot(page, project, `snooze-${scheme}`);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
    await shot(page, project, `settings-${scheme}`);
    await page.keyboard.press("Escape");

    const input = await openQuickAdd(page);
    await input.fill("Buy oat milk");
    await shot(page, project, `quick-add-${scheme}`);
    await page.keyboard.press("Escape");

    // Deep link straight to a task, as a notification would.
    const data = await findTask(userId, "Dinner with Sam");
    await page.goto(`/tasks/${data!.id}`);
    await expect(page.getByRole("dialog")).toBeVisible();
    await shot(page, project, `deep-link-${scheme}`);

    await resetTasks(userId, []);
    await page.goto("/today");
    await expect(page.getByRole("main").getByText("Nothing planned for today.")).toBeVisible();
    await shot(page, project, `empty-today-${scheme}`);

    await resetTasks(userId, [
      { title: "Morning run", dayOffset: 0, doneAt: [7, 40] },
      { title: "Call the dentist", dayOffset: 0, doneAt: [9, 15] },
    ]);
    await page.goto("/today");
    await expect(page.getByRole("main").getByText("All clear for today.")).toBeVisible();
    await shot(page, project, `all-clear-${scheme}`);
  });
}
