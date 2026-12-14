/**
 * Topic suggestions shown under the homepage search bar.
 *
 * These are curated, static suggestions — NOT live trending data — and the UI
 * labels them as suggestions. A future live implementation only needs to
 * provide another TopicSuggestionSource (e.g. derived from aggregated search
 * results) and swap it in where getSuggestedTopics() is called.
 */
export interface TopicSuggestion {
  label: string;
  query: string;
}

export interface TopicSuggestionSource {
  readonly kind: "curated" | "live";
  getTopics(): TopicSuggestion[];
}

export const curatedSuggestions: TopicSuggestionSource = {
  kind: "curated",
  getTopics: () => [
    { label: "AI Agents", query: "AI agents" },
    { label: "Technology", query: "Technology" },
    { label: "Cricket", query: "Cricket" },
    { label: "Bollywood", query: "Bollywood" },
    { label: "Gaming", query: "Gaming" },
    { label: "Fashion", query: "Fashion" },
  ],
};

export function getSuggestedTopics(source: TopicSuggestionSource = curatedSuggestions): TopicSuggestion[] {
  return source.getTopics().slice(0, 6);
}
