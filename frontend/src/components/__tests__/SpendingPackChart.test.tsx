import { describe, it, expect, afterEach, beforeAll, vi } from "vitest";
import {
  render,
  fireEvent,
  cleanup,
  screen,
  waitFor,
} from "@testing-library/react";
import SpendingPackChart from "@/components/SpendingPackChart";
import type { CandidatesByOffice } from "@/utils/transformToHierarchy";
import type { CandidateSpending, OfficeCode } from "@/types/spending";

// jsdom has no layout, so report a fixed chart size to useChartDimensions and
// a rough text width to the label wrapper.
beforeAll(() => {
  (
    SVGElement.prototype as SVGElement & { getComputedTextLength(): number }
  ).getComputedTextLength = function (this: SVGElement) {
    return (this.textContent ?? "").length * 6;
  };
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private callback: ResizeObserverCallback) {}
      observe() {
        this.callback(
          [
            {
              contentRect: { width: 600, height: 600 },
            } as ResizeObserverEntry,
          ],
          this as unknown as ResizeObserver,
        );
      }
      unobserve() {}
      disconnect() {}
    },
  );
});

afterEach(() => {
  cleanup();
});

function candidates(
  cycle: number,
  office: OfficeCode,
  spends: number[],
): CandidateSpending[] {
  return spends.map((total, i) => ({
    candidate_id: `${cycle}${office}${i}`,
    cycle,
    inside_receipts: total,
    inside_disbursements: total,
    outside_support: 0,
    outside_oppose: 0,
    total_spending: total,
    influence_ratio: null,
    vulnerability_factor: null,
    candidate: {
      candidate_id: `${cycle}${office}${i}`,
      name: `Candidate ${cycle} ${office}${i}`,
      state: null,
      office,
      district: null,
      party: i % 2 ? "DEM" : "REP",
      incumbent_challenge: null,
    },
  }));
}

function range(from: number, count: number, step: number): number[] {
  return Array.from({ length: count }, (_, i) => from - i * step);
}

// 10 House candidates: $10,000 down to $1,000, all inside the default top-30.
const CYCLE_A = 2024;
const DATA_A: CandidatesByOffice = {
  P: candidates(CYCLE_A, "P", [500_000, 400_000]),
  S: candidates(CYCLE_A, "S", [90_000, 80_000]),
  H: candidates(CYCLE_A, "H", range(10_000, 10, 1_000)),
};

// 40 House candidates: $400,000 down to $10,000; the default shows the top 30
// ($110,000 to $400,000).
const CYCLE_B = 2022;
const DATA_B: CandidatesByOffice = {
  P: candidates(CYCLE_B, "P", [600_000]),
  S: candidates(CYCLE_B, "S", [70_000, 60_000]),
  H: candidates(CYCLE_B, "H", range(400_000, 40, 10_000)),
};

function minInput() {
  return screen.getByLabelText(
    "Minimum total spending amount",
  ) as HTMLInputElement;
}

function maxInput() {
  return screen.getByLabelText(
    "Maximum total spending amount",
  ) as HTMLInputElement;
}

function commitInput(input: HTMLInputElement, text: string) {
  fireEvent.change(input, { target: { value: text } });
  fireEvent.blur(input);
}

/** Candidate bubbles in the visible layer under the focused office. */
function visibleCandidateCount(container: HTMLElement) {
  return container.querySelectorAll(
    'circle.fill-party-dem[opacity="0.7"], circle.fill-party-rep[opacity="0.7"]',
  ).length;
}

async function renderFocusedOnHouse() {
  const view = render(<SpendingPackChart cycle={CYCLE_A} data={DATA_A} />);
  const house = await waitFor(() => {
    const circle = view.container.querySelector("circle.fill-office-house");
    if (!circle) throw new Error("House bubble not rendered yet");
    return circle;
  });
  fireEvent.click(house);
  await screen.findByText("Candidates in range: 10");
  return view;
}

