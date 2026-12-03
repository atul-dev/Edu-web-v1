import { useEffect, useState } from 'react';

/**
 * Slide-up sheet shared by the contact and course-details sheets.
 * On desktop (768px and up) it shows as a centred window instead.
 * Handles the slide in/out animation, Escape, tapping the backdrop and
 * locking page scroll while open. Content taller than the screen scrolls.
 */
export default function BottomSheet({ open, onClose, label, children, footer }) {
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

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={label}>
      {/* Backdrop */}
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] transition-opacity duration-300 ${
          shown ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Positions the panel: bottom edge on phones, centred on desktop.
          pointer-events-none lets clicks around the panel reach the backdrop. */}
      <div className="pointer-events-none absolute inset-0 flex items-end justify-center md:items-center md:p-6">
        {/* Sheet panel */}
        <div
          className={`pointer-events-auto flex max-h-[90svh] w-full max-w-md flex-col rounded-t-3xl border-t border-stone-200 bg-white shadow-2xl transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] md:max-h-[85vh] md:max-w-xl md:rounded-3xl md:border ${
            shown ? 'translate-y-0 md:opacity-100' : 'translate-y-full md:translate-y-6 md:opacity-0'
          }`}
        >
          <div className={`overflow-y-auto overscroll-contain p-5 md:p-7 ${footer ? '' : 'pb-safe'}`}>
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-stone-300 md:hidden" aria-hidden="true" />
            {children}
          </div>
          {footer && (
            <div className="border-t border-stone-200 bg-white px-5 pt-3 pb-safe md:rounded-b-3xl md:px-7 md:pb-5">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
