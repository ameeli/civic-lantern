import { test, expect } from "@playwright/test";
import { chart } from "./support/chart";

for (const width of [320, 375, 640, 1024, 1440]) {
  test(`context keeps its space through drill-down and back at ${width}px`, async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 1100 });
    await page.goto("/?cycle=2024");
    const svg = chart(page);
    const office = svg.locator('circle.fill-office-senate[opacity="0.7"]');
    await expect(office).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const slot = page.locator('[aria-live="polite"]').filter({
      has: page.locator('[data-slot-layer="hint"]'),
    });
    const key = page.getByRole("list", { name: "Spending key" });
    const measure = () =>
      slot.evaluate((el) => ({
        top: el.getBoundingClientRect().top + window.scrollY,
        height: el.getBoundingClientRect().height,
        pageHeight: document.documentElement.scrollHeight,
        pageWidth: document.documentElement.scrollWidth,
      }));
    const initial = await measure();
    const metrics: unknown[] = [];

    async function check(level: string, active: string) {
      await expect(
        slot.locator(`[data-slot-layer="${active}"]`),
      ).toBeVisible();
      for (const layer of await slot.locator("[data-slot-layer]").all()) {
        if ((await layer.getAttribute("data-slot-layer")) === active) {
          await expect(layer).not.toHaveAttribute("inert", "");
        } else {
          await expect(layer).toBeHidden();
          await expect(layer).toHaveAttribute("inert", "");
        }
      }
      // D3 zooms for 750ms; capture the settled end-user view.
      await page.waitForTimeout(800);
      const current = await measure();
      metrics.push({ level, ...current });
      expect(current.top).toBeCloseTo(initial.top, 0);
      expect(current.height).toBeCloseTo(initial.height, 0);
      expect(current.pageHeight).toBe(initial.pageHeight);
      expect(current.pageWidth).toBeLessThanOrEqual(width);
      await page.screenshot({
        path: testInfo.outputPath(`${width}-${level}.png`),
        fullPage: true,
      });
    }

    await expect(
      page.getByText("Tap or click a circle to explore"),
    ).toBeVisible();
    await expect(page.getByRole("slider")).toHaveCount(0);
    await expect(key).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Campaign Spending", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("The Two Types of Independent Expenditures"),
    ).toHaveCount(0);
    await check("all-races", "hint");

    await office.click();
    await expect(page.getByText(/Candidates in range: \d+/)).toBeVisible();
    await expect(page.getByRole("slider")).toHaveCount(2);
    await expect(key).toHaveCount(0);
    const min = page.getByRole("slider", {
      name: "Minimum total spending",
      exact: true,
    });
    const before = Number(await min.getAttribute("aria-valuenow"));
    await min.press("ArrowRight");
    await expect
      .poll(async () => Number(await min.getAttribute("aria-valuenow")))
      .toBeGreaterThan(before);
    await check("office", "range");

    await svg.locator('circle[opacity="0.7"]').first().click();
    await expect(key).toBeVisible();
    await expect(page.getByRole("slider")).toHaveCount(0);
    const entries = key.getByRole("listitem");
    await expect(entries).toHaveCount(3);
    const titles = [
      "Independent Support",
      "Independent Opposition",
      "Campaign Spending",
    ];
    const swatches = [];
    for (let i = 0; i < titles.length; i++) {
      const entry = entries.nth(i);
      await expect(entry.locator("strong")).toHaveText(titles[i]);
      const style = await entry.evaluate((el) => {
        const title = getComputedStyle(el.querySelector("strong")!);
        const body = getComputedStyle(el.querySelector("p")!);
        const swatch = getComputedStyle(el.querySelector("circle")!);
        return {
          titleSize: title.fontSize,
          bodySize: body.fontSize,
          weight: Number(title.fontWeight),
          fill: swatch.fill,
          opacity: swatch.opacity,
        };
      });
      expect(style.titleSize).toBe(style.bodySize);
      expect(style.weight).toBeGreaterThanOrEqual(700);
      swatches.push(`${style.fill}/${style.opacity}`);
    }
    const colors = await svg
      .locator('circle[opacity="0.7"]')
      .evaluateAll((els) =>
        els.map(
          (el) =>
            `${getComputedStyle(el).fill}/${getComputedStyle(el).opacity}`,
        ),
      );
    expect(new Set(swatches)).toEqual(new Set(colors));
    await expect(entries.nth(2)).toContainText(
      "Money spent by the candidate’s own campaign, which controls how it’s spent.",
    );
    await check("candidate", "key");

    await page.getByRole("button", { name: "Senate", exact: true }).click();
    await check("back-to-office", "range");
    await page.getByRole("button", { name: "All Races", exact: true }).click();
    await expect(
      page.getByText("Tap or click a circle to explore"),
    ).toBeVisible();
    await check("back-to-all-races", "hint");
    await testInfo.attach("layout-measurements", {
      body: JSON.stringify(metrics, null, 2),
      contentType: "application/json",
    });
  });
}
