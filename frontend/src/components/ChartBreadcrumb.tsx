"use client";

interface ChartBreadcrumbProps {
  path: string[];
  onNavigate: (depth: number) => void;
}

export default function ChartBreadcrumb({
  path,
  onNavigate,
}: ChartBreadcrumbProps) {
  return (
    <nav className="flex w-full justify-center items-center text-sm font-headline font-semibold italic mb-3">
      {path.map((segment, i) => {
        const isLast = i === path.length - 1;
        const base =
          "crumb-shape pl-5 pr-5 py-1.5 bg-[var(--color-ink)]/20 text-breadcrumb-text";

        if (isLast) {
          return (
            <span key={i} className={`${base} min-w-0`}>
              <span className="block max-w-[min(45vw,220px)] truncate">
                {segment}
              </span>
            </span>
          );
        }

        return (
          <button
            key={i}
            onClick={() => onNavigate(i)}
            className={`${base} shrink-0 cursor-pointer hover:bg-(--color-ink)/40`}
          >
            <span className="block max-w-[min(45vw,220px)] truncate">
              {segment}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
