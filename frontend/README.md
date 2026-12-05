# The Civic Lantern — Frontend

## Overview

The frontend is a Next.js dashboard that visualizes campaign finance data
served by the [backend API](../backend/README.md). For a given election
cycle it shows the split between campaign spending and independent
("outside") expenditures, and lets you drill into per-candidate spending
with a zoomable D3 pack chart. Inside an office, a range slider scopes the
chart to candidates whose total spending falls within a chosen dollar range.

The dashboard headline fills the available width, scaling continuously with
its container: one line on wide layouts, two on medium layouts, and three
individually sized phrases on small layouts.

## Tech Stack

- **Framework:** Next.js 16 (App Router), React 19, TypeScript 5
- **Styling:** Tailwind CSS 4
- **Charting:** D3 7 (zoomable circle-pack chart)
- **Testing:** Vitest + React Testing Library (jsdom environment); Playwright for end-to-end tests
- **Package manager:** npm

## Project Structure

```
src/
├── app/
│   ├── layout.tsx   # Root layout: fonts, metadata, page frame, and the <Suspense> whose fallback is PageLoading
│   ├── page.tsx     # Home page — composes the dashboard sections
│   └── api/revalidate/route.ts  # POST: marks cached backend data stale (called by ingestion)
├── api/
│   ├── client.ts    # apiFetch()/apiFetchOrNull() — cached, authenticated GET against API_URL (server-only)
│   ├── cacheTags.ts # FEC_DATA_TAG, shared by apiFetch and the revalidate route
│   └── spending.ts  # Typed calls to /election-spending and /candidate-spending
├── components/
│   ├── ElectionSpendingSection.tsx   # Inside vs. outside totals for a cycle (RSC + Suspense)
│   ├── SectionErrorBoundary.tsx      # Keeps a failed fetch inside its section, with an inline retry
│   ├── SpendingPackChartSection.tsx  # Fetches per-candidate spending, renders the pack chart
│   ├── SpendingPackChart.tsx         # Client component: D3 zoomable circle pack
│   ├── SpendingPackChart.utils.ts    # Pure D3 class/label/text-wrap helpers for the pack chart
│   ├── SpendingPackChart.types.ts    # Pack chart node/datum types
│   ├── StackedSlot.tsx               # Overlapping layers reserve space for the tallest chart context
│   ├── SpendingKey.tsx               # Candidate spending definitions with chart-matched swatches
│   ├── CandidateRangeSlider.tsx      # Dual-handle dollar-range slider for the zoomed-in office
│   ├── CandidateRangeSlider.utils.ts # Pure range clamping and candidate-count binary search
│   ├── ChartBreadcrumb.tsx           # Breadcrumb nav for the pack chart drill-down
│   ├── Masthead.tsx                  # Newspaper-style page header with the reader's current date and a cycle selector slot
│   ├── MastheadCycleSelector.tsx     # The masthead's CycleSelector for the resolved dashboard cycle; nothing if discovery failed
│   ├── MastheadTitle.tsx             # "The Civic Lantern" title, shared by Masthead and PageLoading
│   ├── CycleSelector.tsx             # Election-cycle select; switches cycle in a transition, the current page stays up meanwhile
│   ├── CycleLoadingBar.tsx           # Covers the cycle select with the chosen year and an InkLoadingBar while it loads
│   ├── InkLoadingBar.tsx             # Ink-themed indeterminate loading bar (reduced-motion aware)
│   ├── PageLoading.tsx               # Static page loading state: masthead + InkLoadingBar, never a blank page
│   ├── Gavel.tsx, MastheadRule.tsx, PaperBorder.tsx  # Decorative/layout components
├── hooks/
│   └── useChartDimensions.ts  # ResizeObserver-based container sizing for the chart
├── utils/
│   ├── formatDollars.ts         # Dollar formatting/parsing for chart labels, totals, and slider inputs
│   ├── formatMastheadDate.ts    # Masthead date in the reader's time zone (Vercel's x-vercel-ip-timezone; America/New_York fallback)
│   ├── resolveCycle.ts          # ?cycle= -> a ready cycle (newest by default)
│   ├── resolveShownCycle.ts     # Falls back to the next ready cycle when a cycle's summary is missing (404)
│   ├── resolveDashboardCycle.ts # ?cycle= -> ready cycles + shown cycle, shared by the masthead selector and the page body
│   └── transformToHierarchy.ts  # Per-office candidate lists + active range -> office/candidate/spending-type hierarchy for d3.pack
└── types/
    └── spending.ts  # TypeScript types mirroring the backend's Pydantic response schemas
e2e/
├── candidate-range-slider.spec.ts  # Playwright spec for the range slider (needs the backend running)
├── chart-context-slot.spec.ts      # Context swaps without changing slot position, height, or page height across screen widths
├── cycle-switch-loading.spec.ts    # Cycle switch never blanks: loading bar over the select, masthead + loader on a full-page fallback
├── chart-cycle-switch.spec.ts      # Range resets across cycles and empty-range recovery (needs the backend running)
├── headline-fit.spec.ts            # Dashboard headline fills each line across phone, tablet, and desktop widths
├── masthead-date.spec.ts           # Masthead shows the reader's date for their x-vercel-ip-timezone
├── masthead-cycle-selector.spec.ts # Cycle selector stays inside the masthead across screen sizes
├── masthead-title.spec.ts          # Playwright spec: masthead title stays on one line above the date at phone widths
├── section-errors.spec.ts          # Injected backend failures stay inside their section, retry, and recover
└── support/fault-proxy.mjs         # Fault-injecting proxy between the e2e app server and the backend
```

