import InkLoadingBar from "@/components/InkLoadingBar";

/*
Covers the cycle <select> while the chosen cycle loads: the same inked box,
showing the chosen year, with the ink loading bar along its foot.
Decorative only; CycleSelector announces the loading state.
 */
export default function CycleLoadingBar({ cycle }: { cycle: number }) {
  return (
    <span
      aria-hidden="true"
      data-testid="cycle-loading-bar"
      className="absolute inset-0 flex items-center border-ink-thin px-2 text-md cursor-progress"
    >
      <span className="opacity-60">{cycle}</span>
      <InkLoadingBar className="absolute inset-x-1.5 bottom-1 h-0.5" />
    </span>
  );
}
