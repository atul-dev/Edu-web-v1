import type { Metadata } from "next";
import { Suspense } from "react";
import { TrendingView } from "@/components/TrendingView";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";

export const metadata: Metadata = {
  title: "Trending now",
  description: "Trending and viral videos on YouTube, TikTok, Instagram and Facebook, with their numbers.",
};

export default function TrendingPage() {
  return (
    <Suspense
      fallback={
        <main id="main" className="mx-auto w-full max-w-3xl px-4 py-24 sm:px-6">
          <LoadingSkeleton count={3} />
        </main>
      }
    >
      <TrendingView />
    </Suspense>
  );
}
