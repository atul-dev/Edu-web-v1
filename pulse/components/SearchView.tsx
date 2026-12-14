"use client";

import { useId, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useSearchStream } from "@/hooks/useSearchStream";
import { useNow } from "@/hooks/useNow";
import type { NormalizedResult, SearchResult, SourceId } from "@/lib/types/search";
import { SOURCE_LABELS } from "@/lib/types/search";
import { WINDOW_LABELS } from "@/lib/utils/time";
import { Logo } from "./Logo";
import { SearchBar } from "./SearchBar";
import { ThemeToggle } from "./ThemeToggle";
import { ResultCard } from "./ResultCard";
import { SourceTabs, type TabId } from "./SourceTabs";
import { TrendingSummary } from "./TrendingSummary";
import { LoadingSkeleton, SummarySkeleton } from "./LoadingSkeleton";
import { EmptyState } from "./EmptyState";
import { ProviderNotices } from "./ProviderNotices";
import { TrendingNav } from "./TrendingNav";

type AnyResult = NormalizedResult | SearchResult;

function countBySource(results: AnyResult[]): Record<TabId, number> {
  const counts: Record<TabId, number> = { all: results.length, x: 0, instagram: 0, tiktok: 0, youtube: 0, facebook: 0, web: 0 };
  for (const r of results) counts[r.source]++;
  return counts;
}

