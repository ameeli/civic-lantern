import ElectionSpendingSection from "@/components/ElectionSpendingSection";
import SpendingPackChartSection from "@/components/SpendingPackChartSection";
import Masthead from "@/components/Masthead";
import { getElectionSpendingByCycle, listReadyCycles } from "@/api/spending";
import { resolveCycle } from "@/utils/resolveCycle";
import { resolveShownCycle } from "@/utils/resolveShownCycle";

// A cycle switch is meant to block: the current page stays up (with a loading
// bar on the cycle select) until the next cycle's page is ready.
export const instant = false;

// Suspends on ?cycle= and its data; the root layout's <Suspense> catches it.
// Don't wrap the page body in a <Suspense>: the page remounts on every cycle
// switch, so a boundary here would replace the whole page with its fallback
// while the next cycle loads.
export default async function Home({ searchParams }: PageProps<"/">) {
  const params = await searchParams;
  const readyCycles = await listReadyCycles();
  const requestedCycle = resolveCycle(params.cycle, readyCycles);

  if (requestedCycle === undefined) {
    return (
      <main className="grid grid-cols-12 content-start gap-x-4 gap-y-1 w-full max-w-6xl my-2 p-12 lg:p-15">
        <Masthead />
        <div className="col-span-12 text-center text-body-justify">
          No election cycle data available yet.
        </div>
      </main>
    );
  }

  // Everything below the masthead is wrapped in its own error boundary, so only
  // a failed /cycles call (after apiFetch's retry) reaches app/error.tsx.
  const { cycle, unavailableCycle } = await resolveShownCycle(
    requestedCycle,
    readyCycles,
    getElectionSpendingByCycle,
  );

  return (
    <main className="grid grid-cols-12 content-start gap-x-4 gap-y-1 w-full max-w-6xl px-12 py-7 lg:px-15 lg:py-9">
      <Masthead cycles={readyCycles} selectedCycle={cycle} />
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
    </main>
  );
}
