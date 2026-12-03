import { INSTITUTE } from '../data/instituteData';

// Logo shows just the short brand word ("Digitrum"); the link is named after the full academy
const BRAND = INSTITUTE.shortName;

export default function Logo({ className = '' }) {
  return (
    <a
      href="#home"
      aria-label={INSTITUTE.name}
      className={`flex h-12 items-center gap-2.5 rounded-full pl-1.5 pr-5 ${className}`}
    >
      <span
        aria-hidden="true"
        className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-blue-500 to-blue-700 font-display text-lg font-bold text-white shadow-md shadow-blue-600/30"
      >
        {BRAND.charAt(0)}
      </span>
      <span
        aria-hidden="true"
        className="font-display text-[1.4rem] font-bold leading-none tracking-tight text-slate-900"
      >
        {BRAND}
        <span className="text-blue-600">.</span>
      </span>
    </a>
  );
}