describe("SpendingPackChart across a cycle change", () => {
  it("resets the slider to the new cycle's default range and count", async () => {
    const view = await renderFocusedOnHouse();
    expect(minInput().value).toBe("$1,000");
    expect(maxInput().value).toBe("$10,000");

    view.rerender(<SpendingPackChart cycle={CYCLE_B} data={DATA_B} />);

    // Still drilled into House, now showing 2022's default top-30 range.
    expect(await screen.findByText("Candidates in range: 30")).toBeTruthy();
    expect(minInput().value).toBe("$110,000");
    expect(maxInput().value).toBe("$400,000");
    expect(visibleCandidateCount(view.container)).toBe(30);
  });

  it("drops a custom range instead of carrying it into the next cycle", async () => {
    const view = await renderFocusedOnHouse();
    commitInput(minInput(), "$7,000");
    expect(await screen.findByText("Candidates in range: 4")).toBeTruthy();
    await waitFor(() => expect(visibleCandidateCount(view.container)).toBe(4));

    view.rerender(<SpendingPackChart cycle={CYCLE_B} data={DATA_B} />);
    await waitFor(() => expect(visibleCandidateCount(view.container)).toBe(30));

    // Coming back to the first cycle shows its default range again too.
    view.rerender(<SpendingPackChart cycle={CYCLE_A} data={DATA_A} />);
    await waitFor(() => expect(visibleCandidateCount(view.container)).toBe(10));
    expect(minInput().value).toBe("$1,000");
    expect(screen.getByText("Candidates in range: 10")).toBeTruthy();
  });
});

describe("SpendingPackChart across a same-cycle data refresh", () => {
  it.each([
    ["P", "president"],
    ["S", "senate"],
    ["H", "house"],
  ] as const)("resets the custom range for %s", async (office, className) => {
    const data: CandidatesByOffice = {
      ...DATA_A,
      [office]: candidates(CYCLE_A, office, range(10_000, 10, 1_000)),
    };
    const refreshedData: CandidatesByOffice = {
      ...data,
      [office]: candidates(CYCLE_A, office, range(400_000, 40, 10_000)),
    };
    const view = render(<SpendingPackChart cycle={CYCLE_A} data={data} />);
    const bubble = await waitFor(() => {
      const circle = view.container.querySelector(
        `circle.fill-office-${className}`,
      );
      if (!circle) throw new Error("Office bubble not rendered yet");
      return circle;
    });
    fireEvent.click(bubble);
    await screen.findByText("Candidates in range: 10");
    commitInput(minInput(), "$7,000");
    await waitFor(() => expect(visibleCandidateCount(view.container)).toBe(4));

    view.rerender(<SpendingPackChart cycle={CYCLE_A} data={data} />);
    expect(minInput().value).toBe("$7,000");
    expect(screen.getByText("Candidates in range: 4")).toBeTruthy();

    view.rerender(<SpendingPackChart cycle={CYCLE_A} data={refreshedData} />);

    await waitFor(() => expect(visibleCandidateCount(view.container)).toBe(30));
    expect(minInput().value).toBe("$110,000");
    expect(maxInput().value).toBe("$400,000");
    expect(screen.getByText("Candidates in range: 30")).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("SpendingPackChart with an empty range", () => {
  it("explains the empty chart and offers to reset the range", async () => {
    const view = await renderFocusedOnHouse();
    expect(screen.queryByRole("status")).toBeNull();

    // No candidate spent between $5,100 and $5,900.
    commitInput(minInput(), "$5,100");
    commitInput(maxInput(), "$5,900");
    await waitFor(() => expect(visibleCandidateCount(view.container)).toBe(0));

    const status = await screen.findByRole("status");
    expect(status.textContent).toContain(
      "No candidates between $5,100 and $5,900",
    );

    fireEvent.click(screen.getByRole("button", { name: "Reset range" }));

    await waitFor(() => expect(visibleCandidateCount(view.container)).toBe(10));
    expect(screen.queryByRole("status")).toBeNull();
    expect(minInput().value).toBe("$1,000");
    expect(maxInput().value).toBe("$10,000");
    expect(screen.getByText("Candidates in range: 10")).toBeTruthy();
  });
});
