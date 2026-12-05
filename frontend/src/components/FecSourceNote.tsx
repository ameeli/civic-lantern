import { SITE_NAME } from "@/app/siteName";
import { formatDataAsOf } from "@/utils/formatDataAsOf";

const linkClass = "underline underline-offset-2 hover:text-ink";

/*
Match the spending key's definition line height. The paragraph gap adds back
the 0.28125rem (4.5px) of leading removed by switching to leading-none, keeping
the visible spacing from leading-snug and space-y-1.
 */
export default function FecSourceNote({
  dataAsOf,
}: {
  dataAsOf: string | null;
}) {
  const date = dataAsOf === null ? null : formatDataAsOf(dataAsOf);
  return (
    <div className="space-y-[0.53125rem] text-xs leading-none text-ink/75">
      <p>
        Source:{" "}
        <a className={linkClass} href="https://www.fec.gov/data/">
          Federal Election Commission
        </a>
        , via{" "}
        <a className={linkClass} href="https://api.open.fec.gov/developers/">
          OpenFEC
        </a>
        .{date !== null && <> Data as of {date}.</>} Filings can be amended or
        reported late.
      </p>
      <p>
        For informational purposes only; not legal, financial or voting advice.{" "}
        {SITE_NAME} does not support or oppose any candidate.
      </p>
    </div>
  );
}