## Local Setup

1. **Install dependencies**

   ```bash
   cd frontend
   npm install
   ```

2. **Configure the backend URL and key**

   `src/api/client.ts` prefixes every request with `API_URL` and sends
   `BACKEND_API_KEY` as `Authorization: Bearer <key>`. Neither has a default,
   and both are server-only (no `NEXT_PUBLIC_` prefix), so they never reach
   the browser. Create `frontend/.env.local`:

   ```bash
   API_URL=http://localhost:8000/api/v1
   BACKEND_API_KEY=local-dev-key   # must be one of the backend's API_KEYS
   ```

3. **Start the backend** (see [`../backend/README.md`](../backend/README.md)) so the API is reachable at the URL above.

4. **Start the dev server**

   ```bash
   npm run dev
   ```

   The app runs at `http://localhost:3000`.

5. **(Optional) Revalidation secret**

   `POST /api/revalidate` needs `REVALIDATE_SECRET` set (500 without it).
   Add it to `.env.local` only to exercise the route locally.

## How data flows in

Every backend call goes through `apiFetch` or `apiFetchOrNull` in
`src/api/client.ts`, both `"use cache: remote"` functions. Successful results
are cached in the shared remote cache (Vercel Runtime Cache in
production; plain `"use cache"` would be per-instance memory), keyed by the
call arguments and tagged `FEC_DATA_TAG`. The backend database is only queried
when an entry is missing or stale:

- After each nightly or manual ingestion, the shared
  `.github/workflows/revalidate-frontend.yml` job POSTs to `/api/revalidate`
  with `Authorization: Bearer $REVALIDATE_SECRET`, which calls
  `revalidateTag(FEC_DATA_TAG, "max")`. The next visit is served the
  stale copy while the entries it uses refresh in the background.
- `cacheLife("days")` is the fallback if that call never arrives.
- Thrown errors are never cached. Every call is an idempotent GET, so a 5xx or
  network error can be retried once within the request's deadline, when set.
