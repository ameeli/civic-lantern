import { test, expect } from "@playwright/test";

// The headline's lines each span the content width, like a magazine cover: one
// line on wide screens, two at tablet widths, one phrase per line on phones.
// Their sizes are tuned to the wording, so this catches a reword or font change
// that leaves a line short, clipped or overflowing.
const cases = [
  { width: 320, lines: 3 },
  { width: 375, lines: 3 },
  { width: 414, lines: 3 },
  { width: 768, lines: 2 },
  { width: 1024, lines: 1 },
  { width: 1280, lines: 1 },
  { width: 1440, lines: 1 },
  { width: 1920, lines: 1 },
];

for (const { width, lines } of cases) {
  test(`headline fills ${lines} line(s) edge to edge at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const headline = page.getByRole("heading", {
      name: "Grassroots Fundraising vs. Megadonor Spending: Which One Funds Your Candidate?",
      exact: true,
    });
    await expect(headline).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    const layout = await headline.evaluate((h1) => {
      const box = h1.parentElement!.getBoundingClientRect();
      // Text boxes only: a range over the element also returns its spans' boxes.
      const rects: DOMRect[] = [];
      const walker = document.createTreeWalker(h1, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(walker.currentNode);
        rects.push(...range.getClientRects());
      }
      // Group the text's boxes into visual lines by their vertical center.
      const rows = new Map<number, { left: number; right: number }>();
      for (const r of rects) {
        if (r.width === 0) continue;
        const key = Math.round((r.top + r.bottom) / 20);
        const row = rows.get(key);
        rows.set(key, {
          left: Math.min(row?.left ?? r.left, r.left),
          right: Math.max(row?.right ?? r.right, r.right),
        });
      }
      return {
        container: { left: box.left, right: box.right, width: box.width },
        rows: [...rows.values()],
        scrollWidth: document.documentElement.scrollWidth,
      };
    });

    expect(layout.rows).toHaveLength(lines);
    for (const row of layout.rows) {
      expect(row.left).toBeGreaterThanOrEqual(layout.container.left);
      expect(row.right).toBeLessThanOrEqual(layout.container.right);
      expect(row.right - row.left).toBeGreaterThanOrEqual(
        layout.container.width * 0.97,
      );
    }
    expect(layout.scrollWidth).toBeLessThanOrEqual(width);
  });
}
