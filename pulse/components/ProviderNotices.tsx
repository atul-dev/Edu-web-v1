import { AlertTriangle, Info, RotateCw } from "lucide-react";
import type { ProviderStatus } from "@/lib/types/search";

interface ProviderNoticesProps {
  providers: ProviderStatus[];
  aiNote: string | null;
  onRetry: () => void;
}

/** Honest reporting of unavailable providers and degraded processing. */
export function ProviderNotices({ providers, aiNote, onRetry }: ProviderNoticesProps) {
  const failed = providers.filter((p) => p.state === "error" || p.state === "timeout");
  const unconfigured = providers.filter((p) => p.state === "unconfigured");
  if (failed.length === 0 && unconfigured.length === 0 && !aiNote) return null;

  return (
    <div className="space-y-2" data-testid="provider-notices">
      {failed.length > 0 && (
        <div role="status" className="flex flex-col gap-3 rounded-xl bg-warn-bg px-4 py-3 text-sm text-warn-text sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2.5">
            <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0" />
            <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
              {failed.map((p) => (
                <p key={p.source}>
                  <span className="font-semibold">{p.label} unavailable:</span> {p.message ?? "The provider could not return results."}
                </p>
              ))}
              <p className="opacity-80">Results from the other sources are shown below.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 self-start rounded-full border border-current/30 px-3.5 font-medium hover:bg-current/10 sm:self-center"
          >
            <RotateCw aria-hidden className="size-3.5" /> Retry
          </button>
        </div>
      )}
      {unconfigured.length > 0 && (
        <div className="flex gap-2.5 rounded-xl border border-line px-4 py-3 text-sm text-muted">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
            {unconfigured.map((p) => (
              <p key={p.source}>{p.message}</p>
            ))}
          </div>
        </div>
      )}
      {aiNote && (
        <div className="flex gap-2.5 rounded-xl border border-line px-4 py-3 text-sm text-muted">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
          <p className="min-w-0 [overflow-wrap:anywhere]">{aiNote}</p>
        </div>
      )}
    </div>
  );
}
