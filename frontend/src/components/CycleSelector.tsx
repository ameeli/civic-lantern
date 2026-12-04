"use client";

import { useOptimistic, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import CycleLoadingBar from "@/components/CycleLoadingBar";

export default function CycleSelector({
  cycles,
  selectedCycle,
}: {
  cycles: number[];
  selectedCycle: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  // The navigation runs as a transition, so the current cycle's page stays on
  // screen until the next one is ready; meanwhile show the chosen cycle.
  const [isPending, startTransition] = useTransition();
  const [shownCycle, setShownCycle] = useOptimistic(selectedCycle);

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const cycle = Number(e.target.value);
    const params = new URLSearchParams(searchParams.toString());
    params.set("cycle", String(cycle));
    startTransition(() => {
      setShownCycle(cycle);
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  return (
    <div aria-busy={isPending}>
      <label className="flex items-center gap-2 text-md font-medium">
        Election Cycle:
        <span className="relative inline-flex">
          {/* Disabled while loading so a second pick can't race the first. */}
          <select
            id="election-cycle"
            name="cycle"
            aria-label="Election Cycle"
            value={shownCycle}
            onChange={handleChange}
            disabled={isPending}
            className={`border-ink-thin bg-transparent px-2 py-1 text-md cursor-pointer ${isPending ? "invisible" : ""}`}
          >
            {cycles.map((cycle) => (
              <option key={cycle} value={cycle}>
                {cycle}
              </option>
            ))}
          </select>
          {isPending && <CycleLoadingBar cycle={shownCycle} />}
        </span>
      </label>
      <span role="status" className="sr-only">
        {isPending ? `Loading ${shownCycle} election data` : ""}
      </span>
    </div>
  );
}
