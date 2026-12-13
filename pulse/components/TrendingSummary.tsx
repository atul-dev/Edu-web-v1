import { Sparkles } from "lucide-react";
import type { SearchResponse } from "@/lib/types/search";

export function TrendingSummary({ response }: { response: SearchResponse }) {
  const { trending, stats } = response;
  const seconds = (stats.durationMs / 1000).toFixed(1);
  return (
    <section
      aria-labelledby="trending-heading"
      data-testid="trending-summary"
      className="rounded-2xl border border-line bg-accent-soft/60 p-5 sm:p-6"
    >
      <div className="mb-3 flex items-center gap-2">
        <Sparkles aria-hidden className="size-4 text-accent" />
        <h2 id="trending-heading" className="font-serif text-2xl leading-none text-ink">
          What&apos;s trending
        </h2>
      </div>

      {trending.bullets.length > 0 ? (
        <ul className="space-y-2">
          {trending.bullets.map((b, i) => (
            <li key={i} className="flex gap-2.5 text-[15px] leading-relaxed text-ink">
              <span aria-hidden className="mt-[10px] size-1.5 shrink-0 rounded-full bg-accent" />
              <span>{b}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {(trending.insufficientEvidence || trending.method === "unavailable") && trending.note && (
        <p className={`text-sm text-muted ${trending.bullets.length ? "mt-3" : ""}`}>{trending.note}</p>
      )}

      <p className="mt-4 flex flex-col gap-y-1 text-xs text-muted sm:flex-row sm:flex-wrap sm:gap-x-3">
        <span>
          {stats.sourcesSucceeded} of {stats.sourcesAttempted || 0} source{stats.sourcesAttempted === 1 ? "" : "s"} searched successfully
        </span>
        <span aria-hidden className="hidden sm:inline">·</span>
        <span>{response.cached ? "Cached result" : `Completed in ${seconds}s`}</span>
        {trending.method === "ai" && (
          <>
            <span aria-hidden className="hidden sm:inline">·</span>
            <span>AI-generated from the results below</span>
          </>
        )}
      </p>
    </section>
  );
}
