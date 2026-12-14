import "server-only";
import { InstagramSearchProvider } from "./instagram-provider";
import { WebSearchProvider } from "./web-provider";
import { XSearchProvider } from "./x-provider";
import { FacebookSearchProvider, TikTokSearchProvider, YouTubeSearchProvider } from "./platform-providers";
import type { SearchProvider } from "./types";

/** Registry of search sources. Add new providers here. */
export function getProviders(): SearchProvider[] {
  return [
    new XSearchProvider(),
    new InstagramSearchProvider(),
    new TikTokSearchProvider(),
    new YouTubeSearchProvider(),
    new FacebookSearchProvider(),
    new WebSearchProvider(),
  ];
}
