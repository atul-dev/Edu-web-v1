import { existsSync } from 'node:fs';
// Unit tests for the editable data files. These catch the mistakes most likely
// to happen when someone edits instituteData.js / locationData.js by hand.
import { describe, expect, it } from 'vitest';
import { COURSES, FEATURES, INSTITUTE } from '../data/instituteData';
import { LOCATION, mapsDirectionsUrl, mapsEmbedUrl, mapsOpenUrl } from '../data/locationData';

describe('INSTITUTE', () => {
  it('has the current brand name everywhere (no old EduCrum leftovers)', () => {
    expect(INSTITUTE.name).toBe('Digitrum Computer & Digital Marketing Academy');
    expect(INSTITUTE.name.startsWith(INSTITUTE.shortName)).toBe(true);
    expect(JSON.stringify(INSTITUTE)).not.toMatch(/educrum/i);
  });

  it('uses the same number for calls and WhatsApp', () => {
    expect(INSTITUTE.phoneE164).toMatch(/^\+\d{10,15}$/);
    expect(INSTITUTE.whatsappNumber).toMatch(/^\d{10,15}$/); // no "+", spaces or dashes
    expect(INSTITUTE.phoneE164.slice(1)).toBe(INSTITUTE.whatsappNumber);
    expect(INSTITUTE.phoneDisplay.replace(/\D/g, '')).toBe(INSTITUTE.whatsappNumber);
  });

  it('has an Instagram handle that matches the Instagram URL', () => {
    const urlHandle = new URL(INSTITUTE.instagramUrl).pathname.replace(/\//g, '');
    expect(INSTITUTE.instagramHandle.toLowerCase()).toBe(`@${urlHandle.toLowerCase()}`);
    expect(INSTITUTE.instagramUrl).toMatch(/^https:\/\//);
  });

  it('has an address and at least one opening-hours row', () => {
    expect(INSTITUTE.address.trim().length).toBeGreaterThan(10);
    expect(INSTITUTE.hours.length).toBeGreaterThan(0);
    INSTITUTE.hours.forEach((h) => {
      expect(h.day).toBeTruthy();
      expect(h.time).toBeTruthy();
    });
  });

  it('has a WhatsApp default message mentioning the institute', () => {
    expect(INSTITUTE.whatsappDefaultMessage).toContain(INSTITUTE.shortName);
  });
});

describe('COURSES', () => {
  it('is not empty', () => {
    expect(COURSES.length).toBeGreaterThan(0);
  });

  it('has unique ids and titles', () => {
    expect(new Set(COURSES.map((c) => c.id)).size).toBe(COURSES.length);
    expect(new Set(COURSES.map((c) => c.title)).size).toBe(COURSES.length);
  });

  it.each(COURSES.map((c) => [c.id, c]))('%s has every required field filled in', (_id, c) => {
    for (const key of ['id', 'title', 'category', 'emoji', 'desc', 'duration', 'schedule', 'img']) {
      expect(typeof c[key], key).toBe('string');
      expect(c[key].trim(), key).not.toBe('');
    }
    expect(c.id).toMatch(/^[a-z0-9-]+$/);
  });

  it('shows no prices (fees were removed on request)', () => {
    COURSES.forEach((c) => {
      expect(c).not.toHaveProperty('fee');
      expect(JSON.stringify(c)).not.toMatch(/₹|rs\.?\s?\d/i);
    });
  });

  it('uses local images (no hotlinking)', () => {
    COURSES.forEach((c) => expect(c.img).toMatch(/^\/images\/courses\/[a-z0-9-]+\.(webp|jpe?g|png|avif)$/));
  });

  it.each(COURSES.map((c) => [c.id, c]))('%s has details for the course sheet', (_id, c) => {
    expect(c.overview.length).toBeGreaterThan(50);
    expect(c.level).toBeTruthy();
    for (const key of ['syllabus', 'suitableFor', 'outcomes']) {
      expect(Array.isArray(c[key]), key).toBe(true);
      expect(c[key].length, key).toBeGreaterThan(1);
      expect(new Set(c[key]).size, `${key} has duplicates`).toBe(c[key].length);
    }
  });
});

describe('FEATURES', () => {
  it('has unique, non-empty entries', () => {
    expect(FEATURES.length).toBeGreaterThan(0);
    expect(new Set(FEATURES).size).toBe(FEATURES.length);
  });
});

describe('Google Maps links', () => {
  it('uses the institute address', () => {
    expect(LOCATION.address).toBe(INSTITUTE.address);
  });

  it('has valid coordinates', () => {
    expect(LOCATION.lat).toBeGreaterThanOrEqual(-90);
    expect(LOCATION.lat).toBeLessThanOrEqual(90);
    expect(LOCATION.lng).toBeGreaterThanOrEqual(-180);
    expect(LOCATION.lng).toBeLessThanOrEqual(180);
  });

  it('points directions and the embed at the exact coordinates', () => {
    const coords = encodeURIComponent(`${LOCATION.lat},${LOCATION.lng}`);
    expect(mapsDirectionsUrl).toBe(`https://www.google.com/maps/dir/?api=1&destination=${coords}`);
    expect(mapsEmbedUrl).toContain(`q=${coords}`);
    expect(mapsEmbedUrl).toContain('output=embed');
  });

  it('opens the shared Google Maps listing', () => {
    expect(mapsOpenUrl).toBe(LOCATION.mapsLink);
    expect(mapsOpenUrl).toMatch(/^https:\/\/maps\.app\.goo\.gl\//);
  });
});

describe('Local images', () => {
  it('every course image file exists in public/', async () => {
    const { existsSync } = await import('node:fs');
    COURSES.forEach((c) => expect(existsSync(`public${c.img}`), c.img).toBe(true));
  });
});

describe('course line-up', () => {
  it('has separate cards for CCC, DCA and ADCA, and for Python, Java and C++', () => {
    const ids = COURSES.map((c) => c.id);
    ['ccc', 'dca', 'adca', 'python', 'java', 'cpp'].forEach((id) => expect(ids).toContain(id));
    expect(COURSES.filter((c) => c.category === 'Programming')).toHaveLength(3);
  });

  it('no longer offers the kids course', () => {
    expect(COURSES.some((c) => c.category === 'Kids')).toBe(false);
  });

  it('every course image exists', () => {
    COURSES.forEach((c) => expect(existsSync(`public${c.img}`), c.img).toBe(true));
  });
});

describe('Why Digitrum list', () => {
  it('drops the removed claims', () => {
    expect(FEATURES).not.toContain('AI-enabled learning in every course');
    expect(FEATURES).not.toContain('Small batches of max 12 students');
  });
});
