// ─────────────────────────────────────────────────────────
// ✏️ EDIT THIS FILE to change anything on the site.
// Add a course  → copy one { ... } block inside COURSES.
// Remove a course → delete its block. That's it.
// The details shown when a course card is tapped (overview, syllabus,
// who it's for, outcomes) live in the same block.
// ─────────────────────────────────────────────────────────

export const INSTITUTE = {
  name: 'Digitrum Computer & Digital Marketing Academy', // as on the board
  shortName: 'Digitrum', // logo, page title and short messages
  tagline: 'Computer, digital marketing & AI courses in Dehradun',
  city: 'Dehradun',
  website: 'https://www.digitrum.in',
  phoneDisplay: '+91 87440 75807',
  phoneE164: '+918744075807',       // used for tel: links
  whatsappNumber: '918744075807',   // country code + number, no "+"
  whatsappDefaultMessage: "Hi Digitrum! I'd like to know more about your courses.",
  instagramUrl: 'https://instagram.com/Digitrum.institute',
  instagramHandle: '@Digitrum.institute',
  address: '727J+4R3, New Canal Rd, Mothrowala, Dehradun, Uttarakhand 248121',
  hours: [
    { day: 'Mon – Fri', time: '11:00 AM – 6:00 PM' },
    { day: 'Saturday, Sunday', time: 'Closed' },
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
// Images live in public/images/courses/ (800×500 WebP, see README → Images).
// ✏️ Durations and batch timings are typical values — change them to your real ones.
export const COURSES = [
  {
    id: 'computer-basic-to-advance',
    title: 'Computer Basic to Advance',
    category: 'Computer',
    emoji: '💻',
    desc: 'From computer fundamentals, typing & internet to MS Office, Excel and everyday advanced skills.',
    duration: '3 months',
    schedule: 'Morning & evening batches',
    img: '/images/courses/computer-basic-to-advance.webp',
    level: 'Beginner — no experience needed',
    overview:
      'Start from switching on a computer and finish confident with the tools every office, college and home uses. Every class is hands-on: you practise on your own computer while the teacher guides you step by step.',
    syllabus: [
      'Computer fundamentals: hardware, software, files & folders',
      'Windows: settings, shortcuts and keeping your PC healthy',
      'Typing practice in English & Hindi for speed and accuracy',
      'MS Word: letters, resumes, tables & printing',
      'MS Excel: formulas, charts, sorting & basic reports',
      'MS PowerPoint: clean, simple presentations',
      'Internet & email: Gmail, Google Drive, online forms and safe browsing',
      'Digital payments, DigiLocker and staying safe from online fraud',
      'Advanced: Google Sheets & Docs, shortcuts and AI helpers for daily work',
    ],
    suitableFor: [
      'Complete beginners of any age',
      'Students after 10th or 12th',
      'Homemakers and job seekers who need computer skills',
      'Shop owners and working professionals',
    ],
    outcomes: [
      'Use a computer and the internet confidently on your own',
      'Make documents, spreadsheets and presentations for work or college',
      'Strong base for DCA, Tally, digital marketing or programming',
    ],
  },
  {
    id: 'dca-adca-ccc',
    title: 'DCA | ADCA | CCC',
    category: 'Computer',
    emoji: '🎓',
    desc: 'Diploma courses in computer applications and CCC exam preparation, with a certificate.',
    duration: '3–12 months',
    schedule: 'Morning & evening batches',
    img: '/images/courses/dca-adca-ccc.webp',
    level: 'Beginner to intermediate',
    overview:
      'Three recognised paths depending on your goal. CCC (Course on Computer Concepts, conducted by NIELIT) is often asked for in government jobs. DCA is a 6-month diploma in computer applications, and ADCA is the 12-month advanced diploma that adds accounting, web and programming.',
    syllabus: [
      'CCC (about 3 months): computer basics, operating system, word processing, spreadsheets, presentations, internet, email, digital financial services and cyber security',
      'CCC exam practice: mock tests in the real format (100 objective questions in 90 minutes)',
      'DCA (6 months): computer fundamentals, MS Office, internet, typing and an introduction to Tally',
      'DCA: basic database concepts and a small practical project',
      'ADCA (12 months): everything in DCA, plus Tally Prime with GST',
      'ADCA: HTML & CSS web pages, Photoshop basics and programming fundamentals',
      'ADCA: final project and viva preparation',
    ],
    suitableFor: [
      'Students preparing for government jobs that ask for CCC',
      'Students after 10th or 12th who want a computer diploma',
      'Graduates who want a computer qualification on their resume',
    ],
    outcomes: [
      'A certificate or diploma you can add to job applications',
      'Ready for the NIELIT CCC exam',
      'Job-ready for data entry, computer operator and office assistant roles',
    ],
  },
  {
    id: 'digital-marketing',
    title: 'Digital Marketing',
    category: 'Digital & AI',
    emoji: '📈',
    desc: 'SEO, social media, Google Ads & content marketing — with live campaigns on real accounts.',
    duration: '3 months',
    schedule: 'Morning & evening batches',
    img: '/images/courses/digital-marketing.webp',
    level: 'Beginner — basic computer use is enough',
    overview:
      'Learn how businesses find customers online, then do it yourself. You build and run real campaigns, track the results and finish with a portfolio you can show employers or clients.',
    syllabus: [
      'Digital marketing fundamentals and how customers search and buy online',
      'Website basics: build a WordPress site without coding',
      'SEO: keyword research, on-page SEO, technical SEO and local SEO',
      'Google Business Profile: rank in Google Maps for local searches',
      'Social media marketing: Instagram, Facebook, YouTube and LinkedIn',
      'Meta Ads and Google Ads: targeting, budgets and campaign setup',
      'Content marketing, Canva design and short-form video',
      'Email & WhatsApp marketing',
      'Google Analytics 4 and reporting results',
      'AI tools for content, ads and research',
      'Freelancing: finding clients and pricing your work',
    ],
    suitableFor: [
      'Students and graduates who want a career in marketing',
      'Business owners who want more customers online',
      'Freelancers and content creators',
    ],
    outcomes: [
      'Run SEO, social media and ad campaigns on your own',
      'A portfolio of live projects',
      'Ready for roles like digital marketing executive, SEO executive or social media manager, or freelancing',
    ],
  },
  {
    id: 'ai-tools-prompt-engineering',
    title: 'AI Tools & Prompt Engineering',
    category: 'Digital & AI',
    emoji: '🤖',
    desc: 'Use ChatGPT and other AI tools for study, work and business, and learn to write prompts that get results.',
    duration: '2 months',
    schedule: 'Morning & evening batches',
    img: '/images/courses/ai-tools-prompt-engineering.webp',
    level: 'Beginner — basic computer use is enough',
    overview:
      'AI is changing how every job is done. This practical course teaches you to use the leading AI assistants and tools well, so you work faster and better, and to check their answers instead of trusting them blindly.',
    syllabus: [
      'How AI chatbots work, what they are good at and where they go wrong',
      'Using ChatGPT, Gemini, Claude and Copilot',
      'Prompt engineering: roles, context, examples and step-by-step instructions',
      'AI for writing: emails, reports, resumes and social media posts',
      'AI for Excel and data: formulas, summaries and charts',
      'AI image, presentation and video tools',
      'AI for study and research, and checking facts',
      'Automating everyday tasks with AI',
      'Safe and responsible use: privacy, copyright and misinformation',
      'Final project: an AI workflow for your own study, job or business',
    ],
    suitableFor: [
      'Students, teachers and working professionals',
      'Business owners and freelancers',
      'Anyone curious about AI — no coding needed',
    ],
    outcomes: [
      'Get reliable, useful results from AI tools',
      'Save hours every week on writing, research and office work',
      'Show AI skills that employers now look for',
    ],
  },
  {
    id: 'power-bi-data-analytics',
    title: 'Power BI & Data Analytics',
    category: 'Digital & AI',
    emoji: '📊',
    desc: 'Clean data in Excel, build Power BI dashboards and turn numbers into clear reports.',
    duration: '3 months',
    schedule: 'Morning & evening batches',
    img: '/images/courses/power-bi-data-analytics.webp',
    level: 'Intermediate — comfortable with basic Excel',
    overview:
      'Companies collect lots of data but need people who can make sense of it. Learn to clean data, analyse it and present it in interactive dashboards using Excel and Microsoft Power BI, working with real business datasets.',
    syllabus: [
      'Advanced Excel: lookups (VLOOKUP/XLOOKUP), pivot tables and data cleaning',
      'Data analytics basics: asking the right questions of data',
      'Power BI Desktop: connecting to Excel, CSV and other data sources',
      'Power Query: cleaning and transforming data',
      'Data modelling and relationships',
      'DAX: calculated columns and measures',
      'Charts, visuals and interactive dashboards',
      'Publishing and sharing reports in Power BI Service',
      'SQL basics for analysts',
      'Capstone project: a complete sales or HR dashboard',
    ],
    suitableFor: [
      'Graduates and B.Com, BBA or BCA students',
      'Working professionals in accounts, sales, HR or operations',
      'Anyone aiming for a data analyst role',
    ],
    outcomes: [
      'Build professional Power BI dashboards from raw data',
      'A portfolio project to show in interviews',
      'Ready for roles like data analyst, MIS executive or business analyst',
    ],
  },
  {
    id: 'tally-prime-gst',
    title: 'Tally Prime with GST',
    category: 'Accounting',
    emoji: '🧾',
    desc: 'Tally Prime, GST, billing & inventory — get job-ready for accounting roles.',
    duration: '3 months',
    schedule: 'Morning & evening batches',
    img: '/images/courses/tally-prime-gst.webp',
    level: 'Beginner — no accounting background needed',
    overview:
      'Tally Prime is the accounting software used by most small and medium businesses in India. Learn accounting from the basics, then do real bookkeeping, GST billing and returns in Tally, just as you would in an office.',
    syllabus: [
      'Accounting basics: golden rules, journal, ledger and trial balance',
      'Tally Prime setup: company creation, ledgers and groups',
      'Voucher entry: sales, purchase, payment, receipt and contra',
      'Inventory: stock items, godowns and batches',
      'GST: registration, tax rates, GST invoices and e-way bills',
      'GST returns: GSTR-1 and GSTR-3B',
      'TDS basics',
      'Payroll: employees, salary and attendance',
      'Bank reconciliation',
      'Reports: balance sheet, profit & loss and stock summary',
    ],
    suitableFor: [
      'Commerce students (12th, B.Com, M.Com)',
      'Job seekers aiming for accounting roles',
      'Shop and business owners who want to manage their own accounts',
    ],
    outcomes: [
      'Maintain complete books of accounts in Tally Prime',
      'Make GST bills and prepare GST returns',
      'Job-ready for accountant, accounts assistant and billing executive roles',
    ],
  },
  {
    id: 'java-python-cpp',
    title: 'Java | Python | C++',
    category: 'Programming',
    emoji: '🐍',
    desc: 'Learn to code from scratch — logic, loops, OOP & mini projects in Java, Python or C++.',
    duration: '3 months per language',
    schedule: 'Morning & evening batches',
    img: '/images/courses/java-python-cpp.webp',
    level: 'Beginner — no coding experience needed',
    overview:
      'Pick one language or learn all three. Every course starts from zero, builds strong problem-solving skills and ends with projects. Python is great for beginners, data and AI; Java for apps and placements; C++ for school and college syllabus and competitive coding.',
    syllabus: [
      'Programming logic, flowcharts and problem solving',
      'Variables, data types and operators',
      'Conditions, loops and functions',
      'Arrays, strings and collections (lists, dictionaries)',
      'Object-oriented programming: classes, objects, inheritance and polymorphism',
      'File handling and exception handling',
      'Python extras: libraries and simple automation',
      'Java extras: collections framework and basic GUI',
      'C++ extras: pointers and the STL',
      'Mini projects and interview / exam questions',
    ],
    suitableFor: [
      'School students (Class 9–12 computer science)',
      'BCA, B.Tech and MCA students',
      'Anyone starting a career in software',
    ],
    outcomes: [
      'Write and debug programs on your own',
      'Strong base for college exams, placements and coding interviews',
      'Projects you can put on GitHub and your resume',
    ],
  },
  {
    id: 'spoken-english-kids',
    title: 'Spoken English (for Kids)',
    category: 'Kids',
    emoji: '🗣️',
    desc: 'Fun speaking, reading & confidence-building sessions that help kids speak English fluently.',
    duration: 'Ongoing',
    schedule: 'Weekend batches',
    img: '/images/courses/spoken-english-kids.webp',
    level: 'Ages 6–14, grouped by level',
    overview:
      'Kids learn to speak English naturally and without fear through games, stories and conversation, not rote learning. Small groups mean every child gets plenty of time to speak.',
    syllabus: [
      'Phonics and correct pronunciation',
      'Everyday vocabulary and useful phrases',
      'Simple grammar through speaking, not memorising',
      'Reading aloud and storytelling',
      'Conversation practice and role-play',
      'Show-and-tell, poems and short speeches',
      'Listening skills with stories and videos',
      'Building confidence for school presentations and interviews',
    ],
    suitableFor: [
      'Children aged 6–14',
      'Kids who understand English but hesitate to speak',
      'Parents who want their child to be confident at school',
    ],
    outcomes: [
      'Speaks English with confidence in class and outside',
      'Better pronunciation, vocabulary and reading',
      'More confident in school presentations and competitions',
    ],
  },
];
