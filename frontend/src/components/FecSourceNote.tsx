import { SITE_NAME } from "@/app/siteName";
import { formatDataAsOf } from "@/utils/formatDataAsOf";

const linkClass = "underline underline-offset-2 hover:text-ink";

/*
Credits the FEC as the data source, then disclaims advice and endorsement.
`dataAsOf` is the backend's last refresh (ISO datetime); without a usable one
the date clause is left out.
 */
export default function FecSourceNote({
  dataAsOf,
}: {
  dataAsOf: string | null;
}) {
  const date = dataAsOf === null ? null : formatDataAsOf(dataAsOf);
  return (
    <div className="space-y-1 text-xs leading-snug text-ink/75">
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
