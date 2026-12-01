import { afterEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import SectionErrorBoundary from "@/components/SectionErrorBoundary";

function Throws(): React.ReactNode {
  throw new Error("HTTP 500");
}

function renderInRouter(ui: React.ReactNode, refresh = vi.fn()) {
  const router = { refresh } as unknown as React.ContextType<
    typeof AppRouterContext
  >;
  const wrap = (node: React.ReactNode) => (
    <AppRouterContext.Provider value={router}>{node}</AppRouterContext.Provider>
  );
  const result = render(wrap(ui));
  return {
    ...result,
    rerender: (node: React.ReactNode) => result.rerender(wrap(node)),
  };
}

describe("SectionErrorBoundary", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders its children when nothing fails", () => {
    renderInRouter(
      <SectionErrorBoundary what="the spending chart" variant="panel">
        <p>chart</p>
      </SectionErrorBoundary>,
    );
    expect(screen.getByText("chart")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("contains a failure to the section, leaving its siblings rendered", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderInRouter(
      <>
        <h1>masthead</h1>
        <SectionErrorBoundary what="the spending chart" variant="panel">
          <Throws />
        </SectionErrorBoundary>
      </>,
    );
    expect(screen.getByText("masthead")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain(
      "Couldn't load the spending chart.",
    );
  });

  it("retries by refreshing the page's server data", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const refresh = vi.fn();
    renderInRouter(
      <SectionErrorBoundary what="this total" variant="inline">
        <Throws />
      </SectionErrorBoundary>,
      refresh,
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("clears the error when new content arrives, e.g. a cycle switch or Back", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { rerender } = renderInRouter(
      <SectionErrorBoundary what="this total" variant="inline">
        <Throws />
      </SectionErrorBoundary>,
    );
    expect(screen.getByRole("alert")).toBeTruthy();

    await act(async () =>
      rerender(
        <SectionErrorBoundary what="this total" variant="inline">
          <p>$687,500,000</p>
        </SectionErrorBoundary>,
      ),
    );
    expect(screen.getByText("$687,500,000")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("stays in the error state across re-renders with the same content", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const content = <Throws />;
    const { rerender } = renderInRouter(
      <SectionErrorBoundary what="this total" variant="inline">
        {content}
      </SectionErrorBoundary>,
    );
    await act(async () =>
      rerender(
        <SectionErrorBoundary what="this total" variant="inline">
          {content}
        </SectionErrorBoundary>,
      ),
    );
    expect(screen.getByRole("alert")).toBeTruthy();
  });
});
