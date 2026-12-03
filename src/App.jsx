import { useCallback, useEffect, useState } from 'react';
import BottomNav from './components/BottomNav';
import TopNav from './components/TopNav';
import ContactSheet from './components/ContactSheet';
import CourseSheet from './components/CourseSheet';
import Hero from './components/Hero';
import CoursesGrid from './components/CoursesGrid';
import AboutSection from './components/AboutSection';
import Footer from './components/Footer';

export default function App() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [enquiryCourse, setEnquiryCourse] = useState('');
  const [activeId, setActiveId] = useState('home');
  const [detailCourse, setDetailCourse] = useState(null);

  // course (optional) prefills the WhatsApp message
  const openContact = useCallback((course = '') => {
    setEnquiryCourse(course);
    setSheetOpen(true);
  }, []);
  const closeContact = useCallback(() => setSheetOpen(false), []);
  const closeDetails = useCallback(() => setDetailCourse(null), []);
  // "Enquire" inside the details sheet swaps it for the contact sheet
  const enquireFromDetails = useCallback(
    (title) => {
      setDetailCourse(null);
      openContact(title);
    },
    [openContact]
  );

  const scrollToSection = useCallback((id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  // Highlight the matching nav item (bottom bar on phones, top bar on desktop) while scrolling
  useEffect(() => {
    const sections = ['home', 'courses', 'about']
      .map((id) => document.getElementById(id))
      .filter(Boolean);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActiveId(entry.target.id);
        });
      },
      { rootMargin: '-45% 0px -50% 0px' }
    );

    sections.forEach((s) => observer.observe(s));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="min-h-screen bg-stone-50">
      <TopNav activeId={activeId} onContact={() => openContact()} onDetails={setDetailCourse} />
      <main>
        <Hero onContact={() => openContact()} />
        <CoursesGrid onEnquire={openContact} onDetails={setDetailCourse} />
        <AboutSection onContact={() => openContact()} />
        <Footer onDetails={setDetailCourse} />
      </main>

      <BottomNav activeId={activeId} onNavigate={scrollToSection} onContact={() => openContact()} />
      <CourseSheet course={detailCourse} onClose={closeDetails} onEnquire={enquireFromDetails} />
      <ContactSheet open={sheetOpen} course={enquiryCourse} onClose={closeContact} />
    </div>
  );
}