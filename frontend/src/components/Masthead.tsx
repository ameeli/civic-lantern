import { headers } from "next/headers";
import { connection } from "next/server";
import CycleSelector from "@/components/CycleSelector";
import Gavel from "@/components/Gavel";
import MastheadRule from "@/components/MastheadRule";
import MastheadTitle from "@/components/MastheadTitle";
import { formatMastheadDate } from "@/utils/formatMastheadDate";

export default async function Masthead({
  cycles,
  selectedCycle,
}: {
  cycles?: number[];
  selectedCycle?: number;
}) {
  // Vercel sets this from the reader's IP, so the date is theirs, not the server's UTC.
  const timeZone = (await headers()).get("x-vercel-ip-timezone");
  // Today's date is per request, never prerendered (headers() alone still
  // resolves during a runtime prerender).
  await connection();
  const dateLine = formatMastheadDate(new Date(), timeZone);
  return (
    <div className="col-span-12 flex flex-col items-center lg:mt-0">
      <div className="@container relative w-full flex justify-center mb-6">
        <div className="hidden lg:flex absolute left-0 bottom-0 flex-col text-md font-medium leading-tight">
          <span>{dateLine}</span>
        </div>
        <MastheadTitle />
        {cycles && selectedCycle !== undefined && (
          <div className="hidden lg:flex absolute right-0 bottom-0">
            <CycleSelector cycles={cycles} selectedCycle={selectedCycle} />
          </div>
        )}
      </div>
      <div className="flex lg:hidden flex-col items-center text-md font-medium leading-tight">
        <span className="text-center text-balance">{dateLine}</span>
        {cycles && selectedCycle !== undefined && (
          <CycleSelector cycles={cycles} selectedCycle={selectedCycle} />
        )}
      </div>
      <MastheadRule>
        <Gavel width={40} height={40} />
      </MastheadRule>
    </div>
  );
}
