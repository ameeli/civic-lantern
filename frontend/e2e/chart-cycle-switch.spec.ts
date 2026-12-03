import { test, expect, type Page } from "@playwright/test";
import { formatDollarsFull } from "@/utils/formatDollars";
import { chart } from "./support/chart";

const API_BASE = process.env.API_URL ?? "http://127.0.0.1:8000/api/v1";
const API_KEY = process.env.BACKEND_API_KEY;
if (!API_KEY) {
  throw new Error("BACKEND_API_KEY is not set (see frontend/.env.local)");
}
const AUTH = { headers: { Authorization: `Bearer ${API_KEY}` } };
const OFFICE = "H";
const DEFAULT_MAX_NAMED = 30;

async function fetchReadyCycles(): Promise<number[]> {
  const res = await fetch(`${API_BASE}/election-spending/cycles`, AUTH);
  return (await res.json()) as number[];
}

/** Positive House spends for a cycle, sorted descending, as the chart sees them. */
async function fetchHouseSpends(cycle: number): Promise<number[]> {
  const res = await fetch(
    `${API_BASE}/candidate-spending?cycle=${cycle}&office=${OFFICE}&sort_by=total_spending&order=desc&limit=1000`,
    AUTH,
  );
  const body = (await res.json()) as { items: { total_spending: number }[] };
  return body.items
    .map((i) => i.total_spending)
    .filter((v) => v > 0)
    .sort((a, b) => b - a);
}

function defaultRange(spends: number[]) {
  const count = Math.min(DEFAULT_MAX_NAMED, spends.length);
  return { min: spends[count - 1], max: spends[0], count };
}

const minInput = (page: Page) =>
  page.getByLabel("Minimum total spending amount");
const maxInput = (page: Page) =>
  page.getByLabel("Maximum total spending amount");
// Every bubble in the visible layer under House is a candidate.
const visibleBubbles = (page: Page) =>
  chart(page).locator('circle[opacity="0.7"]');

async function openHouse(page: Page, cycle: number) {
  await page.goto(`/?cycle=${cycle}`);
  await chart(page).locator('circle.fill-office-house[opacity="0.7"]').click();
  await expect(
    page.getByRole("navigation").getByText("House", { exact: true }),
  ).toBeVisible();
}

async function switchCycle(page: Page, cycle: number) {
  // The masthead renders a selector per layout; only one is visible.
  await page
    .getByLabel("Election Cycle")
    .locator("visible=true")
    .selectOption(String(cycle));
  await expect(page).toHaveURL(new RegExp(`[?&]cycle=${cycle}\\b`));
}

async function commit(page: Page, input: "min" | "max", dollars: number) {
  const box = input === "min" ? minInput(page) : maxInput(page);
  await box.fill(formatDollarsFull(dollars));
  await box.press("Enter");
}

async function expectDefaultHouseView(page: Page, spends: number[]) {
  const expected = defaultRange(spends);
  await expect(visibleBubbles(page)).toHaveCount(expected.count);
  await expect(
    page.getByText(`Candidates in range: ${expected.count}`, { exact: true }),
  ).toBeVisible();
  await expect(minInput(page)).toHaveValue(formatDollarsFull(expected.min));
  await expect(maxInput(page)).toHaveValue(formatDollarsFull(expected.max));
}

test.describe("Candidate spending pack chart: switching election cycle", () => {
  let first: number;
  let second: number;
  let firstSpends: number[];
  let secondSpends: number[];

  test.beforeAll(async () => {
    const cycles = await fetchReadyCycles();
    if (cycles.length < 2) {
      throw new Error(
        `need two ready cycles to switch between, got ${JSON.stringify(cycles)}`,
      );
    }
    [first, second] = cycles;
    [firstSpends, secondSpends] = await Promise.all([
      fetchHouseSpends(first),
      fetchHouseSpends(second),
    ]);
    // Guard the fixture: identical default views would hide a stale slider.
    expect(defaultRange(firstSpends)).not.toEqual(defaultRange(secondSpends));
  });

  test("the range slider follows the new cycle's House candidates", async ({
    page,
  }) => {
    await openHouse(page, first);
    await expectDefaultHouseView(page, firstSpends);

    await switchCycle(page, second);
    await expectDefaultHouseView(page, secondSpends);

    await switchCycle(page, first);
    await expectDefaultHouseView(page, firstSpends);
  });

  test("a custom range does not carry into the next cycle", async ({
    page,
  }) => {
    await openHouse(page, second);
    // Narrow to the top three spenders.
    await commit(page, "min", secondSpends[2]);
    await expect(visibleBubbles(page)).toHaveCount(3);

    await switchCycle(page, first);
    await expectDefaultHouseView(page, firstSpends);
  });

  test("an empty range explains itself and can be reset", async ({ page }) => {
    // The widest gap between two adjacent House spends has no candidates.
    const gaps = firstSpends
      .slice(1)
      .map((low, i) => ({ low, high: firstSpends[i] }));
    const gap = gaps.reduce((a, b) =>
      b.high - b.low > a.high - a.low ? b : a,
    );
    const min = Math.ceil(gap.low) + 1;
    const max = Math.floor(gap.high) - 1;

    await openHouse(page, first);
    const status = page
      .getByRole("status")
      .filter({ hasText: "No candidates between" });
    await expect(status).toHaveCount(0);

    await commit(page, "min", min);
    await commit(page, "max", max);

    await expect(visibleBubbles(page)).toHaveCount(0);
    await expect(status).toContainText(
      `No candidates between ${formatDollarsFull(min)} and ${formatDollarsFull(max)}`,
    );

    await status.getByRole("button", { name: "Reset range" }).click();
    await expect(status).toHaveCount(0);
    await expectDefaultHouseView(page, firstSpends);
  });
});
