// Integration tests: the whole app wired together.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import App from '../App';
import { COURSES } from '../data/instituteData';

describe('App', () => {
  it('renders every section once', () => {
    const { container } = render(<App />);
    ['home', 'courses', 'about'].forEach((id) =>
      expect(container.querySelectorAll(`#${id}`)).toHaveLength(1)
    );
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
  });

  it('has exactly one h1 and no "EduCrum" text', () => {
    render(<App />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(document.body).not.toHaveTextContent(/educrum/i);
  });

  it('"Join now" opens the contact sheet for that course', async () => {
    render(<App />);
    const course = COURSES[1];
    const card = screen.getAllByRole('article')[1];
    await userEvent.click(within(card).getByRole('button', { name: 'Join now' }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(`Enquiring about ${course.title}`);
    expect(decodeURIComponent(within(dialog).getByRole('link', { name: /whatsapp/i }).href)).toContain(
      course.title
    );
  });

  it('tapping a course card shows its details; Enquire swaps to the contact sheet', async () => {
    render(<App />);
    const course = COURSES[4];
    const card = screen.getAllByRole('article')[4];
    await userEvent.click(within(card).getByRole('button', { name: course.title }));

    const details = await screen.findByRole('dialog', { name: `${course.title} course details` });
    expect(details).toHaveTextContent(course.syllabus[0]);
    await userEvent.click(within(details).getByRole('button', { name: 'Enquire about this course' }));

    const contact = await screen.findByRole('dialog', { name: 'Contact options' });
    expect(contact).toHaveTextContent(`Enquiring about ${course.title}`);
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('a general enquiry after a course enquiry does not keep the old course', async () => {
    render(<App />);
    await userEvent.click(screen.getAllByRole('button', { name: 'Join now' })[0]);
    await userEvent.click(screen.getByRole('button', { name: 'Close contact sheet' }));
    await userEvent.click(screen.getByRole('button', { name: 'Book a free demo' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('We reply within minutes');
  });

  it('bottom-nav Contact opens the sheet; Escape closes it', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: 'Contact' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(document.body.style.overflow).toBe('hidden');
    await userEvent.keyboard('{Escape}');
    expect(document.body.style.overflow).toBe('');
  });

  it('bottom-nav scrolls to the section', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: 'Courses' }));
    expect(document.getElementById('courses').scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'start',
    });
  });

  it('highlights the nav item for the section scrolled into view', () => {
    render(<App />);
    const [observer] = IntersectionObserver.instances;
    act(() =>
      observer.cb([{ isIntersecting: true, target: document.getElementById('about') }])
    );
    expect(screen.getByRole('button', { name: 'About' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Home' })).not.toHaveAttribute('aria-current');
  });
});
