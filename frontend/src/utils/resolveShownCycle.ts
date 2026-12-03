import { unstable_rethrow } from "next/navigation";

export interface ShownCycle {
  /** The cycle the page renders. */
  cycle: number;
  /** Set when `cycle` replaced a requested cycle whose summary is missing. */
  unavailableCycle?: number;
}

/**
 * Picks the cycle to show once resolveCycle has chosen one: that cycle, unless
 * the backend has no summary for it (getSummary resolves null, from a 404). Then
 * it is the first other ready cycle, newest first, that has one. This keeps a
 * cycle listed as ready before its summary exists from failing every page load.
 *
 * A lookup that throws is a failure, not a missing summary: the cycle is kept
 * and the error is left to the section that renders the summary.
 */
export async function resolveShownCycle(
  requestedCycle: number,
  readyCycles: number[],
  getSummary: (cycle: number) => Promise<unknown>,
): Promise<ShownCycle> {
  const candidates = [
    requestedCycle,
    ...readyCycles.filter((c) => c !== requestedCycle),
  ];
  for (const cycle of candidates) {
    let summary: unknown;
    try {
      summary = await getSummary(cycle);
    } catch (error) {
      unstable_rethrow(error);
      summary = undefined;
    }
    if (summary !== null) {
      return cycle === requestedCycle
        ? { cycle }
        : { cycle, unavailableCycle: requestedCycle };
    }
  }
  return { cycle: requestedCycle };
}
