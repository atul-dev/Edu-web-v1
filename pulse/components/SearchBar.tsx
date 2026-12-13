"use client";

import { ArrowRight, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useRef, useState, type FormEvent } from "react";
import { searchHref } from "@/lib/search-href";

const MAX_LENGTH = 100;

interface SearchBarProps {
  initialValue?: string;
  size?: "hero" | "compact";
  autoFocus?: boolean;
}

export function SearchBar({ initialValue = "", size = "hero", autoFocus = false }: SearchBarProps) {
  const router = useRouter();
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const errorId = useId();
  const hero = size === "hero";

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const topic = value.trim();
    if (!topic) {
      setError("Enter a topic to search.");
      inputRef.current?.focus();
      return;
    }
    setError(null);
    router.push(searchHref(topic));
  }

  return (
    <form role="search" onSubmit={onSubmit} className="w-full" noValidate>
      <div
        className={`group flex w-full items-center gap-2 rounded-2xl border border-line bg-surface shadow-soft transition-colors focus-within:border-accent/50 focus-within:ring-4 focus-within:ring-accent/10 ${hero ? "h-14 pl-4 pr-2 sm:h-16 sm:pl-5" : "h-12 pl-3.5 pr-1.5"}`}
      >
        <Search aria-hidden className={`shrink-0 text-muted ${hero ? "size-5" : "size-[18px]"}`} />
        <label htmlFor="pulse-search" className="sr-only">
          Search a topic
        </label>
        <input
          ref={inputRef}
          id="pulse-search"
          name="q"
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          maxLength={MAX_LENGTH}
          autoFocus={autoFocus}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape" && value) {
              e.preventDefault();
              setValue("");
            }
          }}
          placeholder="Search anything happening right now..."
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`min-w-0 flex-1 bg-transparent text-ink placeholder:text-muted/80 focus:outline-none focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden ${hero ? "text-base sm:text-lg" : "text-[15px]"}`}
        />
        {value && (
          <button
            type="button"
            onClick={() => {
              setValue("");
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2 hover:text-ink"
          >
            <X aria-hidden className="size-4" />
          </button>
        )}
        <button
          type="submit"
          className={`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-ink font-medium text-bg transition-opacity hover:opacity-90 ${hero ? "h-11 px-4 sm:h-12 sm:px-5" : "h-9 px-3 text-sm"}`}
        >
          <span className={hero ? "hidden sm:inline" : "sr-only sm:not-sr-only"}>Search</span>
          <ArrowRight aria-hidden className="size-4" />
          {hero && <span className="sr-only sm:hidden">Search</span>}
        </button>
      </div>
      {error && (
        <p id={errorId} role="alert" className="mt-2 px-1 text-sm text-accent">
          {error}
        </p>
      )}
    </form>
  );
}
