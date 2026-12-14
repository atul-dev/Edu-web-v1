import { Logo } from "@/components/Logo";
import { SearchBar } from "@/components/SearchBar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { TrendingChips } from "@/components/TrendingChips";
import { TrendingNav } from "@/components/TrendingNav";

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex justify-end px-4 py-4 sm:px-6">
        <ThemeToggle />
      </header>
      <main id="main" className="flex flex-1 flex-col items-center justify-center px-4 pb-24 sm:px-6">
        <div className="flex w-full max-w-2xl flex-col items-center gap-8">
          <div className="flex flex-col items-center gap-3 text-center">
            <h1 className="sr-only">Pulse</h1>
            <Logo />
            <p className="text-base text-muted sm:text-lg">See what the internet is talking about.</p>
          </div>
          <SearchBar size="hero" autoFocus />
          <TrendingNav className="max-w-full flex-col sm:flex-row" />
          <TrendingChips />
        </div>
      </main>
      <footer className="px-4 pb-6 text-center text-xs text-muted sm:px-6">
        Searches X, YouTube, TikTok, Instagram, Facebook and the web. Numbers come only from official APIs; web-index results show none. Summaries are AI-generated — open the original sources to verify.
      </footer>
    </div>
  );
}
