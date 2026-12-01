import { ImageResponse } from "next/og";
import {
  GAVEL_ICON_PARTS,
  GavelShapes,
  ICON_INK,
  ICON_PAPER,
} from "@/components/gavelShape";

export const size = { width: 32, height: 32 };
export const contentType = "image/png";

// Browser tab icon: the gavel on a round dark-paper disc, transparent outside.
export default function Icon() {
  return new ImageResponse(
    <svg
      width={size.width}
      height={size.height}
      viewBox="2.5 4.2 11 11"
      fill={ICON_INK}
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle cx="8" cy="9.7" r="5.5" fill={ICON_PAPER} />
      {GavelShapes({ parts: GAVEL_ICON_PARTS, stroke: ICON_INK })}
    </svg>,
    size,
  );
}
