import { loadEnvConfig } from "@next/env";
import { defineConfig } from "@playwright/test";

// Specs that call the backend directly need API_URL and BACKEND_API_KEY from .env.local.
loadEnvConfig(process.cwd());

const PORT = Number(process.env.E2E_PORT ?? 3000);
const FAULT_PROXY_PORT = Number(process.env.E2E_FAULT_PROXY_PORT ?? 8099);
const backendUrl = new URL(
  process.env.API_URL ?? "http://127.0.0.1:8000/api/v1",
);

export default defineConfig({
  testDir: "./e2e",
  projects: [
    {
      name: "browser",
      testIgnore: "**/section-errors.spec.ts",
    },
    {
      name: "section-errors",
      testMatch: "**/section-errors.spec.ts",
      dependencies: ["browser"],
    },
  ],
  use: {
    baseURL: `http://localhost:${PORT}`,
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      // Lets section-errors.spec.ts fail individual backend calls.
      command: "node e2e/support/fault-proxy.mjs",
      url: `http://127.0.0.1:${FAULT_PROXY_PORT}/__faults`,
      reuseExistingServer: true,
      env: {
        FAULT_PROXY_PORT: String(FAULT_PROXY_PORT),
        FAULT_PROXY_UPSTREAM: backendUrl.origin,
      },
    },
    {
      // A production build: a dev server always keeps backend responses in memory.
      command: `npm run build && npm run start -- --port ${PORT}`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: true,
      timeout: 180_000,
      env: {
        // The app reaches the backend through the fault proxy, uncached.
        API_URL: `http://127.0.0.1:${FAULT_PROXY_PORT}${backendUrl.pathname}`,
        E2E_UNCACHED_DATA: "1",
      },
    },
  ],
});
