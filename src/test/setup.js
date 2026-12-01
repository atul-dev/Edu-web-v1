import '@testing-library/jest-dom/vitest';
import { afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';

// jsdom doesn't implement these browser APIs that App/ContactSheet rely on
class IO {
  constructor(cb) { this.cb = cb; IO.instances.push(this); }
  observe() {}
  unobserve() {}
  disconnect() {}
}
IO.instances = [];
globalThis.IntersectionObserver = IO;
Element.prototype.scrollIntoView = vi.fn();

afterEach(() => {
  cleanup();
  IO.instances = [];
  document.body.style.overflow = '';
});
