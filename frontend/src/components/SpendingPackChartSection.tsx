import { Suspense } from "react";
import { fetchAllCandidatesForOffice } from "@/api/spending";
import SectionErrorBoundary from "./SectionErrorBoundary";
import SpendingPackChart from "./SpendingPackChart";

async function SpendingPackChartData({ cycle }: { cycle: number }) {
  const [P, S, H] = await Promise.all([
    fetchAllCandidatesForOffice(cycle, "P"),
    fetchAllCandidatesForOffice(cycle, "S"),
    fetchAllCandidatesForOffice(cycle, "H"),
  ]);
  return (
    <div className="border-ink-thin lg:flex-1">
      <SpendingPackChart cycle={cycle} data={{ P, S, H }} />
    </div>
  );
}

/*
The Suspense keeps a failed fetch inside this section during server rendering too.
Side by side, the chart's box grows to the row's height, so it ends level with
the spending column's pinned source note even when that column is the taller.
 */
export default function SpendingPackChartSection({ cycle }: { cycle: number }) {
  return (
    <div className="col-span-12 sm:col-span-12 lg:col-span-8 mt-8 lg:mt-0 lg:flex lg:flex-col">
      <SectionErrorBoundary what="the spending chart" variant="panel">
        <Suspense>
          <SpendingPackChartData cycle={cycle} />
        </Suspense>
      </SectionErrorBoundary>
    </div>
  );
}
