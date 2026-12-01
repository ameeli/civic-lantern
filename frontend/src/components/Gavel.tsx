import { GAVEL_PARTS, GavelShapes } from "./gavelShape";

export default function Gavel({
  width = 32,
  height = 32,
  className = "",
}: {
  width?: number;
  height?: number;
  fill?: string;
  className?: string;
}) {
  return (
    <svg
      fill="var(--color-ink)"
      width={width}
      height={height}
      viewBox="3.65 6.05 9.5 7.45"
      xmlns="http://www.w3.org/2000/svg"
      className={`ink-press ${className}`}
    >
      <defs>
        <filter id="glow-blur" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="1" />
        </filter>
        <radialGradient
          id="glow-fill"
          cx="7.05"
          cy="9"
          r="3"
          gradientUnits="userSpaceOnUse"
        >
          <stop
            offset="0%"
            style={{ stopColor: "var(--color-lantern-amber)" }}
            stopOpacity="0.3"
          />
          <stop
            offset="50%"
            style={{ stopColor: "var(--color-lantern-amber)" }}
            stopOpacity="0.9"
          />
          <stop
            offset="100%"
            style={{ stopColor: "var(--color-lantern-amber)" }}
            stopOpacity="0"
          />
        </radialGradient>
      </defs>

      {/* Stationary glow */}
      <circle
        cx="7.05"
        cy="9"
        r="2"
        fill="url(#glow-fill)"
        filter="url(#glow-blur)"
      />

      <GavelShapes parts={GAVEL_PARTS} stroke="var(--color-ink)" />
    </svg>
  );
}
