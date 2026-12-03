import SectionHeading from './SectionHeading';
import LocationMap from './LocationMap';
import { mapsOpenUrl } from '../data/locationData';
import { FEATURES, INSTITUTE } from '../data/instituteData';
import { CheckIcon, ClockIcon, InstagramIcon, MapPinIcon } from './icons';

export default function AboutSection({ onContact }) {
  return (
    <section id="about" className="mx-auto max-w-md px-5 py-14 md:max-w-5xl">
      <div className="grid items-start gap-8 md:grid-cols-2 md:gap-10">
        {/* Why us */}
        <div>
          <SectionHeading
            eyebrow={`Why ${INSTITUTE.shortName}`}
            title="A calm place to learn"
            subtitle="We keep batches small and teaching practical — so every student gets real attention."
          />
          <ul className="space-y-3">
            {FEATURES.map((feature) => (
              <li key={feature} className="flex items-center gap-3 text-fluid-sm text-slate-700">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-600">
                  <CheckIcon className="h-4 w-4" />
                </span>
                {feature}
              </li>
            ))}
          </ul>
        </div>

        {/* Visit-us card */}
        <div className="space-y-5 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
          <h3 className="font-display text-fluid-base font-semibold text-slate-900">Visit us</h3>

          <div className="flex gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-600">
              <MapPinIcon className="h-5 w-5" />
            </span>
            <div>
              <p className="text-fluid-sm font-bold text-slate-800">Address</p>
              <a
                href={mapsOpenUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-0.5 block text-fluid-xs leading-relaxed text-stone-500 underline decoration-stone-300 underline-offset-2 transition hover:text-blue-700"
              >
                {INSTITUTE.address}
              </a>
            </div>
          </div>

          <LocationMap />

          <div className="flex gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-600">
              <ClockIcon className="h-5 w-5" />
            </span>
            <div className="flex-1">
              <p className="text-fluid-sm font-bold text-slate-800">Timings</p>
              <ul className="mt-0.5 space-y-1">
                {INSTITUTE.hours.map((h) => (
                  <li
                    key={h.day}
                    className="flex items-center justify-between gap-4 text-fluid-xs text-stone-500"
                  >
                    <span>{h.day}</span>
                    <span className="font-semibold text-slate-700">{h.time}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <a
            href={INSTITUTE.instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="tap-target -mx-1 flex min-h-[44px] items-center gap-3 rounded-xl px-1 transition hover:bg-stone-50"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-purple-600 text-white">
              <InstagramIcon className="h-5 w-5" />
            </span>
            <span>
              <span className="block text-fluid-sm font-bold text-slate-800">Instagram</span>
              <span className="block text-fluid-xs text-stone-500">
                {INSTITUTE.instagramHandle}
              </span>
            </span>
          </a>
        </div>
      </div>

      {/* Free demo CTA */}
      <div className="mt-10 rounded-3xl bg-gradient-to-br from-sky-50 via-blue-50 to-stone-50 p-6 text-center ring-1 ring-blue-100">
        <h3 className="font-display text-fluid-lg font-semibold text-slate-900">
          Not sure which course fits you?
        </h3>
        <p className="mt-1 text-fluid-xs text-stone-600">
          Take a free demo class — no pressure, just learning.
        </p>
        <button
          onClick={onContact}
          className="tap-target mx-auto mt-4 flex h-12 items-center justify-center rounded-2xl bg-blue-600 px-6 text-fluid-sm font-bold text-white shadow-lg shadow-blue-600/15 transition hover:bg-blue-700 active:scale-[0.97]"
        >
          Book a free demo
        </button>
      </div>
    </section>
  );
}