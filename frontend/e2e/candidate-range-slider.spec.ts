import { test, expect } from "@playwright/test";
import { formatDollars, formatDollarsFull } from "@/utils/formatDollars";
import { chart } from "./support/chart";

const API_BASE = process.env.API_URL ?? "http://127.0.0.1:8000/api/v1";
const API_KEY = process.env.BACKEND_API_KEY;
if (!API_KEY) {
  throw new Error("BACKEND_API_KEY is not set (see frontend/.env.local)");
}
const AUTH = { headers: { Authorization: `Bearer ${API_KEY}` } };
const CYCLE = 2024;
const OFFICE = "S";

async function fetchSenateDefaultRange() {
  const res = await fetch(
    `${API_BASE}/candidate-spending?cycle=${CYCLE}&office=${OFFICE}&sort_by=total_spending&order=desc&limit=1000`,
    AUTH,
  );
  const body = (await res.json()) as {
    items: { total_spending: number }[];
    total_count: number;
  };
  const spends = body.items.map((i) => i.total_spending).sort((a, b) => b - a);
  return {
    max: spends[0],
    defaultMin: spends[Math.min(30, spends.length) - 1],
    trueTotal: spends.reduce((a, b) => a + b, 0),
    count: body.total_count,
  };
}

async function fetchTopSpend(office: string) {
  const res = await fetch(
    `${API_BASE}/candidate-spending?cycle=${CYCLE}&office=${office}&sort_by=total_spending&order=desc&limit=1`,
    AUTH,
  );
  const body = (await res.json()) as { items: { total_spending: number }[] };
  return body.items[0].total_spending;
}

