import "server-only"; // fails the build if a Client Component imports this (and the key)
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
async function request(url: string): Promise<Response> {
  const init = {
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${requiredEnv("BACKEND_API_KEY")}`,
    },
  };
  try {
    const res = await fetch(url, init);
    if (res.status < 500) return res;
    // Drain rather than cancel: Next tees fetch responses, and cancelling one
    // branch of a tee never settles while the other is unread.
    await res.arrayBuffer().catch(() => undefined);
  } catch {
    // Network failure: fall through to the single retry.
  }
  await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  // Next dedupes identical GETs within a render and would hand the retry the
  // first attempt's result; a request with a signal is never deduped.
  try {
    return await fetch(url, { ...init, signal: new AbortController().signal });
  } catch (error) {
    throw new ApiError(
      "GET",
      url,
      undefined,
      `request failed: ${describe(error)}`,
      { cause: error },
    );
  }
}

async function parse<T>(res: Response, url: string): Promise<T> {
  const method = "GET";
  let body: string;
  try {
    body = await res.text();
  } catch (error) {
    throw new ApiError(
      method,
      url,
      res.status,
      `reading the body failed: ${describe(error)}`,
      { cause: error },
    );
  }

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
export async function apiFetch<T>(endpoint: string): Promise<T> {
  "use cache: remote";
  cacheTag(FEC_DATA_TAG);
  cacheLife("days");

  const url = `${requiredEnv("API_URL")}${endpoint}`;
  return parse<T>(await request(url), url);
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
  const res = await request(url);
  if (res.status === 404) {
    cacheLife("minutes");
    return null;
  }
  cacheLife("days");
  return parse<T>(res, url);
}
