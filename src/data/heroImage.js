// Hero background photo. Served at several widths so phones get a light file and
// big/retina screens stay sharp. vite.config.js also preloads it from here.
const HERO_BASE =
  'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&q=80';

export const HERO_IMG = `${HERO_BASE}&w=1600`;
export const HERO_SRCSET = [640, 1080, 1600, 2400].map((w) => `${HERO_BASE}&w=${w} ${w}w`).join(', ');
export const HERO_SIZES = '100vw';
// 1200×630 crop for link previews (WhatsApp, Facebook, X)
export const SHARE_IMG = `${HERO_BASE}&w=1200&h=630`;
