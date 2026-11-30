import SkeletonImage from './SkeletonImage';
import { INSTITUTE } from '../data/instituteData';
import { ArrowRightIcon } from './icons';


// Served at several widths so phones get a light file and big/retina screens stay sharp.
const HERO_BASE =
  'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&q=80';
const HERO_IMG = `${HERO_BASE}&w=1600`;
const HERO_SRCSET = [640, 1080, 1600, 2400].map((w) => `${HERO_BASE}&w=${w} ${w}w`).join(', ');

// "Digitrum Institute" → big "Digitrum" + small "INSTITUTE" underneath
const [BRAND_WORD, ...BRAND_REST] = INSTITUTE.name.split(' ');
const BRAND_SUFFIX = BRAND_REST.join(' ');

export default function Hero({ onContact }) {
  return (
    <section id="home" className="relative">
      {/* Background with skeleton loading */}
      {/* Wrapper owns the absolute positioning: SkeletonImage adds its own
          `relative`, which overrode `absolute` and left the image in-flow on mobile */}
      <div className="absolute inset-0">
        <SkeletonImage
          eager
          src={HERO_IMG}
          srcSet={HERO_SRCSET}
          sizes="100vw"
          alt="Students learning together at Digitrum Institute"
          emoji="🎓"
          className="h-full w-full"
        />
      </div>
      {/* Photo stays clear at the top, fades to the page colour behind the text */}
      <div
        className="absolute inset-0 bg-gradient-to-b from-transparent from-15% via-white/75 via-55% to-stone-50 to-90%"
        aria-hidden="true"
      />
      {/* Light fade behind the brand row so the name stays readable */}
      <div
        className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-white/80 to-transparent"
        aria-hidden="true"
      />

      {/* Brand row */}
      <div className="absolute inset-x-0 top-0 pt-safe">
        <div className="mx-auto flex max-w-md items-center justify-between px-5 py-4">
          {/* Logo lockup: monogram tile + two-line wordmark on a frosted pill */}
          <a
            href="#home"
            aria-label={INSTITUTE.name}
            className="flex items-center gap-2.5 rounded-2xl bg-white/85 py-1.5 pl-1.5 pr-4 shadow-sm ring-1 ring-white/60 backdrop-blur"
          >
            <span
              aria-hidden="true"
              className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 font-display text-xl font-bold text-white shadow-md shadow-blue-600/30"
            >
              {BRAND_WORD.charAt(0)}
            </span>
            <span aria-hidden="true" className="flex flex-col leading-none">
              <span className="font-display text-xl font-bold tracking-tight text-slate-900">
                {BRAND_WORD}
              </span>
              {BRAND_SUFFIX && (
                <span className="mt-1 text-[0.62rem] font-extrabold uppercase tracking-[0.28em] text-blue-600">
                  {BRAND_SUFFIX}
                </span>
              )}
            </span>
          </a>
          <button
            onClick={onContact}
            className="tap-target flex h-11 items-center rounded-full border border-blue-200 bg-white/80 px-4 text-fluid-xs font-bold text-blue-700 backdrop-blur transition active:scale-95"
          >
            Enquire
          </button>
        </div>
      </div>

      {/* Hero content */}
      <div className="relative mx-auto flex min-h-[100svh] max-w-md flex-col justify-end px-5 pb-14 pt-safe">
        <span className="inline-flex w-fit items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-fluid-xs font-semibold text-blue-700">
          <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
          Admissions open · New batch starts Monday
        </span>

        <h1 className="mt-4 font-display text-fluid-3xl font-semibold tracking-tight text-slate-900">
          Learn calmly.
          <br />
          Grow confidently.
        </h1>

        <p className="mt-3 max-w-sm text-fluid-base text-stone-600">
          Small-batch computer & art classes — patient teaching, practical skills, and a
          quiet space that helps you focus.
        </p>

        {/* Blue primary action */}
        <div className="mt-6 grid grid-cols-2 gap-3">
          <button
            onClick={onContact}
            className="tap-target flex h-12 items-center justify-center rounded-2xl bg-blue-600 text-fluid-sm font-bold text-white shadow-lg shadow-blue-600/15 transition hover:bg-blue-700 active:scale-[0.97]"
          >
            Enquire / Join now
          </button>
          <a
            href="#courses"
            className="tap-target flex h-12 items-center justify-center gap-2 rounded-2xl border border-stone-300 bg-white text-fluid-sm font-bold text-slate-700 transition active:scale-[0.97]"
          >
            See courses
            <ArrowRightIcon className="h-4 w-4" />
          </a>
        </div>
      </div>
    </section>
  );
}