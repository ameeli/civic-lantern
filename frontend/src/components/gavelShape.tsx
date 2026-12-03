// Single source for the gavel's geometry, shared by the masthead <Gavel />
// and the generated app icons (src/app/icon.tsx, src/app/apple-icon.tsx).
// Coordinates are in the gavel's own SVG user space.

type Part = { x: number; y: number; width: number; height: number; rx: number };

export type GavelParts = {
  topBand: Part;
  bottomBand: Part;
  /** Outlined hammer head. */
  head: Part & { strokeWidth: number };
  handle: Part;
  base: Part;
};

/** Masthead gavel. */
export const GAVEL_PARTS: GavelParts = {
  topBand: { x: 5.3, y: 6.55, width: 3.5, height: 0.5, rx: 0.4 },
  bottomBand: { x: 5.3, y: 10.95, width: 3.5, height: 0.5, rx: 0.4 },
  head: { x: 5.8, y: 7.5, width: 2.5, height: 3, rx: 0.2, strokeWidth: 0.35 },
  handle: { x: 8.15, y: 8.55, width: 4, height: 0.8, rx: 0.4 },
  base: { x: 4.15, y: 12.08, width: 5.5, height: 0.9, rx: 0.4 },
};

/** Same gavel with heavier strokes so it stays legible at 16px tab size. */
export const GAVEL_ICON_PARTS: GavelParts = {
  topBand: { x: 5.3, y: 6.55, width: 3.5, height: 0.6, rx: 0.3 },
  bottomBand: { x: 5.3, y: 10.85, width: 3.5, height: 0.6, rx: 0.3 },
  head: {
    x: 5.95,
    y: 7.45,
    width: 2.2,
    height: 3.1,
    rx: 0.2,
    strokeWidth: 0.6,
  },
  handle: { x: 8.15, y: 8.5, width: 4, height: 0.9, rx: 0.45 },
  base: { x: 4.15, y: 12.08, width: 5.5, height: 0.9, rx: 0.45 },
};

/** Literal colors for the generated icons (CSS variables are unavailable there). */
export const ICON_INK = "#2c2825";
export const ICON_PAPER = "#a0947d";

/**
 * The gavel's shapes. Filled parts inherit `fill` from the parent <svg>;
 * the head is outlined with `stroke`.
 */
export function GavelShapes({
  parts,
  stroke,
}: {
  parts: GavelParts;
  stroke: string;
}) {
  const { topBand, bottomBand, head, handle, base } = parts;
  const { strokeWidth, ...headRect } = head;
  return (
    <>
      <rect {...topBand} />
      <rect {...bottomBand} />
      <rect
        x={headRect.x}
        y={headRect.y}
        width={headRect.width}
        height={headRect.height}
        fill="none"
        stroke={stroke}
        strokeWidth={strokeWidth}
        rx={headRect.rx}
      />
      <rect {...handle} />
      <rect {...base} />
    </>
  );
}
