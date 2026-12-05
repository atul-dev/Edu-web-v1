# 🎓 Digitrum Institute — Mobile-First Static Website

React + Vite + Tailwind CSS. Purely informational — no login, no backend.

## 🚀 Run locally
```bash
npm install
npm run dev       # start dev server at http://localhost:5173
npm run build     # production build → dist/
npm run preview   # preview the production build
```
Upload the contents of `dist/` to any static host (Netlify, Vercel, GitHub Pages, cPanel, etc.).

## ✏️ How to add / remove a course
Open `src/data/instituteData.js` and edit the `COURSES` array.

**Add** — copy one block:
```js
{
  id: 'unique-id',
  title: 'New Course Name',
  category: 'Computer',          // or 'Digital & AI', 'Programming', or any new name — chips update automatically
  emoji: '🖥️',
  desc: 'One line about the course.',
  duration: '3 months',
  schedule: 'Mon–Fri · 6–7 PM',
  img: '/images/courses/new-course.jpg',   // or any https:// image URL
},
```

**Remove** — delete that course's `{ ... }` block.

## 🖼️ Images
All photos are stored in the project (`public/images/`), so the site never loads pictures from other websites.

- **Course cards:** `public/images/courses/<course-id>.webp`, 800×500 px. Reference them in
  `instituteData.js` as `/images/courses/<course-id>.webp`.
- **Hero:** `public/images/hero-640.webp`, `-1080`, `-1600` and `-2000` (same photo at four widths).
- **Link preview (WhatsApp/Facebook):** `public/images/og.jpg`, 1200×630 px.

To swap in your own photo, keep it under ~100 KB. Convert it to WebP at 800×500 for a course card
(e.g. with [squoosh.app](https://squoosh.app)). Real photos of your classroom and students work best.

### Photo credits
Current photos are from [Unsplash](https://unsplash.com/license). They are free to use commercially,
need no attribution, and have no watermarks.

| File | Photo |
|---|---|
| hero-*.webp, og.jpg | https://images.unsplash.com/photo-1522202176988-66273c2fd55f |
| computer-basic-to-advance | https://unsplash.com/photos/people-working-at-university-computer-workspace-bK5t_WPETow |
| ccc | https://images.unsplash.com/photo-1434030216411-0b793f4b4173 |
| dca | https://unsplash.com/photos/a-woman-showing-a-woman-something-on-the-laptop-ukDFRP2RNA0 |
| adca | https://images.unsplash.com/photo-1513258496099-48168024aec0 |
| digital-marketing | https://unsplash.com/photos/digital-marketing-artwork-on-brown-wooden-surface-SB0WARG16HI |
| ai-tools-prompt-engineering | https://images.unsplash.com/photo-1677442136019-21780ecad995 |
| power-bi-data-analytics | https://unsplash.com/photos/graphs-of-performance-analytics-on-a-laptop-screen-JKUTrJ4vK00 |
| tally-prime-gst | https://unsplash.com/photos/person-holding-paper-near-pen-and-calculator-xoU52jUVUXA |
| python | https://images.unsplash.com/photo-1526379095098-d400fd0bf935 |
| java | https://images.unsplash.com/photo-1555066931-4365d14bab8c |
| cpp | https://images.unsplash.com/photo-1461749280684-dccba630e2f6 |

## 📞 Contact details, hours & social links
Edit the `INSTITUTE` object at the top of `src/data/instituteData.js`
(full name and short name, phone, WhatsApp number, Instagram, address, opening hours).

## 🧪 Testing

Run these before every deploy:

```bash
npm test           # unit + component tests (data files, every component, whole app) — ~30s
npm run test:e2e   # end-to-end in real browsers: iPhone Safari, Android Chrome, desktop Chrome — ~1–2 min
npm run test:all   # both
```

- **Unit/component tests** live in `src/__tests__/` (Vitest + React Testing Library). They also check the data
  files, so a typo in `instituteData.js` (wrong phone/WhatsApp format, duplicate course id, missing field) is caught.
- **End-to-end tests** live in `e2e/` (Playwright). They build the site exactly as it will be deployed and check
  layout on phone widths, tap targets, the contact sheet, Google Maps links, and accessibility (axe).
- First time on a new machine: `npx playwright install chromium webkit`.
- If an end-to-end test fails, open the report with `npx playwright show-report`.

## 🔎 SEO
- The page title and search description are in `index.html`.
- The canonical URL, link previews (WhatsApp/Facebook), the hero image preload, structured data for Google,
  `robots.txt` and `sitemap.xml` are all generated at build time from `src/data/*.js` (see `seoPlugin` in
  `vite.config.js`). Edit the data files, not the generated output.
- The live domain is `INSTITUTE.website` in `src/data/instituteData.js`.
