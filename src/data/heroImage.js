// Hero background photo, stored locally in public/images/ at several widths so
// phones get a light file and big/retina screens stay sharp.
// vite.config.js also preloads it from here.
const WIDTHS = [640, 1080, 1600, 2000];

export const HERO_IMG = '/images/hero-1600.webp';
export const HERO_SRCSET = WIDTHS.map((w) => `/images/hero-${w}.webp ${w}w`).join(', ');
export const HERO_SIZES = '100vw';
// 1200×630 crop used for link previews (WhatsApp, Facebook, X)
export const SHARE_IMG_PATH = '/images/og.jpg';
