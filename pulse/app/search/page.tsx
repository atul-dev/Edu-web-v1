import type { Metadata } from "next";
import { Suspense } from "react";
import { SearchView } from "@/components/SearchView";
import { LoadingSkeleton } from "@/components/LoadingSkeleton";

export const metadata: Metadata = { title: "Search" };

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <main id="main" className="mx-auto w-full max-w-3xl px-4 py-24 sm:px-6">
          <LoadingSkeleton count={3} />
        </main>
      }
    >
      <SearchView />
    </Suspense>
  );
}
