import { useEffect, useState } from 'react';
import { INSTITUTE } from '../data/instituteData';
import { ClockIcon, CloseIcon, InstagramIcon, PhoneIcon, WhatsAppIcon } from './icons';

export default function ContactSheet({ open, course, onClose }) {
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);

  // Mount → slide in / slide out → unmount
  useEffect(() => {
    if (open) {
      setMounted(true);
      const t = setTimeout(() => setShown(true), 20);
      return () => clearTimeout(t);
    }
    setShown(false);
    const t = setTimeout(() => setMounted(false), 300);
    return () => clearTimeout(t);
  }, [open]);

  // Lock scroll + close on Escape
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!mounted) return null;

  // If the user tapped "Join now" on a course, prefill that course name
  const waMessage = course
    ? `Hi ${INSTITUTE.name}! I'd like to join the "${course}" course. Please share the details.`
    : INSTITUTE.whatsappDefaultMessage;
  const waHref = `https://wa.me/${INSTITUTE.whatsappNumber}?text=${encodeURIComponent(waMessage)}`;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Contact options">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] transition-opacity duration-300 ${
          shown ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Sheet panel */}
      <div
        className={`absolute inset-x-0 bottom-0 mx-auto w-full max-w-md rounded-t-3xl border-t border-stone-200 bg-white p-5 pb-safe shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          shown ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-stone-300" aria-hidden="true" />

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

        <p className="mt-4 flex items-center justify-center gap-1.5 text-fluid-xs text-stone-400">
          <ClockIcon className="h-3.5 w-3.5" /> {INSTITUTE.hours[0].day} · {INSTITUTE.hours[0].time}
        </p>
      </div>
    </div>
  );
}