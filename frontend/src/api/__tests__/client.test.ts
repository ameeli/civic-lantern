import { afterEach, describe, expect, it, vi } from "vitest";
import { http, HttpResponse } from "msw";
import { server } from "@/mocks/server";
import { ApiError, apiFetch } from "@/api/client";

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
