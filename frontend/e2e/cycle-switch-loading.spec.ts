import { test, expect, type Page } from "@playwright/test";
import { instant } from "@next/playwright";
import { HEADLINE } from "@/app/headline";

// Switching the election cycle must never leave the page blank: the current
// cycle's page stays up with a loading bar over the cycle select until the next
// cycle is ready. `instant()` holds back the server's dynamic content, freezing
// the switch at what the user sees while a slow (cold) cycle loads.

const headline = (page: Page) =>
  page.getByRole("heading", { name: HEADLINE, exact: true });
const cycleSelect = (page: Page) =>
  page.getByRole("combobox", { name: "Election Cycle" });
const loadingBar = (page: Page) =>
  page.getByTestId("cycle-loading-bar").filter({ visible: true });

async function openDashboard(page: Page) {
  await page.goto("/");
  await expect(page.locator("svg circle").first()).toBeVisible();
}

// Counts animation frames in which the headline isn't on screen, from now until
// the current document unloads.
async function watchForBlankFrames(page: Page) {
  await page.evaluate((headlineText) => {
    const w = window as typeof window & { __blankFrames?: number };
    w.__blankFrames = 0;
    const tick = () => {
      const shown = [...document.querySelectorAll("h1")].some(
        (h) => h.textContent === headlineText && h.getClientRects().length > 0,
      );
      if (!shown) w.__blankFrames! += 1;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, HEADLINE);
}

const blankFrames = (page: Page) =>
  page.evaluate(
    () => (window as typeof window & { __blankFrames?: number }).__blankFrames,
  );

async function switchCycle(page: Page, to: string) {
  await watchForBlankFrames(page);
  await instant(page, async () => {
    await cycleSelect(page).selectOption(to);

    await expect(loadingBar(page)).toBeVisible();
    await expect(loadingBar(page)).toHaveText(to);
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: `Loading ${to} election data` }),
    ).toBeAttached();
    // The select is hidden under the bar, so it can't be changed again mid-load.
    await expect(cycleSelect(page)).toBeHidden();
    // The current cycle's page stays put while the next one loads.
    await expect(headline(page)).toBeVisible();
    await expect(page.locator("svg circle").first()).toBeVisible();
  });

  await expect(page).toHaveURL(new RegExp(`[?&]cycle=${to}\\b`));
  await expect(loadingBar(page)).toHaveCount(0);
  await expect(cycleSelect(page)).toHaveValue(to);
  await expect(page.locator("svg circle").first()).toBeVisible();
  expect(await blankFrames(page)).toBe(0);
}

for (const width of [1280, 375]) {
  test.describe(`cycle switch at ${width}px`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
    });

    test("keeps the page on screen with a loading bar until the next cycle is ready", async ({
      page,
    }) => {
      await openDashboard(page);
      const from = await cycleSelect(page).inputValue();
      const options = await cycleSelect(page)
        .locator("option")
        .allTextContents();
      const to = options.find((o) => o !== from)!;

      await switchCycle(page, to); // first visit to this cycle
      await switchCycle(page, from); // back to a cycle already loaded once
      await switchCycle(page, to);
    });

    // When the switch's request fails at the gateway (e.g. a 504 while a cold
    // backend spins up), Next falls back to a full page load of the new URL.
    test("a switch that falls back to a full page load shows the masthead and a loader, not a blank page", async ({
      page,
    }) => {
      await openDashboard(page);
      const from = await cycleSelect(page).inputValue();
      const options = await cycleSelect(page)
        .locator("option")
        .allTextContents();
      const to = options.find((o) => o !== from)!;

      await page.route(
        (url) => url.searchParams.has("_rsc"),
        (route) =>
          route.fulfill({
            status: 504,
            contentType: "text/html",
            body: "<h1>504 Gateway Timeout</h1>",
          }),
      );

      await instant(page, async () => {
        await cycleSelect(page).selectOption(to);
        await page.waitForURL(new RegExp(`[?&]cycle=${to}\\b`));
        await expect(
          page.locator(".text-masthead").filter({ visible: true }),
        ).toBeVisible();
        await expect(
          page.getByRole("status").filter({ hasText: "Loading election data" }),
        ).toBeVisible();
      });

      await page.unroute((url) => url.searchParams.has("_rsc"));
      await expect(headline(page)).toBeVisible();
      await expect(cycleSelect(page)).toHaveValue(to);
      await expect(page.locator("svg circle").first()).toBeVisible();
    });
  });
}
