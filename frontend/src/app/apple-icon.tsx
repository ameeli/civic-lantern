import { ImageResponse } from "next/og";
import {
  GAVEL_ICON_PARTS,
  GavelShapes,
  ICON_INK,
  ICON_PAPER,
} from "@/components/gavelShape";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Home-screen icon: full-square paper background (iOS applies its own mask).
export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: ICON_PAPER,
      }}
    >
      <svg
        width={140}
        height={140}
        viewBox="2.95 4.815 9.9 9.9"
        fill={ICON_INK}
        xmlns="http://www.w3.org/2000/svg"
      >
        {GavelShapes({ parts: GAVEL_ICON_PARTS, stroke: ICON_INK })}
      </svg>
    </div>,
    size,
  );
}
