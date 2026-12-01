/*
Indeterminate loading bar in the masthead's ink: a faint rule with a press-ink
stroke rolling along it. Under prefers-reduced-motion the stroke fills the rule
and fades in place instead. Decorative; callers announce the loading state.
 */
export default function InkLoadingBar({
  className = "",
}: {
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`block overflow-hidden rounded-full bg-ink/15 ${className}`}
    >
      <span className="block h-full w-2/5 rounded-full bg-ink ink-press animate-ink-roll motion-reduce:w-full motion-reduce:animate-ink-fade" />
    </span>
  );
}
