"use client";

import type { ReactNode } from "react";

interface StackedSlotProps<K extends string> {
  /** Which layer is shown. */
  active: K;
  /**
   * Every layer the slot can show. All of them stay stacked in one grid cell,
   * so the slot is always as tall as its tallest layer and never changes height
   * when `active` changes. A null layer takes no space.
   */
  layers: Record<K, ReactNode>;
  className?: string;
}

/** One fixed-size slot whose content swaps without shifting the page around it. */
export default function StackedSlot<K extends string>({
  active,
  layers,
  className = "",
}: StackedSlotProps<K>) {
  return (
    <div aria-live="polite" className={`grid ${className}`}>
      {(Object.entries(layers) as [K, ReactNode][]).map(([key, layer]) => {
        if (layer == null) return null;
        const isActive = key === active;
        return (
          <div
            key={key}
            data-slot-layer={key}
            inert={!isActive}
            className={`col-start-1 row-start-1 flex items-start justify-center${isActive ? "" : " invisible"}`}
          >
            {layer}
          </div>
        );
      })}
    </div>
  );
}
