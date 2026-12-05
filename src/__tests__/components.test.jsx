// Component tests: each piece of UI rendered on its own in a simulated browser.
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import BottomNav from '../components/BottomNav';
import ContactSheet from '../components/ContactSheet';
import CourseSheet from '../components/CourseSheet';
import CoursesGrid from '../components/CoursesGrid';
import Footer from '../components/Footer';
import Hero from '../components/Hero';
import LocationMap from '../components/LocationMap';
import SkeletonImage from '../components/SkeletonImage';
import TopNav from '../components/TopNav';
import { COURSES, INSTITUTE } from '../data/instituteData';
import { mapsDirectionsUrl, mapsEmbedUrl, mapsOpenUrl } from '../data/locationData';

const waText = (href) => new URL(href).searchParams.get('text');

describe('SkeletonImage', () => {
  it('shows a shimmer until the image loads, then fades the image in', () => {
    const { container } = render(<SkeletonImage src="/x.jpg" alt="Pic" emoji="🎨" />);
    const img = screen.getByAltText('Pic');
    expect(img).toHaveClass('opacity-0');
    expect(screen.getByText('🎨')).toBeInTheDocument();

    fireEvent.load(img);
    expect(img).toHaveClass('opacity-100');
    expect(container.querySelector('.animate-shimmer')).toBeNull();
  });

  it('shows eager (above-the-fold) images straight away, without a fade', () => {
    render(<SkeletonImage src="/hero.jpg" alt="Hero" eager />);
    expect(screen.getByAltText('Hero')).toHaveClass('opacity-100');
    expect(screen.getByAltText('Hero')).not.toHaveClass('transition-opacity');
  });

  it('falls back to the emoji tile if the image fails', () => {
    render(<SkeletonImage src="/broken.jpg" alt="Broken" emoji="🖍️" />);
    fireEvent.error(screen.getByAltText('Broken'));
    expect(screen.queryByAltText('Broken')).toBeNull();
    expect(screen.getByText('🖍️')).toBeInTheDocument();
  });

  it('lazy-loads by default and loads eagerly when asked', () => {
    const { rerender } = render(<SkeletonImage src="/a.jpg" alt="A" />);
    expect(screen.getByAltText('A')).toHaveAttribute('loading', 'lazy');
    rerender(<SkeletonImage src="/a.jpg" alt="A" eager />);
    expect(screen.getByAltText('A')).toHaveAttribute('loading', 'eager');
  });
});

describe('Hero', () => {
  it('shows the Digitrum logo without the word "Institute"', () => {
    render(<Hero onContact={() => {}} />);
    const logo = screen.getByRole('link', { name: INSTITUTE.name });
    expect(logo).toHaveAttribute('href', '#home');
    expect(logo).toHaveTextContent(/^DDigitrum\.$/);
    expect(logo).not.toHaveTextContent(/institute/i);
  });

  it('shows the headline with the city keyword and a described hero image', () => {
    render(<Hero onContact={() => {}} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      `Computer & Digital Marketing Courses in ${INSTITUTE.city}Learn calmly.Grow confidently.`
    );
    expect(screen.getByAltText(`Students learning together at ${INSTITUTE.name}`)).toBeInTheDocument();
  });

  it('keeps the hero image out of the page flow (mobile gap regression)', () => {
    render(<Hero onContact={() => {}} />);
    const wrapper = screen.getByAltText(/Students learning/).parentElement.parentElement;
    expect(wrapper).toHaveClass('absolute', 'inset-0');
  });

  it('opens contact from both Enquire buttons', async () => {
    const onContact = vi.fn();
    render(<Hero onContact={onContact} />);
    await userEvent.click(screen.getByRole('button', { name: 'Enquire' }));
    await userEvent.click(screen.getByRole('button', { name: 'Enquire / Join now' }));
    expect(onContact).toHaveBeenCalledTimes(2);
  });

  it('links "See courses" to the courses section', () => {
    render(<Hero onContact={() => {}} />);
    expect(screen.getByRole('link', { name: /see courses/i })).toHaveAttribute('href', '#courses');
  });
});

