import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import Gavel from "../Gavel";
import { GAVEL_ICON_PARTS, GAVEL_PARTS, GavelShapes } from "../gavelShape";

describe("GavelShapes", () => {
  it("draws the bands, outlined head, handle and base from the part data", () => {
    const { container } = render(
      <svg>
        <GavelShapes parts={GAVEL_ICON_PARTS} stroke="#2c2825" />
      </svg>,
    );
    const rects = container.querySelectorAll("rect");
    expect(rects).toHaveLength(5);
    const head = rects[2];
    expect(head.getAttribute("fill")).toBe("none");
    expect(head.getAttribute("stroke")).toBe("#2c2825");
    expect(head.getAttribute("stroke-width")).toBe(
      String(GAVEL_ICON_PARTS.head.strokeWidth),
    );
  });

  it("is the geometry the masthead gavel renders", () => {
    const { container } = render(<Gavel />);
    const head = container.querySelectorAll("rect")[2];
    expect(head.getAttribute("x")).toBe(String(GAVEL_PARTS.head.x));
    expect(head.getAttribute("stroke")).toBe("var(--color-ink)");
  });
});
