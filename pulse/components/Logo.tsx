import Link from "next/link";

export function Logo({ size = "lg" }: { size?: "lg" | "sm" }) {
  const big = size === "lg";
  return (
    <Link
      href="/"
      aria-label="Pulse home"
      className={`inline-flex items-baseline gap-1.5 font-serif leading-none tracking-tight text-ink ${big ? "text-6xl sm:text-7xl" : "text-3xl"}`}
    >
      <span>Pulse</span>
      <span aria-hidden="true" className={`relative inline-block rounded-full bg-accent ${big ? "size-2.5" : "size-1.5"}`}>
        <span className="beat absolute inset-0 rounded-full bg-accent" />
      </span>
    </Link>
  );
}
