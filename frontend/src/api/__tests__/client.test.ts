import { afterEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "@/mocks/server";
import { cacheLife } from "next/cache";
import { ApiError, apiFetch, apiFetchOrNull } from "@/api/client";

describe("apiFetch", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("sends the backend API key as a bearer token to API_URL", async () => {
    let request: Request | undefined;
    server.use(
      http.get("http://localhost:3000/mock-api/ping", ({ request: r }) => {
        request = r;
        return HttpResponse.json({ ok: true });
      }),
    );

    expect(await apiFetch("/ping")).toEqual({ ok: true });
    expect(request?.headers.get("authorization")).toBe(
      "Bearer test-backend-key",
    );
  });

  it.each(["API_URL", "BACKEND_API_KEY"])(
    "fails loudly instead of calling the backend when %s is unset",
    async (name) => {
      vi.stubEnv(name, "");
      const handler = vi.fn(() => HttpResponse.json({}));
      server.use(http.get("*/ping", handler));

      await expect(apiFetch("/ping")).rejects.toThrow(`${name} is not set`);
      expect(handler).not.toHaveBeenCalled();
    },
  );

  describe("failures name the request, status, and body", () => {
    const url = "http://localhost:3000/mock-api/ping";

    async function failure(): Promise<ApiError> {
      const error = await apiFetch("/ping").catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.message).not.toContain("test-backend-key");
      return apiError;
    }

    it("keeps a plain-text 5xx body", async () => {
      server.use(
        http.get(url, () =>
          HttpResponse.text("Internal Server Error: db timeout", {
            status: 500,
          }),
        ),
      );

      const error = await failure();
      expect(error.status).toBe(500);
      expect(error.message).toBe(
        `GET ${url} -> HTTP 500: Internal Server Error: db timeout`,
      );
    });

    it("keeps a JSON error body", async () => {
      server.use(
        http.get(url, () =>
          HttpResponse.json({ detail: "Cycle not found" }, { status: 404 }),
        ),
      );

      expect((await failure()).message).toBe(
        `GET ${url} -> HTTP 404: {"detail":"Cycle not found"}`,
      );
    });

    it("says when the error body is empty", async () => {
      server.use(http.get(url, () => new HttpResponse(null, { status: 502 })));

      expect((await failure()).message).toBe(
        `GET ${url} -> HTTP 502: (empty body)`,
      );
    });

    it("truncates a long body", async () => {
      server.use(
        http.get(url, () =>
          HttpResponse.text("x".repeat(5000), { status: 500 }),
        ),
      );

      expect((await failure()).message).toBe(
        `GET ${url} -> HTTP 500: ${"x".repeat(300)}… (5000 chars)`,
      );
    });

    it("reports a non-JSON 200 with its status and body", async () => {
      server.use(
        http.get(url, () => HttpResponse.html("<html>proxy error</html>")),
      );

      const error = await failure();
      expect(error.status).toBe(200);
      expect(error.cause).toBeInstanceOf(SyntaxError);
      expect(error.message).toMatch(
        new RegExp(
          `^GET ${url} -> HTTP 200: invalid JSON \\(.+\\): <html>proxy error</html>$`,
        ),
      );
    });

    it("reports a network failure with the URL", async () => {
      server.use(http.get(url, () => HttpResponse.error()));

      const error = await failure();
      expect(error.status).toBeUndefined();
      expect(error.cause).toBeInstanceOf(TypeError);
      expect(error.message).toMatch(
        new RegExp(`^GET ${url}: request failed: .+`),
      );
    });
  });
});

describe("apiFetch retries", () => {
  it("retries once after a 5xx and returns the second response", async () => {
    const handler = vi
      .fn()
      .mockReturnValueOnce(HttpResponse.text("bad gateway", { status: 502 }))
      .mockReturnValueOnce(HttpResponse.json({ ok: true }));
    server.use(http.get("*/flaky", handler));

    expect(await apiFetch("/flaky")).toEqual({ ok: true });
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it("retries once after a network error", async () => {
    const handler = vi
      .fn()
      .mockReturnValueOnce(HttpResponse.error())
      .mockReturnValueOnce(HttpResponse.json({ ok: true }));
    server.use(http.get("*/dropped", handler));

    expect(await apiFetch("/dropped")).toEqual({ ok: true });
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it("throws after the retry also fails", async () => {
    const handler = vi.fn(() =>
      HttpResponse.json({ detail: "down" }, { status: 500 }),
    );
    server.use(http.get("*/down", handler));

    await expect(apiFetch("/down")).rejects.toThrow("HTTP 500");
    expect(handler).toHaveBeenCalledTimes(2);
  });

  it("does not retry a 4xx", async () => {
    const handler = vi.fn(() =>
      HttpResponse.json({ detail: "nope" }, { status: 404 }),
    );
    server.use(http.get("*/missing", handler));

    await expect(apiFetch("/missing")).rejects.toThrow("HTTP 404");
    expect(handler).toHaveBeenCalledTimes(1);
  });
});

describe("apiFetchOrNull", () => {
  it("resolves a 404 to null without retrying", async () => {
    const handler = vi.fn(() =>
      HttpResponse.json({ detail: "nope" }, { status: 404 }),
    );
    server.use(http.get("*/missing", handler));

    expect(await apiFetchOrNull("/missing")).toBeNull();
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("caches a 404 only briefly, and a found resource for days", async () => {
    server.use(
      http.get("*/missing", () => new HttpResponse(null, { status: 404 })),
      http.get("*/found", () => HttpResponse.json({ ok: true })),
    );

    vi.mocked(cacheLife).mockClear();
    await apiFetchOrNull("/missing");
    expect(cacheLife).toHaveBeenLastCalledWith("minutes");

    vi.mocked(cacheLife).mockClear();
    expect(await apiFetchOrNull("/found")).toEqual({ ok: true });
    expect(cacheLife).toHaveBeenLastCalledWith("days");
  });

  it("still throws on other errors, after one retry", async () => {
    const handler = vi.fn(() => new HttpResponse(null, { status: 503 }));
    server.use(http.get("*/down", handler));

    await expect(apiFetchOrNull("/down")).rejects.toThrow("HTTP 503");
    expect(handler).toHaveBeenCalledTimes(2);
  });
});
