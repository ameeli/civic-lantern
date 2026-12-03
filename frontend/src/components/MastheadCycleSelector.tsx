import CycleSelector from "@/components/CycleSelector";
import type { DashboardCycle } from "@/utils/resolveDashboardCycle";

/**
 * The masthead's election cycle selector. When cycle discovery fails there is
 * nothing to select, so it renders nothing: the page body's boundary reports
 * the failure and offers the retry.
 */
export default async function MastheadCycleSelector({
  dashboard,
}: {
  dashboard: Promise<DashboardCycle>;
}) {
  const { readyCycles = [], shown } =
    (await dashboard.catch(() => undefined)) ?? {};
  if (shown === undefined) return null;
  return <CycleSelector cycles={readyCycles} selectedCycle={shown.cycle} />;
}
