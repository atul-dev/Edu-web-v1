import { useEffect, useState } from 'react';
import BottomSheet from './BottomSheet';
import { CalendarIcon, CheckIcon, ClockIcon, CloseIcon } from './icons';
import { INSTITUTE } from '../data/instituteData';

function DetailList({ title, items, marker = 'check' }) {
  if (!items?.length) return null;
  return (
    <section className="mt-6">
      <h3 className="font-display text-fluid-base font-semibold text-slate-900">{title}</h3>
      <ul className="mt-3 space-y-2.5">
        {items.map((item) => (
          <li key={item} className="flex gap-3 text-fluid-xs leading-relaxed text-slate-700">
            {marker === 'check' ? (
              <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-blue-50 text-blue-600">
                <CheckIcon className="h-3 w-3" />
              </span>
            ) : (
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" aria-hidden="true" />
            )}
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Full course details: overview, syllabus, who it's for and outcomes. */
export default function CourseSheet({ course, onClose, onEnquire }) {
  // Keep showing the last course while the sheet slides out
  const [shownCourse, setShownCourse] = useState(course);
  useEffect(() => {
    if (course) setShownCourse(course);
  }, [course]);

  const c = course ?? shownCourse;
  if (!c) return null;

  return (
    <BottomSheet
      open={Boolean(course)}
      onClose={onClose}
      label={`${c.title} course details`}
      footer={
        <div className="space-y-2">
          <button
            onClick={() => onEnquire(c.title)}
            className="tap-target flex h-12 w-full items-center justify-center rounded-2xl bg-blue-600 text-fluid-sm font-bold text-white shadow-lg shadow-blue-600/15 transition hover:bg-blue-700 active:scale-[0.98]"
          >
            Enquire about this course
          </button>
          <p className="text-center text-fluid-xs text-stone-500">
            Free demo class · Certificate on completion
          </p>
        </div>
      }
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-fluid-xs font-bold uppercase tracking-[0.2em] text-blue-600">
            {c.category}
          </p>
          <h2 className="mt-1 font-display text-fluid-xl font-semibold text-slate-900">{c.title}</h2>
        </div>
        <button
          onClick={onClose}
          aria-label="Close course details"
          className="tap-target grid h-11 w-11 shrink-0 place-items-center rounded-full bg-stone-100 text-slate-600 transition active:scale-95"
        >
          <CloseIcon className="h-5 w-5" />
        </button>
      </div>

      <img
        src={c.img}
        alt={`${c.title} course at ${INSTITUTE.name}, ${INSTITUTE.city}`}
        className="mt-4 aspect-[16/9] w-full rounded-2xl bg-stone-200 object-cover"
        decoding="async"
      />

      <div className="mt-4 flex flex-wrap gap-2 text-fluid-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1.5 text-slate-700">
          <CalendarIcon className="h-3.5 w-3.5 text-blue-500" />
          {c.duration}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-3 py-1.5 text-slate-700">
          <ClockIcon className="h-3.5 w-3.5 text-blue-500" />
          {c.schedule}
        </span>
        {c.level && (
          <span className="rounded-full bg-blue-50 px-3 py-1.5 font-semibold text-blue-700">
            {c.level}
          </span>
        )}
      </div>

      <p className="mt-5 text-fluid-sm leading-relaxed text-slate-700">{c.overview ?? c.desc}</p>

      <DetailList title="What you'll learn" items={c.syllabus} marker="dot" />
      <DetailList title="Who it's for" items={c.suitableFor} />
      <DetailList title="After this course" items={c.outcomes} />
    </BottomSheet>
  );
}
