import Link from "next/link";
import { Flame } from "lucide-react";
import { TRENDING_PLATFORMS, TRENDING_PLATFORM_LABELS, type TrendingPlatform } from "@/lib/types/trending";
import { trendingHref } from "@/lib/trending-href";
import { SourceIcon } from "./SourceIcon";

/**
 * "Trending now" bar: one link per platform feed. On /trending the active
 * platform is marked with aria-current.
 */
export function TrendingNav({
  active,
  region,
  className = "",
}: {
  active?: TrendingPlatform;
  region?: string;
  className?: string;
}) {
  return (
    <nav aria-label="Trending now" className={`flex min-w-0 items-center gap-2 ${className}`} data-testid="trending-nav">
      <span className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-semibold text-ink">
        <Flame aria-hidden className="size-4 text-accent" />
        <span className="whitespace-nowrap">Trending now</span>
      </span>
      <ul className="scrollbar-none relative flex min-w-0 max-w-full gap-1.5 overflow-x-auto">
        {TRENDING_PLATFORMS.map((p) => {
          const current = p === active;
          return (
            <li key={p} className="shrink-0">
              <Link
                href={trendingHref(p, region)}
                aria-current={current ? "page" : undefined}
                data-testid={`trending-link-${p}`}
                className={`inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors ${
                  current
                    ? "border-ink bg-ink text-bg"
                    : "border-line bg-surface text-ink hover:border-line-strong hover:bg-surface-2"
                }`}
              >
                <SourceIcon source={p} className="size-3.5" />
                {TRENDING_PLATFORM_LABELS[p]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
