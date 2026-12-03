import BottomSheet from './BottomSheet';
import { INSTITUTE } from '../data/instituteData';
import { ClockIcon, CloseIcon, InstagramIcon, PhoneIcon, WhatsAppIcon } from './icons';

export default function ContactSheet({ open, course, onClose }) {
  // If the user tapped "Join now" on a course, prefill that course name
  const waMessage = course
    ? `Hi ${INSTITUTE.shortName}! I'd like to join the "${course}" course. Please share the details.`
    : INSTITUTE.whatsappDefaultMessage;
  const waHref = `https://wa.me/${INSTITUTE.whatsappNumber}?text=${encodeURIComponent(waMessage)}`;

  return (
    <BottomSheet open={open} onClose={onClose} label="Contact options">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="font-display text-fluid-lg font-semibold text-slate-900">
            Get in touch
          </h2>
          <p className="mt-1 text-fluid-xs text-stone-500">
            {course ? (
              <>
                Enquiring about{' '}
                <span className="font-bold text-slate-800">{course}</span>
              </>
            ) : (
              'We reply within minutes during working hours.'
            )}
          </p>
        </div>
        <button
          onClick={onClose}
          aria-label="Close contact sheet"
          className="tap-target grid h-11 w-11 shrink-0 place-items-center rounded-full bg-stone-100 text-slate-600 transition active:scale-95"
        >
          <CloseIcon className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-5 space-y-3">
        {/* WhatsApp — green icon, opens chat */}
        <a
          href={waHref}
          target="_blank"
          rel="noreferrer"
          className="tap-target flex min-h-[56px] items-center gap-3 rounded-2xl bg-stone-50 px-3 ring-1 ring-stone-200/70 transition active:scale-[0.98]"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#25D366] text-white">
            <WhatsAppIcon className="h-5 w-5" />
          </span>
          <span className="flex-1">
            <span className="block text-fluid-sm font-bold text-slate-900">
              Chat on WhatsApp
            </span>
            <span className="block text-fluid-xs text-stone-500">
              Fastest reply · usually in minutes
            </span>
          </span>
        </a>

        {/* Call */}
        <a
          href={`tel:${INSTITUTE.phoneE164}`}
          className="tap-target flex min-h-[56px] items-center gap-3 rounded-2xl bg-stone-50 px-3 ring-1 ring-stone-200/70 transition active:scale-[0.98]"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blue-600 text-white">
            <PhoneIcon className="h-5 w-5" />
          </span>
          <span className="flex-1">
            <span className="block text-fluid-sm font-bold text-slate-900">Call us</span>
            <span className="block text-fluid-xs text-stone-500">
              {INSTITUTE.phoneDisplay}
            </span>
          </span>
        </a>

        {/* Instagram */}
        <a
          href={INSTITUTE.instagramUrl}
          target="_blank"
          rel="noreferrer"
          className="tap-target flex min-h-[56px] items-center gap-3 rounded-2xl bg-stone-50 px-3 ring-1 ring-stone-200/70 transition active:scale-[0.98]"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-purple-600 text-white">
            <InstagramIcon className="h-5 w-5" />
          </span>
          <span className="flex-1">
            <span className="block text-fluid-sm font-bold text-slate-900">Instagram</span>
            <span className="block text-fluid-xs text-stone-500">
              {INSTITUTE.instagramHandle} · student work & updates
            </span>
          </span>
        </a>
      </div>

      <p className="mt-4 flex items-center justify-center gap-1.5 text-fluid-xs text-stone-500">
        <ClockIcon className="h-3.5 w-3.5" /> {INSTITUTE.hours[0].day} · {INSTITUTE.hours[0].time}
      </p>
    </BottomSheet>
  );
}