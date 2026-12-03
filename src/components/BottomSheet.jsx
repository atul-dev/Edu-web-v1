import { useEffect, useState } from 'react';

/**
 * Slide-up sheet shared by the contact and course-details sheets.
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

      {/* Sheet panel */}
      <div
        className={`absolute inset-x-0 bottom-0 mx-auto flex max-h-[90svh] w-full max-w-md flex-col rounded-t-3xl border-t border-stone-200 bg-white shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] md:max-w-lg ${
          shown ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className={`overflow-y-auto overscroll-contain p-5 ${footer ? '' : 'pb-safe'}`}>
          <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-stone-300" aria-hidden="true" />
          {children}
        </div>
        {footer && (
          <div className="border-t border-stone-200 bg-white px-5 pt-3 pb-safe">{footer}</div>
        )}
      </div>
    </div>
  );
}
