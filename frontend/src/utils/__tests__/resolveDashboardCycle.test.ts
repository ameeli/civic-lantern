import { beforeEach, describe, expect, it, vi } from "vitest";
import { getElectionSpendingByCycle, listReadyCycles } from "@/api/spending";
import { resolveDashboardCycle } from "@/utils/resolveDashboardCycle";

vi.mock("@/api/spending", () => ({
  listReadyCycles: vi.fn(),
  getElectionSpendingByCycle: vi.fn(),
}));

const readyCycles = vi.mocked(listReadyCycles);
const getSummary = vi.mocked(getElectionSpendingByCycle);

describe("resolveDashboardCycle", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getSummary.mockResolvedValue({} as never);
  });

  it("shows the requested ready cycle", async () => {
    readyCycles.mockResolvedValue([2026, 2024]);
    expect(await resolveDashboardCycle("2024")).toEqual({
      readyCycles: [2026, 2024],
      shown: { cycle: 2024 },
    });
  });

  it("falls back past a requested cycle without a summary", async () => {
    readyCycles.mockResolvedValue([2026, 2024]);
    getSummary.mockImplementation(async (cycle) =>
      cycle === 2026 ? null : ({} as never),
    );
    expect(await resolveDashboardCycle("2026")).toEqual({
      readyCycles: [2026, 2024],
      shown: { cycle: 2024, unavailableCycle: 2026 },
    });
  });

  it("shows no cycle when none is ready", async () => {
    readyCycles.mockResolvedValue([]);
    expect(await resolveDashboardCycle(undefined)).toEqual({ readyCycles: [] });
    expect(getSummary).not.toHaveBeenCalled();
  });

  it("rejects when cycle discovery fails", async () => {
    readyCycles.mockRejectedValue(new Error("503"));
    await expect(resolveDashboardCycle("2024")).rejects.toThrow("503");
  });
});
