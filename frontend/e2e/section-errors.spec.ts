import {
  test,
  expect,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { HEADLINE } from "@/app/headline";
import { chart } from "./support/chart";

// Drives e2e/support/fault-proxy.mjs, which playwright.config.ts puts between
// the app and the backend.
const PROXY = `http://127.0.0.1:${process.env.E2E_FAULT_PROXY_PORT ?? 8099}/__faults`;

// The e2e backend has one ready cycle, 2024. The proxy lists a second, 2022,
// served from 2024's data.
const VIRTUAL_CYCLE = [
  { match: "/election-spending/cycles$", json: [2024, 2022] },
  { match: "(/election-spending/|[?&]cycle=)2022", rewrite: ["2022", "2024"] },
];
const SUMMARY_2022 = "/election-spending/2022$";
const FRESHNESS_2022 = "/election-spending/2022/freshness$";
const CYCLES = "/election-spending/cycles$";
const SENATE_2022 = "office=S.*cycle=2022|cycle=2022.*office=S";

interface Fault {
  match: string;
  times?: number;
  status?: number;
  drop?: boolean;
}

async function setFaults(request: APIRequestContext, faults: Fault[]) {
  const res = await request.put(PROXY, { data: [...faults, ...VIRTUAL_CYCLE] });
  expect(res.ok()).toBe(true);
}

async function backendCalls(request: APIRequestContext, match: string) {
  const log = (await (await request.get(PROXY)).json()) as { url: string }[];
  return log.filter(({ url }) => new RegExp(match).test(url)).length;
}

const cycleSelect = (page: Page) =>
  page.getByRole("combobox", { name: "Election Cycle" });
const totals = (page: Page) => page.locator("h3.text-2xl");
const senateBubble = (page: Page) =>
  chart(page).locator("circle.fill-office-senate");
// Next's route announcer is also an (empty) alert.
const sectionErrors = (page: Page) =>
  page.getByRole("alert").filter({ hasText: "Couldn't load" });

// The page outside the failed section: masthead, cycle switcher, headline.
async function expectPageIntact(page: Page, cycle: number) {
  await expect(
    page.getByRole("heading", { name: "The Civic Lantern", exact: true }),
  ).toBeVisible();
  await expect(cycleSelect(page)).toHaveValue(String(cycle));
  await expect(
    page.getByRole("heading", {
      name: HEADLINE,
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Something went wrong loading election data."),
  ).toHaveCount(0);
}

test.describe("A failed backend call stays inside its section", () => {
  // The proxy's faults are global, so these tests must not overlap.
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async ({ request }) => {
    await setFaults(request, []);
    await request.get("/?cycle=2022");
    test.skip(
      (await backendCalls(request, "cycle=2022")) === 0,
      "The app server isn't routed through the fault proxy: stop any server " +
        "already on the e2e port so Playwright starts its own.",
    );
  });

  test.afterEach(async ({ request }) => {
    await setFaults(request, []);
  });

  test("cycle discovery failing on both attempts keeps the masthead and retries locally", async ({
    page,
    request,
  }) => {
    await setFaults(request, [{ match: CYCLES, status: 503 }]);
    await page.goto("/?cycle=2022");

    await expect(
      page.getByRole("heading", { name: "The Civic Lantern", exact: true }),
    ).toBeVisible();
    const alert = sectionErrors(page);
    await expect(alert).toContainText("Couldn't load election cycles.");
    await expect(
      page.getByText("Something went wrong loading election data."),
    ).toHaveCount(0);
    expect(await backendCalls(request, CYCLES)).toBe(2);

    await setFaults(request, []);
    await alert.getByRole("button", { name: "Retry" }).click();
    await expectPageIntact(page, 2022);
    await expect(totals(page)).toHaveCount(2);
    await expect(senateBubble(page)).toBeVisible();
    await expect(sectionErrors(page)).toHaveCount(0);
  });

  test("Back and Forward recover after cycle discovery fails during navigation", async ({
    page,
    request,
  }) => {
    await page.goto("/?cycle=2024");
    await expectPageIntact(page, 2024);

    await setFaults(request, [{ match: CYCLES, status: 503 }]);
    await cycleSelect(page).selectOption("2022");
    await expect(page).toHaveURL(/cycle=2022/);
    await expect(sectionErrors(page)).toContainText(
      "Couldn't load election cycles.",
    );
    await expect(
      page.getByRole("heading", { name: "The Civic Lantern", exact: true }),
    ).toBeVisible();
    expect(await backendCalls(request, CYCLES)).toBe(2);

    await page.goBack();
    await expect(page).toHaveURL(/cycle=2024/);
    await expectPageIntact(page, 2024);
    await expect(sectionErrors(page)).toHaveCount(0);
    await page.goForward();
    await expect(page).toHaveURL(/cycle=2022/);
    await expect(sectionErrors(page)).toContainText(
      "Couldn't load election cycles.",
    );
    await expect(
      page.getByRole("heading", { name: "The Civic Lantern", exact: true }),
    ).toBeVisible();

    await setFaults(request, []);
    await sectionErrors(page).getByRole("button", { name: "Retry" }).click();
    await expectPageIntact(page, 2022);
    await expect(totals(page)).toHaveCount(2);
    await expect(sectionErrors(page)).toHaveCount(0);
  });

  test("a one-off failure is retried without the reader noticing", async ({
    page,
    request,
  }) => {
    await setFaults(request, [
      { match: SUMMARY_2022, status: 500, times: 1 },
      { match: SENATE_2022, drop: true, times: 1 },
    ]);
    await page.goto("/?cycle=2022");

    await expectPageIntact(page, 2022);
    await expect(totals(page)).toHaveCount(2);
    await expect(senateBubble(page)).toBeVisible();
    await expect(sectionErrors(page)).toHaveCount(0);
    expect(await backendCalls(request, SUMMARY_2022)).toBe(2);
    expect(await backendCalls(request, SENATE_2022)).toBe(2);
  });

  test("a failing freshness call drops only the source note's date", async ({
    page,
    request,
  }) => {
    await setFaults(request, [{ match: FRESHNESS_2022, status: 500 }]);
    await page.goto("/?cycle=2022");

    await expectPageIntact(page, 2022);
    await expect(totals(page)).toHaveCount(2);
    await expect(senateBubble(page)).toBeVisible();
    await expect(page.getByText(/^Source: Federal Election/)).toHaveText(
      "Source: Federal Election Commission, via OpenFEC. " +
        "Filings can be amended or reported late.",
    );
    await expect(sectionErrors(page)).toHaveCount(0);
    expect(await backendCalls(request, FRESHNESS_2022)).toBe(2);
  });

  test("failing totals show an inline retry and leave the rest of the page", async ({
    page,
    request,
  }) => {
    await setFaults(request, [{ match: SUMMARY_2022, status: 500 }]);
    await page.goto("/?cycle=2022");

    await expectPageIntact(page, 2022);
    await expect(senateBubble(page)).toBeVisible();
    const alerts = sectionErrors(page);
    await expect(alerts).toHaveCount(2);
    await expect(alerts.first()).toContainText("Couldn't load this total.");

    // The backend recovers; one Retry brings back both totals.
    await setFaults(request, []);
    await alerts.first().getByRole("button", { name: "Retry" }).click();
    await expect(totals(page)).toHaveCount(2);
    await expect(sectionErrors(page)).toHaveCount(0);
  });

  test("a failing chart shows a retry panel and leaves the totals", async ({
    page,
    request,
  }) => {
    await setFaults(request, [{ match: SENATE_2022, status: 503 }]);
    await page.goto("/?cycle=2022");

    await expectPageIntact(page, 2022);
    await expect(totals(page)).toHaveCount(2);
    const alert = sectionErrors(page);
    await expect(alert).toContainText("Couldn't load the spending chart.");

    await setFaults(request, []);
    await alert.getByRole("button", { name: "Retry" }).click();
    await expect(senateBubble(page)).toBeVisible();
    await expect(sectionErrors(page)).toHaveCount(0);
  });

  test("a cycle without a summary falls back to the next ready cycle", async ({
    page,
    request,
  }) => {
    await setFaults(request, [{ match: SUMMARY_2022, status: 404 }]);
    await page.goto("/?cycle=2022");

    await expectPageIntact(page, 2024);
    await expect(
      page.getByRole("status").filter({
        hasText: "2022 spending data isn't available yet. Showing 2024.",
      }),
    ).toHaveText("2022 spending data isn't available yet. Showing 2024.");
    await expect(totals(page)).toHaveCount(2);
    await expect(senateBubble(page)).toBeVisible();
  });

  test("Back and Forward recover after a failed cycle switch", async ({
    page,
    request,
  }) => {
    await page.goto("/?cycle=2024");
    await expect(totals(page)).toHaveCount(2);

    await setFaults(request, [{ match: SUMMARY_2022, status: 500 }]);
    await cycleSelect(page).selectOption("2022");
    await expect(page).toHaveURL(/cycle=2022/);
    await expectPageIntact(page, 2022);
    await expect(sectionErrors(page)).toHaveCount(2);

    await page.goBack();
    await expect(page).toHaveURL(/cycle=2024/);
    await expectPageIntact(page, 2024);
    await expect(totals(page)).toHaveCount(2);
    await expect(sectionErrors(page)).toHaveCount(0);

    // Forward returns to 2022's (still failing) content, contained as before.
    await page.goForward();
    await expect(page).toHaveURL(/cycle=2022/);
    await expectPageIntact(page, 2022);
    await expect(sectionErrors(page)).toHaveCount(2);
  });
});
