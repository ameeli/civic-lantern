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

/*
Responses are kept in the shared remote cache until the nightly ingestion revalidates 
FEC_DATA_TAG, with a daily fallback.
 */
export async function apiFetch<T>(endpoint: string): Promise<T> {
  "use cache: remote";
  cacheTag(FEC_DATA_TAG);
  cacheLife("days");

  const method = "GET";
  const url = `${requiredEnv("API_URL")}${endpoint}`;
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${requiredEnv("BACKEND_API_KEY")}`,
  };

  let res: Response;
  try {
    res = await fetch(url, { method, headers });
  } catch (error) {
    throw new ApiError(
      method,
      url,
      undefined,
      `request failed: ${describe(error)}`,
      { cause: error },
    );
  }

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
