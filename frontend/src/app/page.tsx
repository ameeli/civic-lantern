import { Suspense } from "react";
import ElectionSpendingSection from "@/components/ElectionSpendingSection";
import SpendingPackChartSection from "@/components/SpendingPackChartSection";
import Masthead from "@/components/Masthead";
import MastheadCycleSelector from "@/components/MastheadCycleSelector";
import SectionErrorBoundary from "@/components/SectionErrorBoundary";
import {
  resolveDashboardCycle,
  type DashboardCycle,
} from "@/utils/resolveDashboardCycle";
import { HEADLINE_PHRASES } from "@/app/headline";

const [fundraising, spending, question] = HEADLINE_PHRASES;

export const instant = false;

export default async function Home({ searchParams }: PageProps<"/">) {
  const dashboard = searchParams.then(({ cycle }) =>
    resolveDashboardCycle(cycle),
  );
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
      <div className="@container col-span-12 mb-3 flex flex-col items-center gap-2">
        {/*
          Every line spans the container, like a magazine cover: one line on
          wide containers, two below 50rem, and one phrase per line below 30rem.
          Each line's cqi size is tuned to the wording in headline.ts, in
          font-headline, so rewording means re-measuring them. Geometric
          precision keeps Linux font hinting from rounding glyph widths beyond
          the container.
        */}
        <h1 className="font-headline font-semibold text-center leading-tight whitespace-nowrap [text-rendering:geometricPrecision] @min-[50rem]:text-[2.58cqi]">
          <span className="@max-[50rem]:block @min-[30rem]:@max-[50rem]:text-[4.42cqi]">
            <span className="@max-[30rem]:block @max-[30rem]:text-[9.22cqi]">
              {fundraising}
            </span>{" "}
            <span className="@max-[30rem]:block @max-[30rem]:text-[8.66cqi]">
              {spending}
            </span>
          </span>{" "}
          <span className="@max-[50rem]:block @max-[50rem]:text-[6.27cqi]">
            {question}
          </span>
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
