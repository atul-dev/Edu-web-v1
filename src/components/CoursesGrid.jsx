import { useState } from 'react';
import SectionHeading from './SectionHeading';
import SkeletonImage from './SkeletonImage';
import { COURSES, INSTITUTE } from '../data/instituteData';
import { CalendarIcon, ClockIcon } from './icons';

// Soft badge colours per category (unknown categories fall back to stone)
const BADGE = {
  Computer: 'bg-sky-100 text-sky-700',
  'Digital & AI': 'bg-violet-100 text-violet-700',
  Accounting: 'bg-emerald-100 text-emerald-700',
  Programming: 'bg-amber-100 text-amber-800',
  Kids: 'bg-rose-100 text-rose-700',
};

export default function CoursesGrid({ onEnquire, onDetails = () => {} }) {
  // Chips are derived from the data — add a new category and it appears automatically
  const categories = ['All', ...new Set(COURSES.map((c) => c.category))];
  const [filter, setFilter] = useState('All');

  const visible = filter === 'All' ? COURSES : COURSES.filter((c) => c.category === filter);

  return (
    <section id="courses" className="mx-auto max-w-md px-5 py-14 md:max-w-5xl">
      <SectionHeading
        eyebrow="Courses"
        title="What we teach"
        subtitle="Small batches and a free demo class for every course."
      />

      {/* Filter chips */}
      <div className="-mx-5 mb-6 flex gap-2 overflow-x-auto px-5 pb-1 md:mx-0 md:px-0">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            aria-pressed={filter === cat}
            className={`tap-target min-h-[44px] whitespace-nowrap rounded-full border px-4 text-fluid-xs font-bold transition ${
              filter === cat
                ? 'border-blue-600 bg-blue-600 text-white shadow-sm'
                : 'border-stone-300 bg-white text-stone-600 hover:border-blue-300'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Course cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((course) => (
          <article
            key={course.id}
            // relative: the title button's ::after stretches over the whole card,
            // so tapping anywhere on it opens the details
            className="relative flex flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm transition hover:border-blue-200 hover:shadow-md"
          >
            <SkeletonImage
              src={course.img}
              alt={`${course.title} course at ${INSTITUTE.name}, ${INSTITUTE.city}`}
              emoji={course.emoji}
              className="aspect-[16/10] shrink-0"
            />

            {/* flex-1 + mt-auto on the button keeps Join now aligned across a row */}
            <div className="flex flex-1 flex-col gap-3 p-5">
              <div className="flex items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-1 text-fluid-xs font-semibold ${
                    BADGE[course.category] ?? 'bg-stone-100 text-stone-600'
                  }`}
                >
                  {course.category}
                </span>
              </div>

              {/* Emoji sits outside the heading so search engines read a clean course name */}
              <div className="flex items-start gap-2">
                <span aria-hidden="true" className="text-fluid-lg leading-snug">
                  {course.emoji}
                </span>
                <h3 className="font-display text-fluid-lg font-semibold text-slate-900">
                  <button
                    data-card-link
                    onClick={() => onDetails(course)}
                    className="text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none after:focus-visible:rounded-3xl after:focus-visible:ring-2 after:focus-visible:ring-blue-500"
                  >
                    {course.title}
                  </button>
                </h3>
              </div>
              <p className="text-fluid-xs text-stone-500">{course.desc}</p>

              <div className="flex flex-wrap gap-x-4 gap-y-1 text-fluid-xs text-stone-500">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarIcon className="h-3.5 w-3.5 text-blue-500" />
                  {course.duration}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ClockIcon className="h-3.5 w-3.5 text-blue-500" />
                  {course.schedule}
                </span>
              </div>

              {/* z-10 lifts the buttons above the card-wide details overlay */}
              <div className="relative z-10 mt-auto grid grid-cols-2 gap-3">
                <button
                  onClick={() => onDetails(course)}
                  aria-label={`View details: ${course.title}`}
                  className="tap-target h-11 rounded-xl border border-stone-300 bg-white text-fluid-sm font-bold text-slate-700 transition hover:border-blue-300 active:scale-[0.98]"
                >
                  View details
                </button>
                {/* Blue join button — prefills WhatsApp with this course */}
                <button
                  onClick={() => onEnquire(course.title)}
                  className="tap-target h-11 rounded-xl bg-blue-600 text-fluid-sm font-bold text-white transition hover:bg-blue-700 active:scale-[0.98]"
                >
                  Join now
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <p className="mt-6 text-center text-fluid-xs text-stone-500">
        Showing {visible.length} of {COURSES.length} courses
      </p>
    </section>
  );
}