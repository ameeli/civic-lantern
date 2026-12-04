import { test, expect, type Page } from "@playwright/test";
import { chart } from "./support/chart";

const note = (page: Page) =>
  page.getByText(/^Source: Federal Election Commission/);

test("the source note credits the FEC with the data's refresh date", async ({
  page,
}) => {
  await page.goto("/?cycle=2024");

  await expect(note(page)).toHaveText(
    /^Source: Federal Election Commission, via OpenFEC\. Data as of [A-Z][a-z]+ \d{1,2}, \d{4}\. Filings can be amended or reported late\.$/,
  );
  await expect(
    page.getByRole("link", { name: "Federal Election Commission" }),
  ).toHaveAttribute("href", "https://www.fec.gov/data/");
  await expect(page.getByRole("link", { name: "OpenFEC" })).toHaveAttribute(
    "href",
    "https://api.open.fec.gov/developers/",
  );
});

for (const width of [1024, 1440]) {
  test(`the source note lines up with the chart's bottom at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1100 });
    await page.goto("/?cycle=2024");
    await expect(chart(page)).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    const bottom = (el: Element) => el.getBoundingClientRect().bottom;
    const noteBottom = await note(page).evaluate(bottom);
    const chartBottom = await chart(page).evaluate(
      (svg) => svg.closest(".col-span-12")!.getBoundingClientRect().bottom,
    );
    expect(Math.abs(noteBottom - chartBottom)).toBeLessThanOrEqual(1);
  });
}

for (const width of [375, 768]) {
  test(`the source note follows the spending text when stacked at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1100 });
    await page.goto("/?cycle=2024");
    await expect(chart(page)).toBeVisible();

    const top = (el: Element) => el.getBoundingClientRect().top;
    const noteTop = await note(page).evaluate(top);
    const textBottom = await page
      .getByText(/^AKA: Megadonor Spending/)
      .evaluate((el) => el.getBoundingClientRect().bottom);
    const chartTop = await chart(page).evaluate(top);
    expect(noteTop).toBeGreaterThan(textBottom);
    expect(noteTop).toBeLessThan(chartTop);
  });
}
