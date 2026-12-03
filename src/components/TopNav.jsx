import { useEffect, useState } from 'react';
import Logo from './Logo';
import { COURSES, INSTITUTE } from '../data/instituteData';
import { ArrowRightIcon, PhoneIcon } from './icons';

const LINKS = [
  { id: 'home', label: 'Home' },
  { id: 'courses', label: 'Courses' },
  { id: 'about', label: 'About' },
];

/**
 * Desktop/tablet header (768px and up). Phones keep the bottom tab bar instead.
 * Items are links, not buttons, so they never clash with the bottom bar's buttons.
 */
export default function TopNav({ activeId, onContact, onDetails = () => {} }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const openCourse = (course) => {
    // Drop focus so the hover/focus menu closes behind the details window
    document.activeElement?.blur();
    onDetails(course);
  };

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 hidden border-b backdrop-blur-lg transition md:block ${
        scrolled ? 'border-stone-200 bg-white/90 shadow-sm' : 'border-transparent bg-white/70'
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-5xl items-center gap-6 px-5">
        <Logo className="-ml-1.5" />

        <nav aria-label="Main" className="ml-2 flex items-center gap-1">
          {LINKS.map(({ id, label }) => {
            const active = activeId === id;
            const link = (
              <a
                href={`#${id}`}
                aria-current={active ? 'page' : undefined}
                className={`flex h-10 items-center gap-1 rounded-full px-4 text-sm font-bold transition ${
                  active ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-stone-100 hover:text-slate-900'
                }`}
              >
                {label}
                {id === 'courses' && (
                  <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="h-4 w-4 opacity-60 transition group-hover:rotate-180">
                    <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.17l3.71-3.94a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                  </svg>
                )}
              </a>
            );

            if (id !== 'courses') return <div key={id}>{link}</div>;

            // Courses: opens a menu of every course on hover or keyboard focus
            return (
              <div key={id} className="group relative">
                {link}
                <div className="invisible absolute left-1/2 top-full w-[560px] -translate-x-1/2 pt-3 opacity-0 transition duration-150 group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100">
                  <div className="rounded-3xl border border-stone-200 bg-white p-3 shadow-xl">
                    <ul className="grid grid-cols-2 gap-1">
                      {COURSES.map((course) => (
                        <li key={course.id}>
                          <button
                            onClick={() => openCourse(course)}
                            className="flex w-full items-start gap-3 rounded-2xl p-3 text-left transition hover:bg-blue-50 focus-visible:bg-blue-50"
                          >
                            <span aria-hidden="true" className="text-xl leading-none">
                              {course.emoji}
                            </span>
                            <span>
                              <span className="block text-sm font-bold text-slate-800">{course.title}</span>
                              <span className="block text-xs text-stone-500">
                                {course.category} · {course.duration}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    <a
                      href="#courses"
                      onClick={() => document.activeElement?.blur()}
                      className="mt-2 flex items-center justify-center gap-2 rounded-2xl bg-stone-50 py-3 text-sm font-bold text-blue-700 transition hover:bg-blue-50"
                    >
                      See all courses
                      <ArrowRightIcon className="h-4 w-4" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <a
            href={`tel:${INSTITUTE.phoneE164}`}
            className="hidden items-center gap-2 rounded-full px-3 py-2 text-sm font-bold text-slate-700 transition hover:text-blue-700 lg:flex"
          >
            <PhoneIcon className="h-4 w-4 text-blue-600" />
            {INSTITUTE.phoneDisplay}
          </a>
          <button
            onClick={onContact}
            aria-haspopup="dialog"
            className="flex h-11 items-center rounded-full bg-blue-600 px-5 text-sm font-bold text-white shadow-md shadow-blue-600/20 transition hover:bg-blue-700 active:scale-95"
          >
            Enquire
          </button>
        </div>
      </div>
    </header>
  );
}
