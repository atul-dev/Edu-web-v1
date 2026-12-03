import { INSTITUTE } from '../data/instituteData';
import { InstagramIcon, WhatsAppIcon } from './icons';

export default function Footer() {
  const waHref = `https://wa.me/${INSTITUTE.whatsappNumber}?text=${encodeURIComponent(
    INSTITUTE.whatsappDefaultMessage
  )}`;

  return (
    <footer className="border-t border-stone-200 bg-white px-5 pb-32 pt-10 text-center">
      <p className="font-display text-fluid-lg font-semibold text-slate-900">{INSTITUTE.name}</p>
      <p className="mt-1 text-fluid-xs text-stone-500">
        Computer, digital marketing &amp; AI courses in {INSTITUTE.city} · Small batches, big confidence
      </p>

      {/* Social links — both 44px+ tap targets */}
      <div className="mt-4 flex justify-center gap-3">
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

      <p className="mt-5 text-fluid-xs text-stone-500">
        © {new Date().getFullYear()} {INSTITUTE.name} · All rights reserved
      </p>
    </footer>
  );
}