import Link from "next/link";
import { SearchX } from "lucide-react";
import { searchHref } from "@/lib/search-href";

interface EmptyStateProps {
  topic: string;
  extendedWindow: boolean;
  /** Message override for source-specific empty tabs. */
  title?: string;
}

function broaderTopic(topic: string): string | null {
  const words = topic.trim().split(/\s+/);
  return words.length > 1 ? words.slice(0, Math.max(1, words.length - 1)).join(" ") : null;
}

export function EmptyState({ topic, extendedWindow, title }: EmptyStateProps) {
  const broader = broaderTopic(topic);
  return (
    <div data-testid="empty-state" className="flex flex-col items-center rounded-2xl border border-dashed border-line-strong px-6 py-12 text-center">
      <SearchX aria-hidden className="mb-3 size-7 text-muted" />
      <p className="text-base font-medium text-ink">{title ?? "No meaningful discussions found for this topic."}</p>
      <ul className="mt-4 flex flex-col items-center gap-2 text-sm text-muted">
        <li>
          {broader ? (
            <>
              Try broader keywords, e.g.{" "}
              <Link className="font-medium text-accent underline-offset-2 hover:underline" href={searchHref(broader, extendedWindow)}>
                {broader}
              </Link>
            </>
          ) : (
            "Try broader or alternative keywords."
          )}
        </li>
        <li>
          <Link className="font-medium text-accent underline-offset-2 hover:underline" href="/">
            Try another topic
          </Link>
        </li>
        {!extendedWindow && (
          <li>
            <Link className="font-medium text-accent underline-offset-2 hover:underline" href={searchHref(topic, true)}>
              Search the past 7 days
            </Link>
          </li>
        )}
      </ul>
    </div>
  );
}
