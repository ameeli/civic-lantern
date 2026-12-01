import { describe, it, expect, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import PageLoading from "@/components/PageLoading";

afterEach(() => {
  cleanup();
});

describe("PageLoading", () => {
  it("shows the masthead title, not a blank page", () => {
    const { getByRole } = render(<PageLoading />);
    expect(getByRole("heading", { name: "The Civic Lantern" })).toBeTruthy();
  });

  it("announces that election data is loading", () => {
    const { getByRole, container } = render(<PageLoading />);
    expect(getByRole("status").textContent).toContain("Loading election data");
    expect(container.querySelector("main")?.getAttribute("aria-busy")).toBe(
      "true",
    );
  });
});
