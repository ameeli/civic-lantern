import { getElectionSpendingByCycle, listReadyCycles } from "@/api/spending";
import { resolveCycle } from "@/utils/resolveCycle";
import { resolveShownCycle, type ShownCycle } from "@/utils/resolveShownCycle";

export interface DashboardCycle {
  readyCycles: number[];
  /** The cycle the dashboard shows; undefined when no cycle is ready yet. */
  shown?: ShownCycle;
}

/**
 * The cycles the dashboard offers and the one it shows for a `?cycle=` param.
 * Resolved once per request and shared by the masthead's cycle selector and
 * the page body. Rejects when cycle discovery fails.
 */
export async function resolveDashboardCycle(
  requestedCycle: string | string[] | undefined,
): Promise<DashboardCycle> {
  const readyCycles = await listReadyCycles();
  const requested = resolveCycle(requestedCycle, readyCycles);
  if (requested === undefined) return { readyCycles };
  const shown = await resolveShownCycle(
    requested,
    readyCycles,
    getElectionSpendingByCycle,
  );
  return { readyCycles, shown };
}
