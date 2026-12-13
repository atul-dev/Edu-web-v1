"use client";

import { useCallback, useEffect, useReducer, useState } from "react";
import type {
  NormalizedResult,
  ProviderStatus,
  SearchResponse,
  SearchStreamEvent,
  SourceId,
  TopicExpansion,
} from "@/lib/types/search";

export type SearchPhase = "loading" | "done" | "error";

export interface SearchState {
  phase: SearchPhase;
  statusMessage: string;
  expansion: TopicExpansion | null;
  providers: Partial<Record<SourceId, ProviderStatus>>;
  /** Unprocessed results shown while AI processing runs. */
  preview: NormalizedResult[];
  response: SearchResponse | null;
  error: string | null;
}

const initialState: SearchState = {
  phase: "loading",
  statusMessage: "Understanding your topic...",
  expansion: null,
  providers: {},
  preview: [],
  response: null,
  error: null,
};

type Action = { type: "reset" } | { type: "event"; event: SearchStreamEvent } | { type: "fail"; message: string };

export function searchReducer(state: SearchState, action: Action): SearchState {
  if (action.type === "reset") return initialState;
  if (action.type === "fail") return { ...state, phase: "error", error: action.message };
  const e = action.event;
  switch (e.type) {
    case "status":
      return e.stage === "done" ? state : { ...state, statusMessage: e.message };
    case "expansion":
      return { ...state, expansion: e.expansion };
    case "provider":
      return {
        ...state,
        providers: { ...state.providers, [e.status.source]: e.status },
        preview: [...state.preview.filter((r) => r.source !== e.status.source), ...e.results],
      };
    case "final":
      return {
        ...state,
        phase: "done",
        response: e.response,
        expansion: e.response.expansion,
        providers: Object.fromEntries(e.response.providers.map((p) => [p.source, p])),
        error: null,
      };
    case "error":
      return { ...state, phase: "error", error: e.message };
  }
}

const CLIENT_TIMEOUT_MS = 150_000;

/** Parses an NDJSON stream into events. Exported for tests. */
export async function* readNdjson(body: ReadableStream<Uint8Array>): AsyncGenerator<SearchStreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (value) buffer += decoder.decode(value, { stream: !done });
    let nl: number;
    while ((nl = buffer.indexOf("\n")) !== -1) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line) yield JSON.parse(line) as SearchStreamEvent;
    }
    if (done) break;
  }
  if (buffer.trim()) yield JSON.parse(buffer.trim()) as SearchStreamEvent;
}

interface RunKey {
  topic: string;
  extendedWindow: boolean;
  refresh: boolean;
  nonce: number;
}

export function useSearchStream(topic: string, extendedWindow: boolean) {
  const [state, dispatch] = useReducer(searchReducer, initialState);
  const [run, setRun] = useState<RunKey>({ topic, extendedWindow, refresh: false, nonce: 0 });

  // Start a new run when the topic or window changes (state adjustment during render).
  if (run.topic !== topic || run.extendedWindow !== extendedWindow) {
    setRun({ topic, extendedWindow, refresh: false, nonce: run.nonce + 1 });
  }

  useEffect(() => {
    if (!run.topic) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(new DOMException("timeout", "TimeoutError")), CLIENT_TIMEOUT_MS);
    dispatch({ type: "reset" });

    (async () => {
      try {
        const res = await fetch(run.refresh ? "/api/search/refresh" : "/api/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ topic: run.topic, extendedWindow: run.extendedWindow }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          const data = (await res.json().catch(() => null)) as { error?: string } | null;
          dispatch({ type: "fail", message: data?.error ?? `Search failed (HTTP ${res.status}).` });
          return;
        }
        let gotFinal = false;
        for await (const event of readNdjson(res.body)) {
          if (event.type === "final" || event.type === "error") gotFinal = true;
          dispatch({ type: "event", event });
        }
        if (!gotFinal) dispatch({ type: "fail", message: "The search ended unexpectedly. Please try again." });
      } catch (err) {
        if (controller.signal.aborted) {
          if (controller.signal.reason instanceof DOMException && controller.signal.reason.name === "TimeoutError") {
            dispatch({ type: "fail", message: "The search took too long. Please try again." });
          }
          return;
        }
        dispatch({
          type: "fail",
          message: err instanceof SyntaxError ? "Received an unreadable response from the server." : "Network error. Check your connection and try again.",
        });
      } finally {
        clearTimeout(timeout);
      }
    })();

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [run]);

  const refresh = useCallback(() => {
    setRun((r) => ({ ...r, refresh: true, nonce: r.nonce + 1 }));
  }, []);

  return { state, refresh };
}
