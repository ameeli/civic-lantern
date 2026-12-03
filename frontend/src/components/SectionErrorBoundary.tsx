"use client";

import { useEffect, useState } from "react";
import { catchError, type ErrorInfo } from "next/error";

interface SectionErrorProps {
  /** What failed, completing "Couldn't load …", e.g. "the spending chart". */
  what: string;
  /** "inline" fits inside a headline tile; "panel" stands in for a whole section. */
  variant: "inline" | "panel";
}

function SectionError(
  { what, variant, content }: SectionErrorProps & { content: React.ReactNode },
  { retry, reset }: ErrorInfo,
) {
  // Next clears its error boundaries only when the pathname changes, but a cycle
  // switch, Back/Forward, and another section's retry all render a new server
  // payload at the same pathname. Each brings new children, so clear the error
  // when they change and let the section render them.
  const [failedContent] = useState(content);
  useEffect(() => {
    if (content !== failedContent) reset();
  }, [content, failedContent, reset]);

  if (variant === "inline") {
    return (
      <p
        role="alert"
        className="flex min-h-8 items-center justify-center gap-2 text-md"
      >
        Couldn&apos;t load {what}.
        <button
          type="button"
          onClick={() => retry()}
          className="font-semibold underline underline-offset-2 cursor-pointer"
        >
          Retry
        </button>
      </p>
    );
  }

  return (
    <div
      role="alert"
      className="flex aspect-square w-full flex-col items-center justify-center gap-4 border-ink-thin p-8 text-center"
    >
      <p className="font-headline text-lg">Couldn&apos;t load {what}.</p>
      <button
        type="button"
        onClick={() => retry()}
        className="border-ink-thin px-4 py-2 font-headline text-sm cursor-pointer"
      >
        Retry
      </button>
    </div>
  );
}

const CatchSectionError = catchError(SectionError);

/**
 * Contains a failed backend call to the section that made it, with an inline
 * retry, instead of letting it replace the whole page with app/error.tsx.
 */
export default function SectionErrorBoundary({
  children,
  ...props
}: SectionErrorProps & { children: React.ReactNode }) {
  return (
    <CatchSectionError {...props} content={children}>
      {children}
    </CatchSectionError>
  );
}