export function SearchView() {
  const params = useSearchParams();
  const topic = (params.get("q") ?? "").trim().slice(0, 100);
  const extendedWindow = params.get("window") === "7d";
  const [tab, setTab] = useState<TabId>("all");
  const panelId = useId();
  const nowMs = useNow();

  const { state, refresh } = useSearchStream(topic, extendedWindow);
  const { response, phase } = state;
  const now = useMemo(
    () => new Date(nowMs ?? (response ? Date.parse(response.generatedAt) : 0)),
    [nowMs, response],
  );

  const results: AnyResult[] = response ? response.results : state.preview;
  const counts = useMemo(() => countBySource(results), [results]);
  const visible = tab === "all" ? results : results.filter((r) => r.source === tab);
  const providers = response ? response.providers : Object.values(state.providers).filter((p) => !!p);
  const selectedProvider = tab === "all" ? undefined : providers.find((p) => p.source === tab);
  const loading = phase === "loading";

  if (!topic) {
    return (
      <Shell topic="">
        <EmptyState topic="" extendedWindow={false} title="Enter a topic to see what people are discussing." />
      </Shell>
    );
  }

  return (
    <Shell topic={topic}>
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
          <span className="sr-only">Results for </span>
          <span className="font-serif text-3xl font-normal sm:text-4xl">{topic}</span>
        </h1>
        {state.expansion && state.expansion.queries.length > 1 && (
          <p className="text-[13px] text-muted">
            Also searched: {state.expansion.queries.slice(1).join(" · ")}
            {state.expansion.hashtags.length > 0 && ` · ${state.expansion.hashtags.slice(0, 4).join(" ")}`}
          </p>
        )}
        {extendedWindow && <p className="text-[13px] text-muted">Showing the {WINDOW_LABELS["7d"]}.</p>}
      </div>

      <p aria-live="polite" role="status" className={loading ? "flex min-h-6 items-center gap-2 text-sm text-muted" : "sr-only"} data-testid="search-status">
        {loading ? (
          <>
            <Loader2 aria-hidden className="size-4 animate-spin text-accent" />
            {state.statusMessage}
          </>
        ) : phase === "done" ? (
          <span className="sr-only">Search complete. {response?.results.length ?? 0} results.</span>
        ) : null}
      </p>

      {phase === "error" && (
        <div role="alert" className="rounded-2xl border border-line bg-surface p-6 text-center" data-testid="search-error">
          <p className="font-medium text-ink">{state.error}</p>
          <button
            type="button"
            onClick={refresh}
            className="mt-4 inline-flex h-10 items-center rounded-full bg-ink px-5 text-sm font-medium text-bg hover:opacity-90"
          >
            Try again
          </button>
        </div>
      )}

      {response ? <TrendingSummary response={response} /> : loading ? <SummarySkeleton /> : null}

      {providers.length > 0 && (
        <ProviderNotices providers={providers} aiNote={response?.aiNote ?? null} onRetry={refresh} />
      )}

      {phase !== "error" && (
        <section aria-label="Results" className="space-y-4">
          <SourceTabs active={tab} onChange={setTab} counts={counts} providers={state.providers} panelId={panelId} />

          <div id={panelId} role="tabpanel" aria-labelledby={`tab-${tab}`} className="space-y-3" data-testid="results-panel">
            {selectedProvider && selectedProvider.notes.length > 0 && (
              <ul className="space-y-1 text-[13px] text-muted">
                {selectedProvider.notes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            )}
            {loading && results.length > 0 && (
              <p className="text-[13px] text-muted">Early results — removing duplicates and ranking…</p>
            )}

            {visible.map((r) => (
              <ResultCard key={r.id} result={r} now={now} />
            ))}

            {loading && visible.length === 0 && <LoadingSkeleton count={4} />}
            {loading && visible.length > 0 && <LoadingSkeleton count={1} />}

            {!loading && visible.length === 0 && (
              <SourceEmpty tab={tab} topic={topic} extendedWindow={extendedWindow} providers={providers} />
            )}
          </div>
        </section>
      )}
    </Shell>
  );
}

function SourceEmpty({
  tab,
  topic,
  extendedWindow,
  providers,
}: {
  tab: TabId;
  topic: string;
  extendedWindow: boolean;
  providers: { source: SourceId; state: string; message: string | null; label: string }[];
}) {
  if (tab !== "all") {
    const p = providers.find((x) => x.source === tab);
    if (p && (p.state === "error" || p.state === "timeout" || p.state === "unconfigured")) {
      return (
        <div data-testid="source-unavailable" className="rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center text-sm text-muted">
          <p className="font-medium text-ink">{SOURCE_LABELS[tab]} is unavailable for this search.</p>
          {p.message && <p className="mt-1">{p.message}</p>}
        </div>
      );
    }
    return <EmptyState topic={topic} extendedWindow={extendedWindow} title={`No ${SOURCE_LABELS[tab]} results for this topic.`} />;
  }
  if (providers.length > 0 && providers.every((p) => p.state === "unconfigured")) {
    return (
      <div data-testid="no-providers" className="rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center text-sm text-muted">
        <p className="font-medium text-ink">No search sources are configured on this server.</p>
        <p className="mt-1">Add XAI_API_KEY, TAVILY_API_KEY and/or YOUTUBE_API_KEY to the server environment (see the README) to enable live search.</p>
      </div>
    );
  }
  const attempted = providers.filter((p) => p.state !== "unconfigured");
  if (attempted.length > 0 && attempted.every((p) => p.state === "error" || p.state === "timeout")) {
    return (
      <div data-testid="all-failed" className="rounded-2xl border border-dashed border-line-strong px-6 py-10 text-center text-sm text-muted">
        <p className="font-medium text-ink">None of the search sources could return results right now.</p>
        <p className="mt-1">See the details above and use Retry, or try again in a few minutes.</p>
      </div>
    );
  }
  return <EmptyState topic={topic} extendedWindow={extendedWindow} />;
}

function Shell({ topic, children }: { topic: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3 sm:gap-4 sm:px-6">
          <div className="hidden sm:block">
            <Logo size="sm" />
          </div>
          <div className="min-w-0 flex-1">
            <SearchBar key={topic} initialValue={topic} size="compact" />
          </div>
          <ThemeToggle />
        </div>
        <div className="mx-auto max-w-3xl px-4 pb-2.5 sm:px-6">
          <TrendingNav />
        </div>
      </header>
      <main id="main" className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
