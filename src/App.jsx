import { useCallback, useEffect, useState } from 'react';
import BottomNav from './components/BottomNav';
import ContactSheet from './components/ContactSheet';
import Hero from './components/Hero';
import CoursesGrid from './components/CoursesGrid';
import AboutSection from './components/AboutSection';
import Footer from './components/Footer';

export default function App() {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [enquiryCourse, setEnquiryCourse] = useState('');
  const [activeId, setActiveId] = useState('home');

  // course (optional) prefills the WhatsApp message
  const openContact = useCallback((course = '') => {
    setEnquiryCourse(course);
    setSheetOpen(true);
  }, []);
  const closeContact = useCallback(() => setSheetOpen(false), []);

  const scrollToSection = useCallback((id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  // Highlight the matching bottom-nav item while scrolling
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
      <main>
        <Hero onContact={() => openContact()} />
        <CoursesGrid onEnquire={openContact} />
        <AboutSection onContact={() => openContact()} />
        <Footer />
      </main>

      <BottomNav activeId={activeId} onNavigate={scrollToSection} onContact={() => openContact()} />
      <ContactSheet open={sheetOpen} course={enquiryCourse} onClose={closeContact} />
    </div>
  );
}