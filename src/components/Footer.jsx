import { COURSES, INSTITUTE } from '../data/instituteData';
import { mapsOpenUrl } from '../data/locationData';
import { InstagramIcon, WhatsAppIcon } from './icons';

export default function Footer({ onDetails = () => {} }) {
  const waHref = `https://wa.me/${INSTITUTE.whatsappNumber}?text=${encodeURIComponent(
    INSTITUTE.whatsappDefaultMessage
  )}`;

  return (
    // pb-32 leaves room for the phone bottom bar; desktop has no bottom bar
    <footer className="border-t border-stone-200 bg-white px-5 pb-32 pt-10 text-center md:pb-10 md:pt-14 md:text-left">
      <div className="mx-auto max-w-5xl md:grid md:grid-cols-[1.3fr_1fr_1fr] md:gap-10">
        <div>
          <p className="font-display text-fluid-lg font-semibold text-slate-900">{INSTITUTE.name}</p>
          <p className="mt-1 text-fluid-xs text-stone-500">
            Computer, digital marketing &amp; AI courses in {INSTITUTE.city} · Small batches, big confidence
          </p>

          {/* Social links — both 44px+ tap targets */}
          <div className="mt-4 flex justify-center gap-3 md:justify-start">
            <a
              href={waHref}
              target="_blank"
              rel="noreferrer"
              aria-label="WhatsApp"
              className="tap-target grid h-11 w-11 place-items-center rounded-full bg-[#25D366]/10 text-[#1faa53] transition active:scale-95"
            >
              <WhatsAppIcon className="h-5 w-5" />
            </a>
            <a
              href={INSTITUTE.instagramUrl}
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram"
              className="tap-target grid h-11 w-11 place-items-center rounded-full bg-rose-50 text-rose-500 transition active:scale-95"
            >
              <InstagramIcon className="h-5 w-5" />
            </a>
          </div>
        </div>

        {/* Desktop-only columns: phones already have these in the page and contact sheet */}
        <nav aria-label="Courses" className="hidden md:block">
          <p className="text-sm font-bold text-slate-900">Courses</p>
          <ul className="mt-3 space-y-2">
            {COURSES.map((course) => (
              <li key={course.id}>
                <button
                  onClick={() => onDetails(course)}
                  className="text-left text-sm text-stone-500 transition hover:text-blue-700"
                >
                  {course.title}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <div className="hidden md:block">
          <p className="text-sm font-bold text-slate-900">Visit or call</p>
          <a
            href={mapsOpenUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-3 block text-sm leading-relaxed text-stone-500 transition hover:text-blue-700"
          >
            {INSTITUTE.address}
          </a>
          <a
            href={`tel:${INSTITUTE.phoneE164}`}
            className="mt-3 block text-sm font-bold text-slate-700 transition hover:text-blue-700"
          >
            {INSTITUTE.phoneDisplay}
          </a>
          <ul className="mt-3 space-y-1">
            {INSTITUTE.hours.map((h) => (
              <li key={h.day} className="text-sm text-stone-500">
                {h.day}: <span className="font-semibold text-slate-700">{h.time}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <p className="mx-auto mt-5 max-w-5xl text-fluid-xs text-stone-500 md:mt-10 md:border-t md:border-stone-200 md:pt-6">
        © {new Date().getFullYear()} {INSTITUTE.name} · All rights reserved
      </p>
    </footer>
  );
}
