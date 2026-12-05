import type { Page } from "@playwright/test";

/** The spending pack chart's SVG, so circle queries skip the key's swatches. */
export const chart = (page: Page) => page.getByTestId("spending-pack-chart");
