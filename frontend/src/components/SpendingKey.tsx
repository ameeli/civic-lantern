import {
  LEAF_OPACITY,
  spendingClass,
  spendingLabel,
} from "./SpendingPackChart.utils";

const ENTRIES = [
  {
    name: "Outside Support",
    definition:
      "Promotes the candidate’s record or platform to build voter approval.",
  },
  {
    name: "Outside Oppose",
    definition:
      "Attacks the candidate’s character or positions to discourage support.",
  },
  {
    name: "Inside",
    definition:
      "Money given directly to the candidate’s campaign, which controls how it’s spent.",
  },
] as const;

/** Explains a candidate's spending circles, with swatches drawn like the circles themselves. */
export default function SpendingKey() {
  return (
    <ul
      aria-label="Spending key"
      className="grid w-full gap-x-4 gap-y-2 sm:grid-cols-3"
    >
      {ENTRIES.map(({ name, definition }) => (
        <li key={name} className="flex gap-2 text-xs leading-snug">
          <svg
            aria-hidden="true"
            viewBox="0 0 12 12"
            className="mt-1 size-3 shrink-0"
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
            <strong className="block font-headline text-sm font-semibold">
              {spendingLabel(name)}
            </strong>
            {definition}
          </p>
        </li>
      ))}
    </ul>
  );
}
