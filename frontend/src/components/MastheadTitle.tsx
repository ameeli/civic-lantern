import { SITE_NAME } from "@/app/siteName";

export default function MastheadTitle() {
  return (
    // One line at any width: the title is ~10x its font size wide, capped at text-3xl.
    <h1 className="text-masthead text-3xl text-[length:min(1.875rem,10cqw)] whitespace-nowrap">
      {SITE_NAME}
    </h1>
  );
}
