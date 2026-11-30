# 🎓 EduCrum Institute — Mobile-First Static Website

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
  category: 'Computer',          // or 'Art', or any new name — chips update automatically
  emoji: '🖥️',
  desc: 'One line about the course.',
  duration: '3 months',
  schedule: 'Mon–Fri · 6–7 PM',
  fee: '₹5,000',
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
