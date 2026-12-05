import {
  LEAF_OPACITY,
  spendingClass,
  spendingLabel,
} from "./SpendingPackChart.utils";

/** The key's entries, in display order. */
export const SPENDING_KEY_ENTRIES = [
  {
    name: "Inside",
    definition: "Money spent by the candidate’s own campaign.",
  },
  {
    name: "Outside Support",
    definition: "Independent expenditures that support a candidate.",
  },
  {
    name: "Outside Oppose",
    definition: "Independent expenditures that oppose a candidate.",
  },
] as const;

/** Explains a candidate's spending circles, with swatches drawn like the circles themselves. */
export default function SpendingKey() {
  return (
    <ul
      aria-label="Spending key"
      className="grid w-full gap-x-4 gap-y-2 sm:grid-cols-3"
    >
      {SPENDING_KEY_ENTRIES.map(({ name, definition }) => (
        <li key={name} className="flex gap-2 text-xs leading-snug">
          <svg
            aria-hidden="true"
            viewBox="0 0 12 12"
            className="mt-0.5 size-3 shrink-0"
          >
            <circle
              cx={6}
              cy={6}
              r={6}
              fill="currentColor"
              opacity={LEAF_OPACITY}
              className={spendingClass(name)}
            />
          </svg>
          <p>
            <strong className="block font-bold">{spendingLabel(name)}</strong>
            <span className="mt-0.5 block leading-none">{definition}</span>
          </p>
        </li>
      ))}
    </ul>
  );
}
