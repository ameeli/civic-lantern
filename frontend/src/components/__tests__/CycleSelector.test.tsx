import { Suspense, use, useState } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  render,
  fireEvent,
  cleanup,
  act,
  waitFor,
} from "@testing-library/react";
import { afterEach } from "vitest";
import CycleSelector from "@/components/CycleSelector";

const push = vi.fn();
let mockSearchParamsString = "";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(mockSearchParamsString),
}));

afterEach(() => {
  cleanup();
});

/*
Stands in for the App Router: push() sets state inside the caller's transition,
and the next page suspends until `ready` resolves, like a cycle's data loading.
 */
function RouterHarness({ ready }: { ready: Promise<void> }) {
  const [url, setUrl] = useState<string | null>(null);
  push.mockImplementation((next: string) => setUrl(next));
  return (
    <>
      <CycleSelector cycles={[2026, 2024]} selectedCycle={2026} />
      <Suspense fallback={null}>{url && <NextPage ready={ready} />}</Suspense>
    </>
  );
}

function NextPage({ ready }: { ready: Promise<void> }) {
  use(ready);
  return null;
}

describe("CycleSelector", () => {
  beforeEach(() => {
    push.mockReset();
    mockSearchParamsString = "";
  });

  it("renders one option per cycle, in the given order", () => {
    const { container } = render(
      <CycleSelector cycles={[2026, 2024]} selectedCycle={2026} />,
    );
    const options = container.querySelectorAll("option");
    expect(Array.from(options).map((o) => o.textContent)).toEqual([
      "2026",
      "2024",
    ]);
  });

  it("reflects the selected cycle in the select's value", () => {
    const { container } = render(
      <CycleSelector cycles={[2026, 2024]} selectedCycle={2024} />,
    );
    const select = container.querySelector("select") as HTMLSelectElement;
    expect(select.value).toBe("2024");
  });

  it("navigates to the new cycle's URL when the selection changes", () => {
    const { container } = render(
      <CycleSelector cycles={[2026, 2024]} selectedCycle={2026} />,
    );
    const select = container.querySelector("select") as HTMLSelectElement;

    fireEvent.change(select, { target: { value: "2024" } });

    expect(push).toHaveBeenCalledWith("/?cycle=2024");
  });

  it("preserves other existing search params when the cycle changes", () => {
    mockSearchParamsString = "cycle=2026&ref=share-link";
    const { container } = render(
      <CycleSelector cycles={[2026, 2024]} selectedCycle={2026} />,
    );
    const select = container.querySelector("select") as HTMLSelectElement;

    fireEvent.change(select, { target: { value: "2024" } });

    const [url] = push.mock.calls[0];
    const params = new URLSearchParams(url.split("?")[1]);
    expect(params.get("cycle")).toBe("2024");
    expect(params.get("ref")).toBe("share-link");
  });

  it("shows no loading state when idle", () => {
    const { container, queryByTestId, getByRole } = render(
      <CycleSelector cycles={[2026, 2024]} selectedCycle={2026} />,
    );
    const select = container.querySelector("select") as HTMLSelectElement;

    expect(queryByTestId("cycle-loading-bar")).toBeNull();
    expect(select.disabled).toBe(false);
    expect(getByRole("status").textContent).toBe("");
    expect(container.querySelector("[aria-busy='true']")).toBeNull();
  });

  it("covers the select with a loading bar for the chosen cycle while it loads", async () => {
    let finishLoading!: () => void;
    const ready = new Promise<void>((resolve) => (finishLoading = resolve));
    const { container, getByTestId, queryByTestId, getByRole } = render(
      <RouterHarness ready={ready} />,
    );
    const select = container.querySelector("select") as HTMLSelectElement;

    await act(async () => {
      fireEvent.change(select, { target: { value: "2024" } });
    });

    const bar = getByTestId("cycle-loading-bar");
    expect(bar.textContent).toBe("2024");
    expect(bar.getAttribute("aria-hidden")).toBe("true");
    expect(select.value).toBe("2024");
    expect(select.disabled).toBe(true);
    expect(select.className).toContain("invisible");
    expect(getByRole("status").textContent).toBe("Loading 2024 election data");
    expect(container.querySelector("[aria-busy='true']")).not.toBeNull();

    await act(async () => {
      finishLoading();
      await ready;
    });

    await waitFor(() => expect(queryByTestId("cycle-loading-bar")).toBeNull());
    expect(select.disabled).toBe(false);
    expect(getByRole("status").textContent).toBe("");
  });
});
