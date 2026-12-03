// The dashboard headline, as the phrases page.tsx stacks one per line on narrow
// screens. The page's per-line cqi sizes are tuned to this wording, so
// rewording means re-measuring them.
export const HEADLINE_PHRASES = [
  "Grassroots Fundraising",
  "vs. Megadonor Spending:",
  "Which One Funds Your Candidate?",
] as const;

// The full sentence, as the headline's accessible name reads.
export const HEADLINE = HEADLINE_PHRASES.join(" ");
