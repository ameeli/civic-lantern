import { describe, it, expect, vi } from "vitest";
import { resolveShownCycle } from "@/utils/resolveShownCycle";

const summary = { cycle: 0 };

describe("resolveShownCycle", () => {
  it("keeps the requested cycle when its summary exists", async () => {
    const getSummary = vi.fn(async () => summary);
    expect(await resolveShownCycle(2026, [2026, 2024], getSummary)).toEqual({
      cycle: 2026,
    });
    expect(getSummary).toHaveBeenCalledTimes(1);
  });

  it("falls back to the next ready cycle when the requested summary is missing", async () => {
    const getSummary = async (cycle: number) =>
      cycle === 2026 ? null : summary;
    expect(
      await resolveShownCycle(2026, [2026, 2024, 2022], getSummary),
    ).toEqual({ cycle: 2024, unavailableCycle: 2026 });
  });

  it("falls back to a newer cycle when an older requested one is missing", async () => {
    const getSummary = async (cycle: number) =>
      cycle === 2022 ? null : summary;
    expect(
      await resolveShownCycle(2022, [2026, 2024, 2022], getSummary),
    ).toEqual({ cycle: 2026, unavailableCycle: 2022 });
  });

  it("skips every cycle whose summary is missing", async () => {
    const getSummary = async (cycle: number) =>
      cycle === 2022 ? summary : null;
    expect(
      await resolveShownCycle(2026, [2026, 2024, 2022], getSummary),
    ).toEqual({ cycle: 2022, unavailableCycle: 2026 });
  });

  it("keeps the requested cycle when no ready cycle has a summary", async () => {
    expect(
      await resolveShownCycle(2026, [2026, 2024], async () => null),
    ).toEqual({ cycle: 2026 });
  });

  it("keeps the requested cycle when its lookup fails, leaving the error to its section", async () => {
    const getSummary = vi.fn(async () => {
      throw new Error("HTTP 500");
    });
    expect(await resolveShownCycle(2026, [2026, 2024], getSummary)).toEqual({
      cycle: 2026,
    });
    expect(getSummary).toHaveBeenCalledTimes(1);
  });
});
