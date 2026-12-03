import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { COURSES, INSTITUTE } from './src/data/instituteData.js';
import { LOCATION } from './src/data/locationData.js';
import { HERO_IMG, HERO_SIZES, HERO_SRCSET, SHARE_IMG_PATH } from './src/data/heroImage.js';

const SITE_URL = `${INSTITUTE.website.replace(/\/$/, '')}/`;
// Link previews need an absolute image URL
const SHARE_IMG = `${SITE_URL}${SHARE_IMG_PATH.replace(/^\//, '')}`;

// "727J+4R3, New Canal Rd, Mothrowala, Dehradun, Uttarakhand 248121"
// → street / city / state / PIN. Falls back to the whole line if the format changes.
function postalAddress(line) {
  const parts = line.split(',').map((p) => p.trim()).filter(Boolean);
  const statePin = parts.at(-1)?.match(/^(.+?)\s+(\d{6})$/);
  if (parts.length < 3 || !statePin) {
    return { '@type': 'PostalAddress', streetAddress: line, addressCountry: 'IN' };
  }
  return {
    '@type': 'PostalAddress',
    // A Google plus code (e.g. 727J+4R3) is not a street address
    streetAddress: parts.slice(0, -2).filter((p) => !/^[23456789CFGHJMPQRVWX]{4,}\+/i.test(p)).join(', '),
    addressLocality: parts.at(-2),
    addressRegion: statePin[1],
    postalCode: statePin[2],
    addressCountry: 'IN',
  };
}

// Structured data so Google can tie the site to the business and its courses.
// Opening hours are left out until the real ones are confirmed.
function structuredData() {
  return {
    '@context': 'https://schema.org',
    '@type': ['EducationalOrganization', 'LocalBusiness'],
    '@id': `${SITE_URL}#organization`,
    name: INSTITUTE.name,
    description: INSTITUTE.tagline,
    url: SITE_URL,
    image: SHARE_IMG,
    logo: `${SITE_URL}apple-touch-icon.png`,
    telephone: INSTITUTE.phoneE164,
    address: postalAddress(INSTITUTE.address),
    geo: { '@type': 'GeoCoordinates', latitude: LOCATION.lat, longitude: LOCATION.lng },
    hasMap: LOCATION.mapsLink || undefined,
    areaServed: INSTITUTE.city,
    sameAs: [INSTITUTE.instagramUrl],
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Courses',
      itemListElement: COURSES.map((c) => ({
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Course',
          name: c.title,
          description: c.overview ?? c.desc,
          ...(c.syllabus && { teaches: c.syllabus }),
          ...(c.level && { educationalLevel: c.level }),
          provider: { '@id': `${SITE_URL}#organization` },
        },
      })),
    },
  };
}

const meta = (attrs) => ({ tag: 'meta', attrs, injectTo: 'head' });

/** Adds SEO tags to index.html and writes robots.txt + sitemap.xml, all from the data files. */
function seoPlugin() {
  return {
    name: 'digitrum-seo',
    transformIndexHtml(html) {
      const title = html.match(/<title>(.*?)<\/title>/)?.[1].replace(/&amp;/g, '&') ?? INSTITUTE.name;
      const description =
        html.match(/name="description"\s+content="([^"]*)"/)?.[1].replace(/&amp;/g, '&') ?? INSTITUTE.tagline;
      return [
        { tag: 'link', attrs: { rel: 'canonical', href: SITE_URL }, injectTo: 'head' },
        {
          tag: 'link',
          attrs: {
            rel: 'preload',
            as: 'image',
            href: HERO_IMG,
            imagesrcset: HERO_SRCSET,
            imagesizes: HERO_SIZES,
            fetchpriority: 'high',
          },
          injectTo: 'head',
        },
        meta({ property: 'og:type', content: 'website' }),
        meta({ property: 'og:site_name', content: INSTITUTE.name }),
        meta({ property: 'og:locale', content: 'en_IN' }),
        meta({ property: 'og:url', content: SITE_URL }),
        meta({ property: 'og:title', content: title }),
        meta({ property: 'og:description', content: description }),
        meta({ property: 'og:image', content: SHARE_IMG }),
        meta({ property: 'og:image:width', content: '1200' }),
        meta({ property: 'og:image:height', content: '630' }),
        meta({ name: 'twitter:card', content: 'summary_large_image' }),
        {
          tag: 'script',
          attrs: { type: 'application/ld+json' },
          children: JSON.stringify(structuredData()).replace(/</g, '\\u003c'),
          injectTo: 'head',
        },
      ];
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}sitemap.xml\n`,
      });
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source:
          '<?xml version="1.0" encoding="UTF-8"?>\n' +
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
          `  <url>\n    <loc>${SITE_URL}</loc>\n    <lastmod>${new Date().toISOString().slice(0, 10)}</lastmod>\n  </url>\n` +
          '</urlset>\n',
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), seoPlugin()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.js',
    include: ['src/**/*.test.{js,jsx}'],
    css: false,
  },
});
