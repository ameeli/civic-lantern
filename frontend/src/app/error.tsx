"use client";

import type { ErrorInfo } from "next/error";

// Props come from Next's own type, so a future rename of `retry` fails typecheck.
export default function ErrorPage({ error, retry }: ErrorInfo) {
  const digest =
    error instanceof Error &&
    "digest" in error &&
    typeof error.digest === "string"
      ? error.digest
      : undefined;

  return (
    <div className="flex flex-col flex-1 items-center justify-center gap-4 bg-dark-wood font-sans text-center p-12">
      <h1 className="font-headline font-semibold text-2xl">
        Something went wrong loading election data.
      </h1>
      <p className="text-body-justify max-w-md">
        {digest ? `Reference: ${digest}` : "Please try again in a moment."}
      </p>
      <button
        onClick={() => retry()}
        className="border-ink-thin px-4 py-2 font-headline text-sm cursor-pointer"
      >
        Try again
      </button>
    </div>
  );
}
