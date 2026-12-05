import { describe, it, expect, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "@/mocks/server";
import {
  fetchAllCandidatesForOffice,
  getElectionSpendingFreshness,
  listReadyCycles,
} from "@/api/spending";
import type { CandidateSpending } from "@/types/spending";

describe("listReadyCycles", () => {
  it("returns the ready cycles from the default handler", async () => {
    const result = await listReadyCycles();
    expect(result).toEqual([2026, 2024]);
  });

  it("returns an empty list when no cycles are ready yet", async () => {
    server.use(
      http.get("*/election-spending/cycles", () => HttpResponse.json([])),
    );

    const result = await listReadyCycles();
    expect(result).toEqual([]);
  });
});

describe("getElectionSpendingFreshness", () => {
  it("fetches the cycle's last refresh date", async () => {
    server.use(
      http.get("*/election-spending/2024/freshness", () =>
        HttpResponse.json({
          cycle: 2024,
          data_as_of: "2026-12-01T11:00:00+00:00",
        }),
      ),
    );

    expect(await getElectionSpendingFreshness(2024)).toEqual({
      cycle: 2024,
      data_as_of: "2026-12-01T11:00:00+00:00",
    });
  });

  it.each(["headers", "body"])(
    "aborts a stall while waiting for %s without retrying",
    async (stage) => {
      vi.useFakeTimers();
      const fetch = vi
        .spyOn(globalThis, "fetch")
        .mockImplementation((_, init) => {
          const signal = init?.signal;
          if (stage === "headers") {
            return new Promise<Response>((_, reject) => {
              signal?.addEventListener("abort", () => reject(signal.reason), {
                once: true,
              });
            });
          }
          return Promise.resolve(
            new Response(
              new ReadableStream({
                start(controller) {
                  signal?.addEventListener(
                    "abort",
                    () => controller.error(signal.reason),
                    { once: true },
                  );
                },
              }),
            ),
          );
        });
      try {
        const onFailure = vi.fn();
        void getElectionSpendingFreshness(2024).catch(onFailure);

        await vi.advanceTimersByTimeAsync(2000);

        expect(onFailure).toHaveBeenCalledWith(
          expect.objectContaining({
            name: "ApiError",
            cause: expect.objectContaining({ name: "AbortError" }),
          }),
        );
        expect(fetch.mock.calls[0][1]?.signal?.aborted).toBe(true);
        expect(fetch).toHaveBeenCalledTimes(1);
      } finally {
        fetch.mockRestore();
        vi.useRealTimers();
      }
    },
  );

  it("ends the retry delay when the freshness deadline expires", async () => {
    vi.useFakeTimers();
    const fetch = vi.spyOn(globalThis, "fetch").mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve(new Response(null, { status: 503 })), 1900);
        }),
    );
    try {
      const onFailure = vi.fn();
      void getElectionSpendingFreshness(2024).catch(onFailure);

      await vi.advanceTimersByTimeAsync(2000);

      expect(onFailure).toHaveBeenCalledWith(
        expect.objectContaining({ name: "AbortError" }),
      );
      expect(fetch).toHaveBeenCalledTimes(1);
    } finally {
      fetch.mockRestore();
      vi.useRealTimers();
    }
  });
});

function makeCandidate(id: string): CandidateSpending {
  return {
    candidate_id: id,
    cycle: 2024,
    inside_receipts: null,
    inside_disbursements: 100,
    outside_support: 0,
    outside_oppose: 0,
    total_spending: 100,
    influence_ratio: null,
    vulnerability_factor: null,
    candidate: null,
  };
}

describe("fetchAllCandidatesForOffice", () => {
  it("returns everything in one request when total_count fits in a single page", async () => {
    const items = [makeCandidate("A"), makeCandidate("B")];
    server.use(
      http.get("*/candidate-spending", ({ request }) => {
        const url = new URL(request.url);
        expect(url.searchParams.get("office")).toBe("S");
        return HttpResponse.json({
          items,
          total_count: items.length,
          limit: 1000,
          offset: 0,
        });
      }),
    );

    const result = await fetchAllCandidatesForOffice(2024, "S");
    expect(result.map((c) => c.candidate_id)).toEqual(["A", "B"]);
  });

  it("loops on offset until total_count is reached", async () => {
    const page1 = [makeCandidate("A"), makeCandidate("B")];
    const page2 = [makeCandidate("C")];
    const handler = vi.fn(({ request }: { request: Request }) => {
      const offset = Number(new URL(request.url).searchParams.get("offset"));
      const items = offset === 0 ? page1 : page2;
      return HttpResponse.json({ items, total_count: 3, limit: 2, offset });
    });
    server.use(http.get("*/candidate-spending", handler));

    const result = await fetchAllCandidatesForOffice(2024, "H");
    expect(result.map((c) => c.candidate_id)).toEqual(["A", "B", "C"]);
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it("stops if a page comes back empty, even if total_count claims more", async () => {
    server.use(
      http.get("*/candidate-spending", () =>
        HttpResponse.json({
          items: [],
          total_count: 10,
          limit: 1000,
          offset: 0,
        }),
      ),
    );

    const result = await fetchAllCandidatesForOffice(2024, "P");
    expect(result).toEqual([]);
  });

  it("drops a candidate repeated across pages mixing cached and fresh data", async () => {
    // A stale cached page 2 can repeat a candidate who moved off a fresh page 1.
    server.use(
      http.get("*/candidate-spending", ({ request }) => {
        const offset = Number(new URL(request.url).searchParams.get("offset"));
        const items =
          offset === 0
            ? [makeCandidate("A"), makeCandidate("B")]
            : [makeCandidate("B"), makeCandidate("C")];
        return HttpResponse.json({ items, total_count: 4, limit: 2, offset });
      }),
    );

    const result = await fetchAllCandidatesForOffice(2024, "H");
    expect(result.map((c) => c.candidate_id)).toEqual(["A", "B", "C"]);
  });
});