- Production setup: `REVALIDATE_SECRET` in Vercel's environment variables;
  `REVALIDATE_SECRET` and `FRONTEND_URL` (the production site's origin) as
  GitHub repository secrets.

- `getElectionSpendingByCycle(cycle)` / `listCandidatesSpending(params)`
  (`src/api/spending.ts`) call the backend's `/election-spending/{cycle}` and
  `/candidate-spending` endpoints.
- `ElectionSpendingSection` keeps `FecSourceNote` level with the chart's bottom
  on large screens. During a cache fill, `getElectionSpendingFreshness(cycle)`
  gives the upstream request, body read, and any retry a shared two-second
  deadline. The note formats usable dates in `America/New_York` and renders
  undated if the lookup fails or the date is missing or invalid. See the
  [backend API contract](../backend/README.md#api).
- `ElectionSpendingSection` and `SpendingPackChartSection` wrap async Server
  Components in `<Suspense>` boundaries for each total and the chart. The
  page first checks the summary to choose the displayed cycle; after that,
  the totals and chart can stream independently.
- Each total and the chart sit in a `SectionErrorBoundary`, so a call that
  still fails shows "Couldn't load … Retry" in that spot while the masthead,
  cycle switcher and other sections render. The masthead's cycle selector
  shares the title's row on large screens and sits under the date on smaller
  screens, above the masthead rule. It shares the page's cycle resolution,
  so it selects the cycle actually displayed after any fallback. If cycle
  discovery fails, the selector is hidden and a section boundary beneath
  the masthead offers an inline retry; it is also hidden when no cycle is ready.
  The boundaries clear when new server content arrives (a cycle switch,
  Back/Forward, or another section's retry).
- A cycle can be listed as ready before its summary exists. When
  `/election-spending/{cycle}` returns 404, the page shows the next ready
  cycle that has one, newest first, with a short notice (`resolveShownCycle`).
  If none has a summary, the requested cycle stays selected: its totals show
  inline retries and its candidate chart can still load. The 404 is cached
  for minutes, not days.
- `SpendingPackChartSection` uses `fetchAllCandidatesForOffice` to page
  through every positive-spending candidate for the cycle, once per office
  (President/Senate/House), and passes them to `SpendingPackChart`, a client
  component. Each office bubble is sized by its true total across all
  candidates. `transformToHierarchy` shows only the candidates whose total
  spending falls inside each office's range (by default, the top 30
  spenders), and splits each candidate's spending into `Inside` /
  `Outside Support` / `Outside Oppose` leaves for the D3 pack layout.
- The chart reserves one slot below its circles for context. At All Races,
  it says "Tap or click a circle to explore"; inside an office it shows the
  range slider; inside a candidate it shows a color key for Campaign
  Spending, Independent Support, and Independent Opposition. The key's
  swatches match the spending circles' colors and opacity. The expenditure
  type explanations appear here instead of in the Election Spending section.
  The slot sizes to its tallest layer at the current width, with an invisible
  slider stand-in reserving space even before the first office click.
  Inactive layers are hidden and inert, and a polite live region announces
  content changes. Breadcrumb navigation restores the context for the selected
  level.
- When zoomed into an office, `CandidateRangeSlider` lets you adjust that
  range by dragging or by typing min/max amounts. The range is capped at 200
  candidates: widening one handle past the cap pulls the other handle in.
  Zooming out of the office, changing the election cycle, or receiving
  refreshed chart data resets the range to the default top 30. Cycle and
  data changes preserve the drill path as far as it still exists in the
  new data. A range with no candidates shows its dollar bounds and a
  **Reset range** button that restores the default range and count.
  Pages are cached separately, so `fetchAllCandidatesForOffice` drops a
  candidate repeated across them.

## Testing

```bash
npm run test
```

Vitest with a jsdom environment and React Testing Library; see
`src/utils/__tests__/transformToHierarchy.test.ts` for an example.

End-to-end tests live in `e2e/` and run with Playwright:

```bash
npx playwright install chromium   # first run only
npm run test:e2e
```

Playwright starts two servers itself: `e2e/support/fault-proxy.mjs` on port
8099, and a production build of the app on port 3000 (`E2E_FAULT_PROXY_PORT`
and `E2E_PORT` override them) that reaches the backend through that proxy.
`section-errors.spec.ts` makes individual backend calls fail through it. Its
Playwright project runs after the other specs finish, isolating proxy faults
and request counts from their traffic. The
app runs with `E2E_UNCACHED_DATA=1`, which turns off the `"use cache"` store
(`cacheMaxMemorySize: 0`), so every page load reaches the proxy. A dev server
always caches in memory, which is why the suite uses a production build. If a
server is already on the e2e port, Playwright reuses it and the fault spec
skips itself unless that server is routed through the proxy. The backend must be reachable at `API_URL`
(default `http://127.0.0.1:8000/api/v1`) with 2024 data and at least one other
ready cycle loaded. The two newest ready cycles must have different default
House ranges or counts to expose stale slider state in the chart-cycle-switch spec.
The range-slider and chart-cycle-switch specs read expected values from the live
API, authenticating with `BACKEND_API_KEY`; `playwright.config.ts` loads both
from `.env.local`. CI loads synthetic 2026 and 2024 data with
`backend/scripts/seed_e2e_data.py` (disposable databases only; see its docstring).
The cycle-switch-loading spec uses `@next/playwright`'s `instant()`, which needs
the testing API enabled only in the e2e production build.

## Linting

```bash
npm run lint              # ESLint
npx prettier --check .    # Formatting (see .prettierignore for exclusions)
npx next typegen          # Generate route types (PageProps etc.) for tsc
npx tsc --noEmit          # Type check
```

## Notes

- `next.config.ts` enables the React Compiler (`reactCompiler: true`) and
  Cache Components (`cacheComponents: true`), so request-time work (reading
  `searchParams`, `new Date()`) sits inside `<Suspense>` or after a
  request-time API such as `headers()` or `connection()`.
  `partialPrefetching` is off: with it on, warm-cache pages embedded a second
  ~1.5 MB copy of the chart's RSC payload.
- `AGENTS.md`/`CLAUDE.md` flag that this project pins a Next.js version with
  breaking API/convention changes from what most training data assumes —
  check `node_modules/next/dist/docs/` before relying on prior Next.js
  knowledge when working in this codebase.
