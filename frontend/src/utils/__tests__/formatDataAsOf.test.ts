import { describe, expect, it } from "vitest";
import { formatDataAsOf } from "@/utils/formatDataAsOf";

describe("formatDataAsOf", () => {
  it("formats an ISO datetime as a readable date", () => {
    expect(formatDataAsOf("2026-12-01T11:00:00+00:00")).toBe(
      "December 1, 2026",
    );
  });

  it("uses the FEC's Eastern calendar, not UTC", () => {
    // 03:00 UTC on Dec 2 is still Dec 1 in Washington.
    expect(formatDataAsOf("2026-12-02T03:00:00Z")).toBe("December 1, 2026");
  });

  it("returns null for an unparseable value", () => {
    expect(formatDataAsOf("not a date")).toBeNull();
  });
});
