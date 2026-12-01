import Gavel from "@/components/Gavel";
import InkLoadingBar from "@/components/InkLoadingBar";
import MastheadRule from "@/components/MastheadRule";
import MastheadTitle from "@/components/MastheadTitle";

/*
The page's loading state on any document load (first visit, or a cycle switch
that fell back to a full page load): the masthead with the ink loading bar under
it, never a bare background. Static, so it ships in the prerendered shell.
 */
export default function PageLoading() {
  return (
    <main
      aria-busy="true"
      className="grid grid-cols-12 content-start gap-x-4 gap-y-1 w-full max-w-6xl px-12 py-7 lg:px-15 lg:py-9"
    >
      <div className="col-span-12 flex flex-col items-center">
        <div className="@container w-full flex justify-center mb-6">
          <MastheadTitle />
        </div>
        <MastheadRule>
          <Gavel width={40} height={40} />
        </MastheadRule>
      </div>
      <div
        role="status"
        className="col-span-12 mt-10 flex flex-col items-center gap-3"
      >
        <InkLoadingBar className="h-0.75 w-48 max-w-full" />
        <p className="font-headline italic text-sm">Loading election data…</p>
      </div>
    </main>
  );
}
