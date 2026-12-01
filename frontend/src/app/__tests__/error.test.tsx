import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { ErrorBoundary } from "next/dist/client/components/error-boundary";
import ErrorPage from "@/app/error";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

// Renders error.tsx through Next's own segment error boundary, so the test
// breaks if Next stops passing the props the page relies on.
function renderInNextBoundary(child: React.ReactNode) {
  const router = { refresh: vi.fn() } as unknown as AppRouterInstance;
  render(
    <AppRouterContext.Provider value={router}>
      <ErrorBoundary errorComponent={ErrorPage}>{child}</ErrorBoundary>
    </AppRouterContext.Provider>,
  );
  return router;
}

describe("error page", () => {
  it("re-fetches and re-renders the segment when Try again is clicked", async () => {
    // React logs caught render errors; keep the test output clean.
    vi.spyOn(console, "error").mockImplementation(() => {});
    let shouldThrow = true;
    function FlakySegment() {
      if (shouldThrow) throw new Error("backend hiccup");
      return <p>Election data</p>;
    }

    const router = renderInNextBoundary(<FlakySegment />);
    expect(
      screen.getByText("Something went wrong loading election data."),
    ).toBeTruthy();

    shouldThrow = false;
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Election data")).toBeTruthy();
    expect(router.refresh).toHaveBeenCalledTimes(1);
  });

  it("shows the server error digest as a reference", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    function FailingSegment(): React.ReactNode {
      throw Object.assign(new Error("hidden in production"), {
        digest: "1624652454",
      });
    }

    renderInNextBoundary(<FailingSegment />);

    expect(screen.getByText("Reference: 1624652454")).toBeTruthy();
  });
});