test.describe("Candidate spending pack chart: dollar-range slider", () => {
  test("chart loads with three office bubbles and no console errors", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(String(err)));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto(`/?cycle=${CYCLE}`);
    // Depth-3 spending leaves reuse office color classes (e.g. "Outside Support"
    // also renders fill-office-house), so scope to the currently visible layer.
    await expect(
      chart(page).locator('circle.fill-office-senate[opacity="0.7"]'),
    ).toBeVisible();
    await expect(
      chart(page).locator('circle.fill-office-house[opacity="0.7"]'),
    ).toBeVisible();
    await expect(
      chart(page).locator('circle.fill-office-president[opacity="0.7"]'),
    ).toBeVisible();

    expect(errors).toEqual([]);
  });

  test("drilling into Senate hides other offices' candidates (only Senate's own subtree is visible)", async ({
    page,
  }) => {
    await page.goto(`/?cycle=${CYCLE}`);
    await chart(page).locator("circle.fill-office-senate").click();
    await expect(page.getByText("Candidates in range: 30")).toBeVisible();

    // Only Senate's 30 default candidates should render — not President's or
    // House's, even though they share the same depth in the hierarchy.
    await expect(chart(page).locator('circle[opacity="0.7"]')).toHaveCount(30);
    await expect(
      chart(page).locator('circle.fill-office-house[opacity="0.7"]'),
    ).toHaveCount(0);
    await expect(
      chart(page).locator('circle.fill-office-president[opacity="0.7"]'),
    ).toHaveCount(0);
  });

  test("drilling into Senate shows the slider with the correct default range and count", async ({
    page,
  }) => {
    const expected = await fetchSenateDefaultRange();

    await page.goto(`/?cycle=${CYCLE}`);
    await chart(page).locator("circle.fill-office-senate").click();

    // Breadcrumb reflects the drill-in.
    await expect(
      page.getByRole("navigation").getByText("Senate", { exact: true }),
    ).toBeVisible();

    // Slider appears with the default top-30 range.
    await expect(page.getByText(/Candidates in range: 30/)).toBeVisible();

    const maxLabel = formatDollars(expected.max);
    const minInput = page.getByLabel("Minimum total spending amount");
    const maxInput = page.getByLabel("Maximum total spending amount");

    // Both the SVG candidate label and the slider's static end label can show
    // the same top-spend figure, so scope to the plain (non-SVG) label.
    await expect(page.locator("span", { hasText: maxLabel })).toBeVisible();
    await expect(minInput).toHaveValue(formatDollarsFull(expected.defaultMin));
    await expect(maxInput).toHaveValue(formatDollarsFull(expected.max));
  });

  test("dragging the min handle narrows the visible candidates without losing zoom", async ({
    page,
  }) => {
    await page.goto(`/?cycle=${CYCLE}`);
    await chart(page).locator("circle.fill-office-senate").click();
    await expect(page.getByText("Candidates in range: 30")).toBeVisible();

    const totalBefore = await chart(page)
      .locator('circle[opacity="0.7"]')
      .count();
    expect(totalBefore).toBe(30);

    const handle = page.getByRole("slider", { name: "Minimum total spending" });
    await handle.scrollIntoViewIfNeeded();
    const box = await handle.boundingBox();
    if (!box) throw new Error("slider handle has no bounding box");

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    // Drag the min handle a fixed distance right, narrowing the range.
    await page.mouse.move(box.x + 150, box.y + box.height / 2, { steps: 10 });
    await page.mouse.up();

    // The chart rebuilds on release, but stays zoomed into Senate.
    await expect(
      page.getByRole("navigation").getByText("Senate", { exact: true }),
    ).toBeVisible();

    const countAfterText = await page
      .getByText(/Candidates in range: \d+/)
      .textContent();
    expect(countAfterText).not.toBe("Candidates in range: 30");

    const countAfter = Number(countAfterText?.match(/\d+/)?.[0]);
    expect(countAfter).toBeLessThan(30);

    // The count label updates synchronously from the slider's own state, but
    // the actual SVG rebuild happens a tick later via the parent's effect —
    // poll rather than taking a one-shot count.
    await expect(chart(page).locator('circle[opacity="0.7"]')).toHaveCount(
      countAfter,
    );
  });

  test("Senate's office-bubble size is unaffected by narrowing its slider range", async ({
    page,
  }) => {
    await page.goto(`/?cycle=${CYCLE}`);
    const senateCircle = chart(page).locator("circle.fill-office-senate");
    const radiusBefore = await senateCircle.getAttribute("r");

    await senateCircle.click();
    await expect(page.getByText(/Candidates in range: \d+/)).toBeVisible();

    const handle = page.getByRole("slider", { name: "Minimum total spending" });
    await handle.scrollIntoViewIfNeeded();
    const box = await handle.boundingBox();
    if (!box) throw new Error("slider handle has no bounding box");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + 150, box.y + box.height / 2, { steps: 10 });
    await page.mouse.up();

    // Zoom back out to root and compare the office bubble's radius.
    await page
      .getByRole("navigation")
      .getByText("All Races", { exact: true })
      .click();
    await expect(
      chart(page).locator("circle.fill-office-senate"),
    ).toBeVisible();

    // The zoom-out animates for 750ms before the range resets and the chart
    // rebuilds, so poll until the radius settles rather than sampling mid-tween.
    await expect
      .poll(async () =>
        Number(
          await chart(page)
            .locator("circle.fill-office-senate")
            .getAttribute("r"),
        ),
      )
      .toBeCloseTo(Number(radiusBefore), 1);
  });

  test("slider shows only while an office is focused, for that office", async ({
    page,
  }) => {
    const [senateTop, houseTop] = await Promise.all([
      fetchTopSpend("S"),
      fetchTopSpend("H"),
    ]);
    const minHandle = page.getByRole("slider", {
      name: "Minimum total spending",
    });
    const maxHandle = page.getByRole("slider", {
      name: "Maximum total spending",
    });

    await page.goto(`/?cycle=${CYCLE}`);
    await expect(
      chart(page).locator('circle.fill-office-senate[opacity="0.7"]'),
    ).toBeVisible();
    await expect(minHandle).toHaveCount(0);

    await chart(page).locator("circle.fill-office-senate").click();
    await expect(maxHandle).toHaveAttribute("aria-valuemax", String(senateTop));

    await page.getByRole("button", { name: "All Races" }).click();
    await expect(minHandle).toHaveCount(0);

    await chart(page)
      .locator('circle.fill-office-house[opacity="0.7"]')
      .click();
    await expect(maxHandle).toHaveAttribute("aria-valuemax", String(houseTop));

    // Drilling into a candidate (one level below the office) hides it again.
    await chart(page).locator('circle[opacity="0.7"]').first().click();
    await expect(minHandle).toHaveCount(0);
  });

  // Phone widths: the slider used to be 45% of the chart card (a ~125px track
  // at 375px), which clipped the dollar inputs to misleading amounts and
  // wrapped the count label over the lower bound label.
  for (const width of [320, 375]) {
    test(`slider stays usable and shows full dollar amounts at ${width}px`, async ({
      page,
    }) => {
      const expected = await fetchSenateDefaultRange();
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/?cycle=${CYCLE}`);
      await chart(page).locator("circle.fill-office-senate").click();
      const countLabel = page.getByText(/Candidates in range: \d+/);
      await expect(countLabel).toBeVisible();
      await page.evaluate(() => document.fonts.ready);

      const minInput = page.getByLabel("Minimum total spending amount");
      const maxInput = page.getByLabel("Maximum total spending amount");
      await expect(minInput).toHaveValue(
        formatDollarsFull(expected.defaultMin),
      );
      await expect(maxInput).toHaveValue(formatDollarsFull(expected.max));

      // The whole value is visible: nothing overflows the input's content box.
      for (const input of [minInput, maxInput]) {
        const { clientWidth, scrollWidth } = await input.evaluate((el) => ({
          clientWidth: el.clientWidth,
          scrollWidth: el.scrollWidth,
        }));
        expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
      }

      // The track spans the chart's width, not a sliver of it.
      const track = page
        .getByRole("slider", { name: "Minimum total spending" })
        .locator("..");
      const trackBox = await track.boundingBox();
      const chartBox = await chart(page).boundingBox();
      if (!trackBox || !chartBox) throw new Error("missing layout box");
      expect(trackBox.width).toBeGreaterThanOrEqual(chartBox.width * 0.9);

      // The count label sits entirely above the bound labels.
      const labelBox = await countLabel.boundingBox();
      const boundsRowBox = await track
        .locator("xpath=preceding-sibling::div[1]")
        .boundingBox();
      if (!labelBox || !boundsRowBox) throw new Error("missing label box");
      expect(labelBox.y + labelBox.height).toBeLessThanOrEqual(boundsRowBox.y);

      for (const input of [minInput, maxInput]) {
        await input.fill("$145,000,000");
        await expect(input).toHaveValue("$145,000,000");
        const { clientWidth, scrollWidth } = await input.evaluate((el) => ({
          clientWidth: el.clientWidth,
          scrollWidth: el.scrollWidth,
        }));
        expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
        const inputBox = await input.boundingBox();
        if (!inputBox) throw new Error("missing input box");
        expect(inputBox.x).toBeGreaterThanOrEqual(0);
        expect(inputBox.x + inputBox.width).toBeLessThanOrEqual(width);
      }

      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    });
  }
});
