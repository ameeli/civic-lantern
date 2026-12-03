import { Suspense } from "react";
import ElectionSpendingSection from "@/components/ElectionSpendingSection";
import SpendingPackChartSection from "@/components/SpendingPackChartSection";
import Masthead from "@/components/Masthead";
import CycleSelector from "@/components/CycleSelector";
import SectionErrorBoundary from "@/components/SectionErrorBoundary";
import { getElectionSpendingByCycle, listReadyCycles } from "@/api/spending";
import { resolveCycle } from "@/utils/resolveCycle";
import { resolveShownCycle, type ShownCycle } from "@/utils/resolveShownCycle";

export const instant = false;

export default async function Home({ searchParams }: PageProps<"/">) {
  const dashboard = resolveDashboardCycle(searchParams);
  const content = HomeContent({ dashboard });
  // Keep the current dashboard during cycle navigation. Settle before returning
  // the page, but leave a rejection on the original promise for the local boundary.
  await Promise.allSettled([content]);

  return (
    <main className="grid grid-cols-12 content-start gap-x-4 gap-y-1 w-full max-w-6xl px-12 py-7 lg:px-15 lg:py-9">
      <Suspense>
        <Masthead
          cycleSelector={<MastheadCycleSelector dashboard={dashboard} />}
        />
      </Suspense>
      <div className="col-span-12">
        <SectionErrorBoundary what="election cycles" variant="inline">
          <Suspense>{content}</Suspense>
        </SectionErrorBoundary>
      </div>
    </main>
  );
}

interface DashboardCycle {
  readyCycles: number[];
  /** The cycle the page shows; undefined when no cycle is ready yet. */
  shown?: ShownCycle;
}

async function resolveDashboardCycle(
  searchParams: PageProps<"/">["searchParams"],
): Promise<DashboardCycle> {
  const params = await searchParams;
  const readyCycles = await listReadyCycles();
  const requestedCycle = resolveCycle(params.cycle, readyCycles);
  if (requestedCycle === undefined) return { readyCycles };
  const shown = await resolveShownCycle(
    requestedCycle,
    readyCycles,
    getElectionSpendingByCycle,
  );
  return { readyCycles, shown };
}

// The masthead's selector. When cycle discovery fails there is nothing to
// select: the body's boundary reports the failure and offers the retry.
async function MastheadCycleSelector({
  dashboard,
}: {
  dashboard: Promise<DashboardCycle>;
}) {
  const { readyCycles, shown } = await dashboard.catch(() => ({
    readyCycles: [],
    shown: undefined,
  }));
  if (shown === undefined) return null;
  return <CycleSelector cycles={readyCycles} selectedCycle={shown.cycle} />;
}

async function HomeContent({
  dashboard,
}: {
  dashboard: Promise<DashboardCycle>;
}) {
  const { shown } = await dashboard;

  if (shown === undefined) {
    return (
      <div className="col-span-12 text-center text-body-justify">
        No election cycle data available yet.
      </div>
    );
  }

  const { cycle, unavailableCycle } = shown;

  return (
    <div className="grid grid-cols-12 gap-x-4 gap-y-1">
      <div className="col-span-12 mb-3 flex flex-col items-center gap-2">
        <h1 className="font-headline font-semibold text-3xl text-center">
          Candidate vs. Super PAC Cash: Who Controls the Election Narrative?
        </h1>
        {unavailableCycle !== undefined && (
          <p role="status" className="text-md italic text-center text-balance">
            {unavailableCycle} spending data isn&apos;t available yet. Showing{" "}
            {cycle}.
          </p>
        )}
      </div>
      <ElectionSpendingSection cycle={cycle} />
      <SpendingPackChartSection cycle={cycle} />
    </div>
  );
}
