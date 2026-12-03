// ─────────────────────────────────────────────────────────
// ✏️ EDIT THIS FILE to change anything on the site.
// Add a course  → copy one { ... } block inside COURSES.
// Remove a course → delete its block. That's it.
// ─────────────────────────────────────────────────────────

export const INSTITUTE = {
  name: 'Digitrum Institute',
  tagline: 'Computer, digital marketing & AI courses in Dehradun',
  city: 'Dehradun',
  website: 'https://www.digitrum.in',
  phoneDisplay: '+91 98765 43210',
  phoneE164: '+919876543210',       // used for tel: links
  whatsappNumber: '919876543210',   // country code + number, no "+"
  whatsappDefaultMessage: "Hi Digitrum Institute! I'd like to know more about your classes.",
  instagramUrl: 'https://instagram.com/Digitrum.institute',
  instagramHandle: '@Digitrum.institute',
  address: '727J+4R3, New Canal Rd, Mothrowala, Dehradun, Uttarakhand 248121',
  hours: [
    { day: 'Mon – Fri', time: '11:00 AM – 6:00 PM' },
    { day: 'Saturday,Sunday', time: 'Closed' },
  ],
};

export const FEATURES = [
  'Certified & authorized training centre',
  'AI-enabled learning in every course',
  'Small batches of max 12 students',
  'Patient, experienced faculty',
  'Morning & evening timings',
  'Certificate on completion',
  'Free demo class before joining',
];

// Category chips are generated automatically from these values.
// ✏️ Durations and batch timings are placeholders — update them to the real ones.
const IMG = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=70`;

export const COURSES = [
  {
    id: 'computer-basic-to-advance',
    title: 'Computer Basic to Advance',
    category: 'Computer',
    emoji: '💻',
    desc: 'From computer fundamentals, typing & internet to MS Office, Excel and everyday advanced skills.',
    duration: '3 months',
    schedule: 'Morning & evening batches',
    img: IMG('1488590528505-98d2b5aba04b'),
  },
  {
    id: 'dca-adca-ccc',
    title: 'DCA | ADCA | CCC',
    category: 'Computer',
    emoji: '🎓',
    desc: 'Diploma courses in computer applications and CCC exam preparation, with a certificate.',
    duration: '3–12 months',
    schedule: 'Morning & evening batches',
    img: IMG('1498050108023-c5249f4df085'),
  },
  {
    id: 'digital-marketing',
    title: 'Digital Marketing',
    category: 'Digital & AI',
    emoji: '📈',
    desc: 'SEO, social media, Google Ads & content marketing — with live campaigns on real accounts.',
    duration: '3 months',
    schedule: 'Morning & evening batches',
    img: IMG('1460925895917-afdab827c52f'),
  },
  {
    id: 'ai-tools-prompt-engineering',
    title: 'AI Tools & Prompt Engineering',
    category: 'Digital & AI',
    emoji: '🤖',
    desc: 'Use ChatGPT and other AI tools for study, work and business, and learn to write prompts that get results.',
    duration: '2 months',
    schedule: 'Morning & evening batches',
    img: IMG('1677442136019-21780ecad995'),
  },
  {
    id: 'power-bi-data-analytics',
    title: 'Power BI & Data Analytics',
    category: 'Digital & AI',
    emoji: '📊',
    desc: 'Clean data in Excel, build Power BI dashboards and turn numbers into clear reports.',
    duration: '3 months',
    schedule: 'Morning & evening batches',
    img: IMG('1551288049-bebda4e38f71'),
  },
  {
    id: 'tally-prime-gst',
    title: 'Tally Prime with GST',
    category: 'Accounting',
    emoji: '🧾',
    desc: 'Tally Prime, GST, billing & inventory — get job-ready for accounting roles.',
    duration: '3 months',
    schedule: 'Morning & evening batches',
    img: IMG('1554224155-6726b3ff858f'),
  },
  {
    id: 'java-python-cpp',
    title: 'Java | Python | C++',
    category: 'Programming',
    emoji: '🐍',
    desc: 'Learn to code from scratch — logic, loops, OOP & mini projects in Java, Python or C++.',
    duration: '3 months per language',
    schedule: 'Morning & evening batches',
    img: IMG('1515879218367-8466d910aaa4'),
  },
  {
    id: 'spoken-english-kids',
    title: 'Spoken English (for Kids)',
    category: 'Kids',
    emoji: '🗣️',
    desc: 'Fun speaking, reading & confidence-building sessions that help kids speak English fluently.',
    duration: 'Ongoing',
    schedule: 'Weekend batches',
    img: IMG('1503676260728-1c00da094a0b'),
  },
];
