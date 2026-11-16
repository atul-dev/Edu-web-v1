// ─────────────────────────────────────────────────────────
// ✏️ EDIT THIS FILE to change anything on the site.
// Add a course  → copy one { ... } block inside COURSES.
// Remove a course → delete its block. That's it.
// ─────────────────────────────────────────────────────────

export const INSTITUTE = {
  name: 'EduCrum Institute',
  tagline: 'Computer & art classes',
  phoneDisplay: '+91 98765 43210',
  phoneE164: '+919876543210',       // used for tel: links
  whatsappNumber: '919876543210',   // country code + number, no "+"
  whatsappDefaultMessage: "Hi EduCrum Institute! I'd like to know more about your classes.",
  instagramUrl: 'https://instagram.com/EduCrum.institute',
  instagramHandle: '@EduCrum.institute',
  address: '2nd Floor, Sunrise Plaza, MG Road, Pune, Maharashtra 411001',
  hours: [
    { day: 'Mon – Sat', time: '8:00 AM – 8:00 PM' },
    { day: 'Sunday', time: 'Closed' },
  ],
};

export const FEATURES = [
  'Small batches of max 12 students',
  'Patient, experienced faculty',
  'Morning & evening timings',
  'Certificate on completion',
  'Free demo class before joining',
];

// Category chips are generated automatically from these values.
export const COURSES = [
  {
    id: 'basic-computer',
    title: 'Basic Computer Course',
    category: 'Computer',
    emoji: '💻',
    desc: 'Computer fundamentals, typing & internet skills for absolute beginners.',
    duration: '2 months',
    schedule: 'Mon–Fri · 7–8 AM',
    fee: '₹3,500',
    img: 'https://images.unsplash.com/photo-1587620962405-ac9033c353ae?auto=format&fit=crop&w=900&q=70',
  },
  {
    id: 'ms-office',
    title: 'MS Office & Excel',
    category: 'Computer',
    emoji: '📊',
    desc: 'Word, PowerPoint & Excel with real office projects and practice files.',
    duration: '3 months',
    schedule: 'Mon–Fri · 6–7 PM',
    fee: '₹4,500',
    img: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=900&q=70',
  },
  {
    id: 'web-design',
    title: 'Web Design Basics',
    category: 'Computer',
    emoji: '🌐',
    desc: 'HTML, CSS & your first live website — taught step by step.',
    duration: '3 months',
    schedule: 'Tue–Sat · 5–6 PM',
    fee: '₹6,000',
    img: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=900&q=70',
  },
  {
    id: 'tally',
    title: 'Tally & Accounting',
    category: 'Computer',
    emoji: '🧾',
    desc: 'Tally Prime with GST basics — get job-ready for accounting roles.',
    duration: '3 months',
    schedule: 'Mon–Fri · 8–9 AM',
    fee: '₹5,500',
    img: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?auto=format&fit=crop&w=900&q=70',
  },
  {
    id: 'python',
    title: 'Python Basics',
    category: 'Computer',
    emoji: '🐍',
    desc: 'Learn to code with Python — logic, loops & fun mini projects.',
    duration: '3 months',
    schedule: 'Tue–Sat · 7–8 PM',
    fee: '₹6,500',
    img: 'https://images.unsplash.com/photo-1515879218367-8466d910aaa4?auto=format&fit=crop&w=900&q=70',
  },
  {
    id: 'painting',
    title: 'Painting & Watercolour',
    category: 'Art',
    emoji: '🎨',
    desc: 'Colour theory, brush control & finished paintings you take home.',
    duration: '3 months',
    schedule: 'Sat–Sun · 10–11 AM',
    fee: '₹4,000',
    img: 'https://images.unsplash.com/photo-1460661419201-fd4cecdf8a8b?auto=format&fit=crop&w=900&q=70',
  },
  {
    id: 'sketching',
    title: 'Sketching & Drawing',
    category: 'Art',
    emoji: '✏️',
    desc: 'From basic shapes to portraits — pencils, shading & perspective.',
    duration: '2 months',
    schedule: 'Sat–Sun · 11 AM–12 PM',
    fee: '₹3,000',
    img: 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=900&q=70',
  },
  {
    id: 'kids-art',
    title: 'Kids Art Studio',
    category: 'Art',
    emoji: '🖍️',
    desc: 'Playful drawing & craft sessions for ages 6–12.',
    duration: 'Ongoing',
    schedule: 'Sat · 4–5 PM',
    fee: '₹2,500/mo',
    img: 'https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=900&q=70',
  },
];