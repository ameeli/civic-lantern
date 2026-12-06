import { FALLBACK_TIME_ZONE } from "./formatMastheadDate";

// "December 1, 2026": the refresh's calendar date on the FEC's own (Eastern)
// calendar, so it doesn't shift with the server's or reader's time zone.
export function formatDataAsOf(isoDateTime: string): string | null {
  const instant = new Date(isoDateTime);
  if (Number.isNaN(instant.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: FALLBACK_TIME_ZONE,
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(instant);
}
