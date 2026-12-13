/** Builds the URL of the results page for a topic. Safe on server and client. */
export function searchHref(topic: string, extendedWindow = false): string {
  const params = new URLSearchParams({ q: topic.trim() });
  if (extendedWindow) params.set("window", "7d");
  return `/search?${params.toString()}`;
}