describe('CoursesGrid', () => {
  const computer = COURSES.filter((c) => c.category === 'Computer');
  const programming = COURSES.filter((c) => c.category === 'Programming');

  it('shows every course by default', () => {
    render(<CoursesGrid onEnquire={() => {}} />);
    expect(screen.getAllByRole('article')).toHaveLength(COURSES.length);
    expect(screen.getByText(`Showing ${COURSES.length} of ${COURSES.length} courses`)).toBeInTheDocument();
  });

  it('has one filter chip per category plus All', () => {
    render(<CoursesGrid onEnquire={() => {}} />);
    const categories = new Set(COURSES.map((c) => c.category));
    ['All', ...categories].forEach((cat) =>
      expect(screen.getByRole('button', { name: cat })).toBeInTheDocument()
    );
    expect(screen.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('filters by category and back to All', async () => {
    render(<CoursesGrid onEnquire={() => {}} />);
    await userEvent.click(screen.getByRole('button', { name: 'Programming' }));
    expect(screen.getAllByRole('article')).toHaveLength(programming.length);
    expect(screen.getByRole('button', { name: 'Programming' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(`Showing ${programming.length} of ${COURSES.length} courses`)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Computer' }));
    expect(screen.getAllByRole('article')).toHaveLength(computer.length);

    await userEvent.click(screen.getByRole('button', { name: 'All' }));
    expect(screen.getAllByRole('article')).toHaveLength(COURSES.length);
  });

  it('shows course details but no prices', () => {
    render(<CoursesGrid onEnquire={() => {}} />);
    const first = screen.getAllByRole('article')[0];
    // Emoji is kept out of the heading so search engines see a clean course name
    expect(within(first).getByRole('heading').textContent).toBe(COURSES[0].title);
    expect(first).toHaveTextContent(COURSES[0].duration);
    expect(first).toHaveTextContent(COURSES[0].schedule);
    expect(document.body).not.toHaveTextContent(/₹|fee/i);
  });

  it('tapping a card title or "View details" opens that course', async () => {
    const onDetails = vi.fn();
    render(<CoursesGrid onEnquire={() => {}} onDetails={onDetails} />);
    const card = screen.getAllByRole('article')[3];
    await userEvent.click(within(card).getByRole('button', { name: COURSES[3].title }));
    await userEvent.click(within(card).getByRole('button', { name: `View details: ${COURSES[3].title}` }));
    expect(onDetails).toHaveBeenCalledTimes(2);
    expect(onDetails).toHaveBeenCalledWith(COURSES[3]);
  });

  it('"Join now" sends that course title', async () => {
    const onEnquire = vi.fn();
    render(<CoursesGrid onEnquire={onEnquire} />);
    const card = screen.getAllByRole('article')[2];
    await userEvent.click(within(card).getByRole('button', { name: 'Join now' }));
    expect(onEnquire).toHaveBeenCalledWith(COURSES[2].title);
  });
});

describe('ContactSheet', () => {
  it('renders nothing when closed', () => {
    const { container } = render(<ContactSheet open={false} course="" onClose={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('offers WhatsApp, call and Instagram with the right links', () => {
    render(<ContactSheet open course="" onClose={() => {}} />);
    const dialog = screen.getByRole('dialog', { name: 'Contact options' });
    const wa = within(dialog).getByRole('link', { name: /whatsapp/i });
    expect(wa.href).toMatch(new RegExp(`^https://wa\\.me/${INSTITUTE.whatsappNumber}\\?text=`));
    expect(waText(wa.href)).toBe(INSTITUTE.whatsappDefaultMessage);
    expect(within(dialog).getByRole('link', { name: /call us/i })).toHaveAttribute(
      'href',
      `tel:${INSTITUTE.phoneE164}`
    );
    expect(within(dialog).getByRole('link', { name: /instagram/i })).toHaveAttribute(
      'href',
      INSTITUTE.instagramUrl
    );
    expect(dialog).toHaveTextContent(`${INSTITUTE.hours[0].day} · ${INSTITUTE.hours[0].time}`);
  });

  it('prefills the WhatsApp message with the chosen course', () => {
    render(<ContactSheet open course="Python Basics" onClose={() => {}} />);
    expect(screen.getByText('Python Basics')).toBeInTheDocument();
    const wa = screen.getByRole('link', { name: /whatsapp/i });
    expect(waText(wa.href)).toBe(
      `Hi ${INSTITUTE.shortName}! I'd like to join the "Python Basics" course. Please share the details.`
    );
  });

  it('safely encodes course names with special characters', () => {
    render(<ContactSheet open course={'Art & Craft "Kids" #1'} onClose={() => {}} />);
    const wa = screen.getByRole('link', { name: /whatsapp/i });
    expect(waText(wa.href)).toContain('"Art & Craft "Kids" #1"');
  });

  it('closes on Escape, the close button and the backdrop', async () => {
    const onClose = vi.fn();
    const { container } = render(<ContactSheet open course="" onClose={onClose} />);
    await userEvent.keyboard('{Escape}');
    await userEvent.click(screen.getByRole('button', { name: 'Close contact sheet' }));
    await userEvent.click(container.querySelector('[role="dialog"] > div'));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('locks page scroll while open and restores it after', () => {
    const { rerender } = render(<ContactSheet open course="" onClose={() => {}} />);
    expect(document.body.style.overflow).toBe('hidden');
    rerender(<ContactSheet open={false} course="" onClose={() => {}} />);
    expect(document.body.style.overflow).toBe('');
  });

  it('unmounts after the slide-out animation', () => {
    vi.useFakeTimers();
    const { rerender } = render(<ContactSheet open course="" onClose={() => {}} />);
    rerender(<ContactSheet open={false} course="" onClose={() => {}} />);
    expect(screen.getByRole('dialog')).toBeInTheDocument(); // still animating
    act(() => vi.advanceTimersByTime(300));
    expect(screen.queryByRole('dialog')).toBeNull();
    vi.useRealTimers();
  });

  it('opens external links safely in a new tab', () => {
    render(<ContactSheet open course="" onClose={() => {}} />);
    screen
      .getAllByRole('link')
      .filter((a) => a.getAttribute('target') === '_blank')
      .forEach((a) => expect(a).toHaveAttribute('rel', expect.stringContaining('noreferrer')));
  });
});

describe('BottomNav', () => {
  it('marks the active section', () => {
    render(<BottomNav activeId="courses" onNavigate={() => {}} onContact={() => {}} />);
    expect(screen.getByRole('button', { name: 'Courses' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Home' })).not.toHaveAttribute('aria-current');
  });

  it('navigates to sections and opens contact', async () => {
    const onNavigate = vi.fn();
    const onContact = vi.fn();
    render(<BottomNav activeId="home" onNavigate={onNavigate} onContact={onContact} />);
    await userEvent.click(screen.getByRole('button', { name: 'About' }));
    expect(onNavigate).toHaveBeenCalledWith('about');
    const contact = screen.getByRole('button', { name: 'Contact' });
    expect(contact).toHaveAttribute('aria-haspopup', 'dialog');
    await userEvent.click(contact);
    expect(onContact).toHaveBeenCalledOnce();
    expect(onNavigate).toHaveBeenCalledOnce();
  });
});

describe('LocationMap', () => {
  it('embeds the map and links to directions and the listing', () => {
    render(<LocationMap />);
    expect(screen.getByTitle(/^Map showing/)).toHaveAttribute('src', mapsEmbedUrl);
    expect(screen.getByRole('link', { name: /get directions/i })).toHaveAttribute('href', mapsDirectionsUrl);
    expect(screen.getByRole('link', { name: /open in maps/i })).toHaveAttribute('href', mapsOpenUrl);
  });
});

describe('Footer', () => {
  it('shows the name, current year and social links', () => {
    render(<Footer />);
    const footer = screen.getByRole('contentinfo');
    expect(footer).toHaveTextContent(INSTITUTE.name);
    expect(footer).toHaveTextContent(`© ${new Date().getFullYear()}`);
    expect(screen.getByRole('link', { name: 'WhatsApp' }).href).toContain(
      `wa.me/${INSTITUTE.whatsappNumber}`
    );
    expect(screen.getByRole('link', { name: 'Instagram' })).toHaveAttribute('href', INSTITUTE.instagramUrl);
  });
});

describe('CourseSheet', () => {
  const course = COURSES[2];

  it('renders nothing without a course', () => {
    const { container } = render(<CourseSheet course={null} onClose={() => {}} onEnquire={() => {}} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('shows the overview, syllabus, audience and outcomes', () => {
    render(<CourseSheet course={course} onClose={() => {}} onEnquire={() => {}} />);
    const dialog = screen.getByRole('dialog', { name: `${course.title} course details` });
    expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent(course.title);
    expect(dialog).toHaveTextContent(course.overview);
    expect(dialog).toHaveTextContent(course.duration);
    [...course.syllabus, ...course.suitableFor, ...course.outcomes].forEach((item) =>
      expect(within(dialog).getByText(item)).toBeInTheDocument()
    );
    expect(within(dialog).getByRole('img')).toHaveAttribute('src', course.img);
  });

  it('enquires about the course and closes', async () => {
    const onClose = vi.fn();
    const onEnquire = vi.fn();
    render(<CourseSheet course={course} onClose={onClose} onEnquire={onEnquire} />);
    await userEvent.click(screen.getByRole('button', { name: 'Enquire about this course' }));
    expect(onEnquire).toHaveBeenCalledWith(course.title);
    await userEvent.click(screen.getByRole('button', { name: 'Close course details' }));
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('TopNav (desktop)', () => {
  it('links to each section and marks the current one', () => {
    render(<TopNav activeId="about" onContact={() => {}} />);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Courses' })).toHaveAttribute('href', '#courses');
    expect(within(nav).getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current');
  });

  it('the Courses menu lists every course and opens its details', async () => {
    const onDetails = vi.fn();
    render(<TopNav activeId="home" onContact={() => {}} onDetails={onDetails} />);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getAllByRole('listitem')).toHaveLength(COURSES.length);
    await userEvent.click(within(nav).getByRole('button', { name: (name) => name.startsWith(COURSES[3].title) }));
    expect(onDetails).toHaveBeenCalledWith(COURSES[3]);
  });

  it('has the logo, a call link and an Enquire button', async () => {
    const onContact = vi.fn();
    render(<TopNav activeId="home" onContact={onContact} />);
    expect(screen.getByRole('link', { name: INSTITUTE.name })).toHaveAttribute('href', '#home');
    expect(screen.getByRole('link', { name: INSTITUTE.phoneDisplay })).toHaveAttribute(
      'href',
      `tel:${INSTITUTE.phoneE164}`
    );
    await userEvent.click(screen.getByRole('button', { name: 'Enquire' }));
    expect(onContact).toHaveBeenCalled();
  });
});
