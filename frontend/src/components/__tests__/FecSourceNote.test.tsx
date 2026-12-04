import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import FecSourceNote from "@/components/FecSourceNote";

const DISCLAIMER =
  "For informational purposes only; not legal, financial or voting advice. " +
  "The Civic Lantern does not support or oppose any candidate.";

const sourceLine = () => screen.getByText(/^Source:/);

describe("FecSourceNote", () => {
  afterEach(cleanup);

  it("credits the FEC and OpenFEC with links to their data pages", () => {
    render(<FecSourceNote dataAsOf="2026-12-01T11:00:00Z" />);

    expect(
      screen.getByRole("link", { name: "Federal Election Commission" }),
    ).toHaveProperty("href", "https://www.fec.gov/data/");
    expect(screen.getByRole("link", { name: "OpenFEC" })).toHaveProperty(
      "href",
      "https://api.open.fec.gov/developers/",
    );
  });

  it("shows the date the data was last refreshed", () => {
    render(<FecSourceNote dataAsOf="2026-12-01T11:00:00Z" />);

    expect(sourceLine().textContent).toBe(
      "Source: Federal Election Commission, via OpenFEC. " +
        "Data as of December 1, 2026. Filings can be amended or reported late.",
    );
  });

  it.each([null, "not a date"])(
    "omits the date clause when the refresh date is %s",
    (dataAsOf) => {
      render(<FecSourceNote dataAsOf={dataAsOf} />);

      expect(sourceLine().textContent).toBe(
        "Source: Federal Election Commission, via OpenFEC. " +
          "Filings can be amended or reported late.",
      );
    },
  );

  it.each(["2026-12-01T11:00:00Z", null])(
    "follows the source line with the disclaimer (refresh date %s)",
    (dataAsOf) => {
      const { container } = render(<FecSourceNote dataAsOf={dataAsOf} />);

      const paragraphs = [...container.querySelectorAll("p")];
      expect(paragraphs).toHaveLength(2);
      expect(paragraphs[0]).toBe(sourceLine());
      expect(paragraphs[1].textContent).toBe(DISCLAIMER);
    },
  );
});
