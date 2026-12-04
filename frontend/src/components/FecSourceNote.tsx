import { formatDataAsOf } from "@/utils/formatDataAsOf";

const linkClass = "underline underline-offset-2 hover:text-ink";

/*
Credits the FEC as the data source. `dataAsOf` is the backend's last refresh
(ISO datetime); without a usable one the date clause is left out.
 */
export default function FecSourceNote({
  dataAsOf,
}: {
  dataAsOf: string | null;
}) {
  const date = dataAsOf === null ? null : formatDataAsOf(dataAsOf);
  return (
    <p className="text-xs leading-snug text-ink/75">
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
  );
}
