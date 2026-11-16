# 🎓 EduCrum Institute — Mobile-First Static Website

React + Vite + Tailwind CSS. Purely informational — no login, no backend.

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