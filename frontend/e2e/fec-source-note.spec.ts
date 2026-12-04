import { test, expect, type Page } from "@playwright/test";
import { chart } from "./support/chart";

const note = (page: Page) =>
  page.getByText(/^Source: Federal Election Commission/);
const disclaimer = (page: Page) =>
  page.getByText(/^For informational purposes only/);

test("the source note credits the FEC with the data's refresh date and disclaims advice", async ({
  page,
}) => {
  await page.goto("/?cycle=2024");

  await expect(note(page)).toHaveText(
    /^Source: Federal Election Commission, via OpenFEC\. Data as of [A-Z][a-z]+ \d{1,2}, \d{4}\. Filings can be amended or reported late\.$/,
  );
  await expect(disclaimer(page)).toHaveText(
    "For informational purposes only; not legal, financial or voting advice. " +
      "The Civic Lantern does not support or oppose any candidate.",
  );
  await expect(
    page.getByRole("link", { name: "Federal Election Commission" }),
  ).toHaveAttribute("href", "https://www.fec.gov/data/");
  await expect(page.getByRole("link", { name: "OpenFEC" })).toHaveAttribute(
    "href",
    "https://api.open.fec.gov/developers/",
  );
});

for (const width of [1024, 1060, 1280, 1440]) {
  test(`the source note lines up with the chart's bottom at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 1100 });
    await page.goto("/?cycle=2024");
    await expect(chart(page)).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    const bottom = (el: Element) => el.getBoundingClientRect().bottom;
    // The disclaimer is the pinned block's last line.
    const noteBottom = await disclaimer(page).evaluate(bottom);
    const chartBottom = await chart(page).evaluate(
      // The chart's bordered box, not its grid column, which stretches to
      // whichever column is taller.
      (svg) => svg.closest(".border-ink-thin")!.getBoundingClientRect().bottom,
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
    const blockBottom = await disclaimer(page).evaluate(
      (el) => el.getBoundingClientRect().bottom,
    );
    expect(blockBottom).toBeLessThan(chartTop);
  });
}
