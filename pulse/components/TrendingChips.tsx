import Link from "next/link";
import { getSuggestedTopics } from "@/lib/trending/suggestions";
import { searchHref } from "@/lib/search-href";

/** Curated topic suggestions (static; deliberately not labelled as live trends). */
export function TrendingChips() {
  const topics = getSuggestedTopics();
  return (
    <nav aria-label="Suggested topics" className="flex flex-col items-center gap-3">
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-muted">Try a topic</p>
      <ul className="flex flex-wrap justify-center gap-2">
        {topics.map((t) => (
          <li key={t.query}>
            <Link
              href={searchHref(t.query)}
              className="inline-flex h-10 items-center rounded-full border border-line bg-surface px-4 text-sm text-ink transition-colors hover:border-line-strong hover:bg-surface-2"
            >
              {t.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
