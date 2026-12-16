import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/** Landing page screenshots, including the scroll effects mid-play. */

async function scrollTo(page: Page, selector: string, offset = 0) {
  await page.locator(selector).first().evaluate((el, by) => {
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - by });
  }, offset);
}

for (const scheme of ["light", "dark"] as const) {
  test(`landing in ${scheme} mode`, async ({ page }, info) => {
    const dir = `screenshots/${info.project.name}`;
    mkdirSync(dir, { recursive: true });
    const shot = (name: string) => page.screenshot({ path: `${dir}/landing-${name}-${scheme}.png` });
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // The hero picture draws its timeline, then checks a task off.
    await page.waitForTimeout(3500);
    await shot("hero");

    // On phones the picture sits below the buttons and plays when it scrolls in.
    await scrollTo(page, '[class*="heroVisual"]', 40);
    await page.waitForTimeout(3500);
    await shot("hero-visual");

    await page.getByRole("heading", { name: "Quiet by default. Clear when it's time." }).scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, 300);
    await page.waitForTimeout(2000);
    await shot("story");

    await page.mouse.wheel(0, 900);
    await page.waitForTimeout(2200);
    await shot("story-end");

    // Halfway down the timeline: the light is uncovering the day.
    await scrollTo(page, '[class*="timelineDemo"]', page.viewportSize()!.height * 0.55);
    await page.waitForTimeout(700);
    await shot("timeline-reveal");
    await scrollTo(page, '[class*="timelineDemo"]', 40);
    await page.waitForTimeout(900);
    await shot("timeline");

    await page.getByRole("heading", { name: "Small things that keep the list moving." }).evaluate((el) =>
      el.scrollIntoView({ block: "start" }),
    );
    await page.waitForTimeout(1200);
    await shot("features");

    await page.locator("#install").scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await shot("install");
  });
}
