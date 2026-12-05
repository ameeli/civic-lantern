import "server-only"; // fails the build if a Client Component imports this (and the key)
import { setTimeout as delay } from "node:timers/promises";
import { cacheLife, cacheTag } from "next/cache";
import { FEC_DATA_TAG } from "./cacheTags";

// Server-only settings: no NEXT_PUBLIC_ prefix, so Next never inlines them into browser code.
function requiredEnv(name: "API_URL" | "BACKEND_API_KEY") {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
}

// Enough of an error page or stack trace to identify it without flooding the log.
const MAX_LOGGED_BODY = 300;

function truncate(body: string) {
  if (!body) return "(empty body)";
  return body.length > MAX_LOGGED_BODY
    ? `${body.slice(0, MAX_LOGGED_BODY)}… (${body.length} chars)`
    : body;
}

/*
A failed backend call. The message names the request, the status when there was a response,
and a truncated body, so a server log line identifies the failure on its own. The API key
travels in a header, never in the URL, so the message is safe to log.
 */
export class ApiError extends Error {
  constructor(
    readonly method: string,
    readonly url: string,
    readonly status: number | undefined,
    problem: string,
    options?: ErrorOptions,
  ) {
    const response = status === undefined ? "" : ` -> HTTP ${status}`;
    super(`${method} ${url}${response}: ${problem}`, options);
    this.name = "ApiError";
  }
}

// One retry rides out a transient blip (a backend restart, a gateway 502, a
// dropped socket) without turning it into an error on the page.
const RETRY_DELAY_MS = 250;

/*
Every backend call is an idempotent GET, so a 5xx or network failure is retried once.
A 4xx is the backend's real answer and is returned as-is.
 */
async function request(
  url: string,
  signal?: AbortSignal,
): Promise<{ res: Response; body: string }> {
  const init = {
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${requiredEnv("BACKEND_API_KEY")}`,
    },
  };
  for (let attempt = 0; ; attempt += 1) {
    signal?.throwIfAborted();
    let res: Response | undefined;
    try {
      res = await fetch(
        url,
        attempt === 0 && !signal
          ? init
          : { ...init, signal: signal ?? new AbortController().signal },
      );
      const body = await res.text();
      if (res.status < 500 || attempt === 1) return { res, body };
    } catch (error) {
      if (
        signal?.aborted ||
        attempt === 1 ||
        (res && res.status >= 400 && res.status < 500)
      ) {
        throw new ApiError(
          "GET",
          url,
          res?.status,
          `${res ? "reading the body" : "request"} failed: ${describe(error)}`,
          { cause: error },
        );
      }
    }
    await delay(RETRY_DELAY_MS, undefined, { signal });
  }
}

function parse<T>(res: Response, body: string, url: string): T {
  const method = "GET";

  if (!res.ok) {
    throw new ApiError(method, url, res.status, truncate(body));
  }

  try {
    return JSON.parse(body) as T;
  } catch (error) {
    throw new ApiError(
      method,
      url,
      res.status,
      `invalid JSON (${describe(error)}): ${truncate(body)}`,
      { cause: error },
    );
  }
}

// undici reports the useful part ("other side closed", "ECONNREFUSED") on the cause.
function describe(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  return error.cause instanceof Error
    ? `${error.message}: ${error.cause.message}`
    : error.message;
}

/*
Responses are kept in the shared remote cache until the nightly ingestion revalidates
FEC_DATA_TAG, with a daily fallback. Failures are thrown, so they are never cached.
 */
export async function apiFetch<T>(
  endpoint: string,
  timeoutMs?: number,
): Promise<T> {
  "use cache: remote";
  cacheTag(FEC_DATA_TAG);
  cacheLife("days");

  const url = `${requiredEnv("API_URL")}${endpoint}`;
  const controller =
    timeoutMs === undefined ? undefined : new AbortController();
  const timer = controller && setTimeout(() => controller.abort(), timeoutMs);
  try {
    const { res, body } = await request(url, controller?.signal);
    return parse<T>(res, body, url);
  } finally {
    clearTimeout(timer);
  }
}

/*
Like apiFetch, but a 404 resolves to null. The miss is cached only briefly, so a
resource that appears later (e.g. a summary row written after its cycle went live)
is picked up within minutes rather than at the next revalidation.
 */
export async function apiFetchOrNull<T>(endpoint: string): Promise<T | null> {
  "use cache: remote";
  cacheTag(FEC_DATA_TAG);

  const url = `${requiredEnv("API_URL")}${endpoint}`;
  const { res, body } = await request(url);
  if (res.status === 404) {
    cacheLife("minutes");
    return null;
  }
  cacheLife("days");
  return parse<T>(res, body, url);
}
