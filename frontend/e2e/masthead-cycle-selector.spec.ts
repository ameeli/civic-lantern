import { test, expect, type Locator, type Page } from "@playwright/test";

// The election cycle selector belongs to the masthead: on the title's line on
// large screens, under the date on smaller ones, and above the masthead rule
// (and so above the headline) at every width.

const cycleSelect = (page: Page) =>
  page.getByRole("combobox", { name: "Election Cycle" });
const mastheadTitle = (page: Page) =>
  page.getByRole("heading", { name: "The Civic Lantern", exact: true });
const headline = (page: Page) =>
  page.getByRole("heading", {
    name: "Grassroots Fundraising vs. Megadonor Spending: Which One Funds Your Candidate?",
  });
const dateLine = (page: Page) =>
  page.getByText(/day, /).filter({ visible: true });

async function box(locator: Locator) {
  const b = await locator.boundingBox();
  expect(b).not.toBeNull();
  return b!;
}

async function openDashboard(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto("/");
  await expect(cycleSelect(page)).toBeVisible();
  await expect(headline(page)).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

test("the cycle selector shares the masthead title's line on large screens", async ({
  page,
}) => {
  await openDashboard(page, 1440);
  const select = await box(cycleSelect(page));
  const title = await box(mastheadTitle(page));

  // Same row as the title, to its right.
  expect(select.y).toBeLessThan(title.y + title.height);
  expect(select.y + select.height).toBeGreaterThan(title.y);
  expect(select.x).toBeGreaterThan(title.x + title.width);
  expect(select.y + select.height).toBeLessThanOrEqual(
    (await box(headline(page))).y,
  );
});

for (const width of [375, 768]) {
  test(`the cycle selector sits under the masthead date at ${width}px`, async ({
    page,
  }) => {
    await openDashboard(page, width);
    const select = await box(cycleSelect(page));
    const date = await box(dateLine(page));
    const head = await box(headline(page));

    expect(select.y).toBeGreaterThanOrEqual(date.y + date.height);
    // Directly under the date, not pushed below the masthead rule.
    expect(select.y - (date.y + date.height)).toBeLessThan(16);
    expect(select.y + select.height).toBeLessThanOrEqual(head.y);
  });
}
