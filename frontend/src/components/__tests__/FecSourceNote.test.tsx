import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import FecSourceNote from "@/components/FecSourceNote";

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
    const { container } = render(
      <FecSourceNote dataAsOf="2026-12-01T11:00:00Z" />,
    );

    expect(container.textContent).toBe(
      "Source: Federal Election Commission, via OpenFEC. " +
        "Data as of December 1, 2026. Filings can be amended or reported late.",
    );
  });

  it.each([null, "not a date"])(
    "omits the date clause when the refresh date is %s",
    (dataAsOf) => {
      const { container } = render(<FecSourceNote dataAsOf={dataAsOf} />);

      expect(container.textContent).toBe(
        "Source: Federal Election Commission, via OpenFEC. " +
          "Filings can be amended or reported late.",
      );
    },
  );
});
