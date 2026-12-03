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
  category: 'Computer',          // or 'Digital & AI', 'Kids', or any new name — chips update automatically
  emoji: '🖥️',
  desc: 'One line about the course.',
  duration: '3 months',
  schedule: 'Mon–Fri · 6–7 PM',
  img: '/images/courses/new-course.jpg',   // or any https:// image URL
},
```

**Remove** — delete that course's `{ ... }` block.

## 🖼️ Using your own images
Put image files in `public/images/courses/` (create the folder if needed) and reference
them as `/images/courses/<file>.jpg`. Keep images small (ideally under 300 KB, ~900px wide) —
large photos straight from a phone camera slow the site down a lot.

## 📞 Contact details, hours & social links
Edit the `INSTITUTE` object at the top of `src/data/instituteData.js`
(name, phone, WhatsApp number, Instagram, address, opening hours).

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
