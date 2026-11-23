import { PortfolioData } from './types/portfolio.js';
import crypto from 'crypto';

export function hashPassword(password: string, salt: string = 'hanzla_secure_salt_2026'): string {
  return crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
}

export const initialPortfolioData: PortfolioData = {
  admin: {
    id: 'admin-1',
    username: 'admin',
    email: 'mhuziafa2009@gmail.com',
    // Hash of 'admin1234' with hanzla_secure_salt_2026
    passwordHash: hashPassword('admin1234'),
    lastLogin: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  },
  profile: {
    fullName: 'Hanzla',
    username: 'hanzla_dev',
    professionalTitle: 'Student | Python Developer | Aspiring Engineer',
    tagline: 'Engineering Ideas. Building the Future.',
    shortBio: 'Student and aspiring engineer from Pakistan with a passion for programming, artificial intelligence, and aerospace engineering.',
    fullBio: "I'm Hanzla, a student and aspiring engineer from Pakistan with a passion for programming, artificial intelligence, and engineering innovation.\n\nI enjoy learning through practical projects and exploring technologies that solve real-world problems.\n\nMy current journey focuses on Python development, web technologies, and AI automation, while my long-term ambition is to pursue Aerospace Engineering.",
    location: 'Pakistan',
    email: 'mhuziafa2009@gmail.com',
    availability: 'Open to Learning & Collaborations',
    ambition: 'Aerospace Engineering',
    currentClass: 'Class 10 · Punjab Board',
    academicPerformance: '96% (Class 9)',
    avatarUrl: '/images/hanzla_avatar.jpg',
    coverUrl: '/images/proj_hanzla_dev.jpg',
    resumeUrl: '#',
    socials: {
      github: 'https://github.com',
      linkedin: 'https://linkedin.com',
      website: 'https://hanzla.dev',
    },
    skillsSummary: [
      'Python Development',
      'Artificial Intelligence & Automation',
      'Web Development (HTML/CSS/JS)',
      'Aerospace Engineering & Flight Tech',
      'Flask & SQLite Backends'
    ]
  },
  education: [
    {
      id: 'edu-class-10',
      institution: 'Punjab Board, Pakistan',
      degree: 'Class 10 (Secondary School Certificate)',
      subject: 'Science & Computer Studies',
      startYear: '2024',
      endYear: '2026',
      currentlyStudying: true,
      marksCgpa: '96% (Class 9 Academic Performance)',
      description: 'Currently enrolled in Class 10 under the Punjab Board, Pakistan. Achieved 96% academic performance in Class 9 examinations with strong fundamentals in mathematics, science, and computer studies.',
      institutionLogo: '',
      location: 'Punjab, Pakistan',
      displayOrder: 1,
      isPublished: true,
      createdAt: '2025-01-01T00:00:00.000Z'
    }
  ],
  projects: [
    {
      id: 'proj-hanzla-dev',
      title: 'HANZLA.DEV',
      slug: 'hanzla-dev-portfolio-cms',
      shortDescription: 'My personal portfolio platform featuring a modern responsive interface, backend architecture, database integration, project management and administrative dashboard.',
      fullDescription: 'My personal portfolio platform featuring a modern responsive interface, backend architecture, database integration, project management and administrative dashboard.\n\nBuilt using React 19, TypeScript, Tailwind CSS, Vite, and an Express.js / Node.js backend with atomic disk persistence. Features a fully custom administrative CMS allowing dynamic management of profile details, education, skills, projects, achievements, and contact inquiries without hardcoding.',
      thumbnailUrl: '/images/proj_hanzla_dev.jpg',
      gallery: [
        '/images/proj_hanzla_dev.jpg'
      ],
      technologies: ['React 19', 'TypeScript', 'Tailwind CSS', 'Vite', 'Express.js', 'Node.js'],
      category: 'Web Development',
      status: 'Active',
      isFeatured: true,
      isPublished: true,
      displayOrder: 1,
      githubUrl: '',
      liveDemoUrl: '',
      createdAt: '2026-02-01T00:00:00.000Z',
      updatedAt: '2026-02-15T00:00:00.000Z'
    },
    {
      id: 'proj-hanzlas-ai',
      title: "Hanzla's AI",
      slug: 'hanzlas-ai-desktop-assistant',
      shortDescription: 'A personal Windows desktop AI assistant based on an adapted open-source foundation, with plans for local AI chat, voice interaction, PC control and file management.',
      fullDescription: "A personal Windows desktop AI assistant based on an adapted open-source foundation, with plans for local AI chat, voice interaction, PC control and file management.\n\nOpen-Source Attribution:\nBuilt upon an adapted open-source speech recognition and audio processing foundation. Full credit to the original open-source community developers whose work inspired and enabled this project. Never claimed as a 100% ground-up creation.\n\nCompleted Features:\n• Microphone speech recognition & voice input parsing\n• Audio text-to-speech output feedback\n• Windows OS command integration (app launching & controls)\n\nPlanned Features:\n• Local AI chat & offline reasoning models\n• Intelligent PC control & window automation\n• Smart local file search & organization",
      openSourceCredit: 'Adapted from open-source speech recognition and desktop assistant libraries. Credit to original community developers.',
      completedFeatures: [
        'Voice recognition and microphone audio capture',
        'Text-to-speech synthesized audio responses',
        'Basic Windows OS command execution'
      ],
      plannedFeatures: [
        'Local AI chat and reasoning integration',
        'Intelligent hands-free PC automation',
        'Smart file search and organization'
      ],
      thumbnailUrl: '/images/proj_hanzlas_ai.jpg',
      gallery: [
        '/images/proj_hanzlas_ai.jpg'
      ],
      technologies: ['Python', 'Windows Desktop API', 'SpeechRecognition', 'AI Automation'],
      category: 'AI & Automation',
      status: 'In Development',
      isFeatured: true,
      isPublished: true,
      displayOrder: 2,
      githubUrl: '',
      liveDemoUrl: '',
      createdAt: '2026-01-10T00:00:00.000Z',
      updatedAt: '2026-02-10T00:00:00.000Z'
    },
    {
      id: 'proj-python-news',
      title: 'Python News Application',
      slug: 'python-news-application',
      shortDescription: 'A Python-powered news application supporting topic-based news browsing and API integration.',
      fullDescription: 'A Python-powered news application supporting topic-based news browsing and API integration using the Requests library and NewsAPI.\n\nFetches and structures live news headlines across categories like Technology, Science, Business, and General news. Implements robust network error handling, rate-limit awareness, and structured terminal/console outputs for easy reading.',
      thumbnailUrl: '/images/proj_python_news.jpg',
      gallery: [
        '/images/proj_python_news.jpg'
      ],
      technologies: ['Python', 'Requests', 'NewsAPI', 'JSON'],
      category: 'Python Development',
      status: 'Completed',
      isFeatured: true,
      isPublished: true,
      displayOrder: 3,
      githubUrl: '',
      liveDemoUrl: '',
      createdAt: '2025-11-20T00:00:00.000Z',
      updatedAt: '2025-12-05T00:00:00.000Z'
    },
    {
      id: 'proj-pakistan-theme',
      title: 'Pakistan Theme Website',
      slug: 'pakistan-theme-website',
      shortDescription: 'A Pakistan-themed web project showcasing frontend development and visual design.',
      fullDescription: 'A Pakistan-themed web project showcasing frontend development and visual design. Dedicated to celebrating the culture, geography, landscapes, and landmarks of Pakistan.\n\nBuilt with clean semantic HTML5, modern CSS3 styling, responsive layouts, and interactive navigation. Deployed and verified live on Netlify.',
      thumbnailUrl: '/images/proj_pakistan_theme.jpg',
      gallery: [
        '/images/proj_pakistan_theme.jpg'
      ],
      technologies: ['HTML5', 'CSS3', 'JavaScript', 'Responsive Design', 'Netlify'],
      category: 'Web Development',
      status: 'Completed',
      isFeatured: true,
      isPublished: true,
      displayOrder: 4,
      liveDemoUrl: 'https://hanzlaproject9th.netlify.app',
      githubUrl: '',
      createdAt: '2025-09-15T00:00:00.000Z',
      updatedAt: '2025-10-01T00:00:00.000Z'
    },
    {
      id: 'proj-ai-web-store',
      title: 'AI-Assisted Web Store',
      slug: 'ai-assisted-web-store',
      shortDescription: 'An AI-assisted web store project exploring modern e-commerce user interface design and web development concepts.',
      fullDescription: 'An AI-assisted web store project exploring modern e-commerce user interface design and web development concepts.\n\nExplores product catalog presentation, responsive item cards, and interactive shopping cart concepts crafted with the assistance of AI development tools. Live demo link can be updated through the administrative dashboard once verified.',
      thumbnailUrl: '/images/proj_web_store.jpg',
      gallery: [
        '/images/proj_web_store.jpg'
      ],
      technologies: ['HTML5', 'CSS3', 'JavaScript', 'AI Tools'],
      category: 'Web Development',
      status: 'Completed',
      isFeatured: true,
      isPublished: true,
      displayOrder: 5,
      liveDemoUrl: '',
      githubUrl: '',
      createdAt: '2025-10-15T00:00:00.000Z',
      updatedAt: '2025-11-01T00:00:00.000Z'
    },
    // Archived / Hidden projects preserved in database for recordkeeping (isPublished: false)
    {
      id: 'proj-archived-birthday',
      title: 'Birthday Website',
      slug: 'birthday-website',
      shortDescription: 'Celebratory personal interactive greeting web page.',
      fullDescription: 'Archived project preserved in records.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=800&q=80',
      gallery: [],
      technologies: ['HTML', 'CSS', 'JavaScript'],
      category: 'Web Development',
      status: 'Completed',
      isFeatured: false,
      isPublished: false,
      displayOrder: 99,
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z'
    },
    {
      id: 'proj-archived-old-portfolio',
      title: 'Previous Personal Portfolio',
      slug: 'previous-personal-portfolio',
      shortDescription: 'Early personal portfolio prototype.',
      fullDescription: 'Archived project preserved in records.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80',
      gallery: [],
      technologies: ['HTML', 'CSS', 'JavaScript'],
      category: 'Web Development',
      status: 'Completed',
      isFeatured: false,
      isPublished: false,
      displayOrder: 100,
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z'
    },
    {
      id: 'proj-archived-qr-generator',
      title: 'QR Code Generator',
      slug: 'qr-code-generator',
      shortDescription: 'Python QR code generation utility.',
      fullDescription: 'Archived project preserved in records.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1595079672139-545c08ff95e7?auto=format&fit=crop&w=800&q=80',
      gallery: [],
      technologies: ['Python', 'qrcode'],
      category: 'Python Development',
      status: 'Completed',
      isFeatured: false,
      isPublished: false,
      displayOrder: 101,
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z'
    },
    {
      id: 'proj-archived-tkinter-calc',
      title: 'Tkinter Calculator',
      slug: 'tkinter-calculator',
      shortDescription: 'Desktop graphical calculator built with Python Tkinter.',
      fullDescription: 'Archived project preserved in records.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1587145820266-a5951ee6f620?auto=format&fit=crop&w=800&q=80',
      gallery: [],
      technologies: ['Python', 'Tkinter'],
      category: 'Python Development',
      status: 'Completed',
      isFeatured: false,
      isPublished: false,
      displayOrder: 102,
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z'
    },
    {
      id: 'proj-archived-clear-clutter',
      title: 'Clear Clutter',
      slug: 'clear-clutter',
      shortDescription: 'Automated file sorting and directory cleanup script.',
      fullDescription: 'Archived project preserved in records.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80',
      gallery: [],
      technologies: ['Python', 'os', 'shutil'],
      category: 'Python Development',
      status: 'Completed',
      isFeatured: false,
      isPublished: false,
      displayOrder: 103,
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z'
    },
    {
      id: 'proj-archived-pdf-merger',
      title: 'PDF Merger',
      slug: 'pdf-merger',
      shortDescription: 'Python script to merge multiple PDF documents.',
      fullDescription: 'Archived project preserved in records.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1568667256549-094345857637?auto=format&fit=crop&w=800&q=80',
      gallery: [],
      technologies: ['Python', 'PyPDF2'],
      category: 'Python Development',
      status: 'Completed',
      isFeatured: false,
      isPublished: false,
      displayOrder: 104,
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z'
    },
    {
      id: 'proj-archived-atm-sim',
      title: 'ATM Simulation',
      slug: 'atm-simulation',
      shortDescription: 'Object-oriented Python banking simulation.',
      fullDescription: 'Archived project preserved in records.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1563013544-824ae1b704d3?auto=format&fit=crop&w=800&q=80',
      gallery: [],
      technologies: ['Python', 'OOP'],
      category: 'Python Development',
      status: 'Completed',
      isFeatured: false,
      isPublished: false,
      displayOrder: 105,
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z'
    },
    {
      id: 'proj-archived-file-downloader',
      title: 'File Downloader',
      slug: 'file-downloader',
      shortDescription: 'Asynchronous file downloading utility.',
      fullDescription: 'Archived project preserved in records.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80',
      gallery: [],
      technologies: ['Python', 'Requests'],
      category: 'Python Development',
      status: 'Completed',
      isFeatured: false,
      isPublished: false,
      displayOrder: 106,
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z'
    },
    {
      id: 'proj-archived-tts-shoutout',
      title: 'Text-to-Speech Shoutout',
      slug: 'text-to-speech-shoutout',
      shortDescription: 'Text to speech synthesis script.',
      fullDescription: 'Archived project preserved in records.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=800&q=80',
      gallery: [],
      technologies: ['Python', 'pyttsx3'],
      category: 'Python Development',
      status: 'Completed',
      isFeatured: false,
      isPublished: false,
      displayOrder: 107,
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z'
    },
    {
      id: 'proj-archived-water-reminder',
      title: 'Water Reminder',
      slug: 'water-reminder',
      shortDescription: 'Desktop notification reminder for hydration.',
      fullDescription: 'Archived project preserved in records.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1548839140-29a749e1bc4e?auto=format&fit=crop&w=800&q=80',
      gallery: [],
      technologies: ['Python', 'plyer'],
      category: 'Python Development',
      status: 'Completed',
      isFeatured: false,
      isPublished: false,
      displayOrder: 108,
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z'
    },
    {
      id: 'proj-archived-book-library',
      title: 'Book & Library Classes',
      slug: 'book-and-library-classes',
      shortDescription: 'Library inventory management using object-oriented Python.',
      fullDescription: 'Archived project preserved in records.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=800&q=80',
      gallery: [],
      technologies: ['Python', 'OOP'],
      category: 'Python Development',
      status: 'Completed',
      isFeatured: false,
      isPublished: false,
      displayOrder: 109,
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z'
    },
    {
      id: 'proj-archived-webp-converter',
      title: 'WebP Image Converter',
      slug: 'webp-image-converter',
      shortDescription: 'Batch image conversion utility for WebP optimization.',
      fullDescription: 'Archived project preserved in records.',
      thumbnailUrl: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=800&q=80',
      gallery: [],
      technologies: ['Python', 'Pillow'],
      category: 'Python Development',
      status: 'Completed',
      isFeatured: false,
      isPublished: false,
      displayOrder: 110,
      createdAt: '2025-01-01T00:00:00.000Z',
      updatedAt: '2025-01-01T00:00:00.000Z'
    }
  ],
  skills: [
    {
      id: 'skill-python',
      name: 'Python',
      category: 'Core Programming',
      description: 'Python 3 fundamentals, scripting, automation, object-oriented programming, and algorithmic problem solving.',
      badge: 'Active Practice',
      iconName: 'terminal',
      displayOrder: 1,
      isVisible: true
    },
    {
      id: 'skill-html',
      name: 'HTML',
      category: 'Web Development',
      description: 'Semantic HTML5 structure, accessible markup, document hierarchy, and modern web standards.',
      badge: 'Applied in Projects',
      iconName: 'code',
      displayOrder: 2,
      isVisible: true
    },
    {
      id: 'skill-css',
      name: 'CSS',
      category: 'Web Development',
      description: 'Modern CSS3, responsive layouts, Flexbox, Grid, transitions, and utility-first Tailwind CSS styling.',
      badge: 'Applied in Projects',
      iconName: 'palette',
      displayOrder: 3,
      isVisible: true
    },
    {
      id: 'skill-javascript',
      name: 'JavaScript',
      category: 'Web Development',
      description: 'Modern ES6+ syntax, asynchronous programming, DOM manipulation, and interactive web behavior.',
      badge: 'Applied in Projects',
      iconName: 'zap',
      displayOrder: 4,
      isVisible: true
    },
    {
      id: 'skill-flask',
      name: 'Flask',
      category: 'Backend Development',
      description: 'Lightweight Python web framework, application routing, blueprints, templates, and RESTful endpoints.',
      badge: 'Coursework & Projects',
      iconName: 'server',
      displayOrder: 5,
      isVisible: true
    },
    {
      id: 'skill-sqlite',
      name: 'SQLite',
      category: 'Databases',
      description: 'Relational data modeling, SQL queries, table creation, CRUD operations, and lightweight file persistence.',
      badge: 'Applied in Projects',
      iconName: 'database',
      displayOrder: 6,
      isVisible: true
    },
    {
      id: 'skill-git',
      name: 'Git and GitHub',
      category: 'Dev Tools & VCS',
      description: 'Version control, repository management, commit tracking, branching, and open-source collaboration.',
      badge: 'Daily Workflow',
      iconName: 'workflow',
      displayOrder: 7,
      isVisible: true
    },
    {
      id: 'skill-rest-api',
      name: 'REST API Integration',
      category: 'Networking & APIs',
      description: 'HTTP request methods, JSON data parsing, working with external web APIs (e.g., NewsAPI), and error handling.',
      badge: 'Applied in Projects',
      iconName: 'layers',
      displayOrder: 8,
      isVisible: true
    },
    {
      id: 'skill-ai-automation',
      name: 'AI & Automation Fundamentals',
      category: 'AI & Automation',
      description: 'Desktop automation scripts, speech recognition interfaces, prompt engineering, and voice assistant prototypes.',
      badge: 'Hands-On Learning',
      iconName: 'bot',
      displayOrder: 9,
      isVisible: true
    }
  ],
  skillCategories: [
    { id: 'cat-all', name: 'All', displayOrder: 1 },
    { id: 'cat-core', name: 'Core Programming', displayOrder: 2 },
    { id: 'cat-web', name: 'Web Development', displayOrder: 3 },
    { id: 'cat-backend', name: 'Backend Development', displayOrder: 4 },
    { id: 'cat-db', name: 'Databases', displayOrder: 5 },
    { id: 'cat-tools', name: 'Dev Tools & VCS', displayOrder: 6 },
    { id: 'cat-api', name: 'Networking & APIs', displayOrder: 7 },
    { id: 'cat-ai', name: 'AI & Automation', displayOrder: 8 }
  ],
  experience: [],
  certifications: [],
  achievements: [
    {
      id: 'ach-100-days-python',
      title: "Completed CodeWithHarry's 100 Days of Python",
      organization: 'CodeWithHarry',
      year: '2025',
      awardType: 'Milestone',
      description: "Completed the comprehensive 100 Days of Python curriculum, mastering language fundamentals, object-oriented programming, file I/O, automation scripts, and practical mini-projects.",
      badgeIcon: 'Award',
      displayOrder: 1,
      isPublished: true
    },
    {
      id: 'ach-coursera-python',
      title: 'Completed Coursera Python Crash Course',
      organization: 'Coursera',
      year: '2025',
      awardType: 'Milestone',
      description: 'Completed Coursera Python programming course focusing on data structures, loops, functions, syntax, and foundational algorithmic problem-solving.',
      badgeIcon: 'Award',
      displayOrder: 2,
      isPublished: true
    },
    {
      id: 'ach-ai-engineering',
      title: 'Completed Three Modules of AI for Engineering',
      organization: 'Independent Technical Study',
      year: '2026',
      awardType: 'Milestone',
      description: 'Completed three specialized modules exploring artificial intelligence principles, computational modeling, and engineering automation concepts.',
      badgeIcon: 'Award',
      displayOrder: 3,
      isPublished: true
    }
  ],
  services: [
    {
      id: 'srv-python-automation',
      title: 'Basic Python Automation',
      slug: 'basic-python-automation',
      tagline: 'Streamline repetitive daily tasks with custom Python scripts',
      description: 'Custom Python scripts to automate routine desktop tasks, file processing, scheduled operations, and data extraction.',
      features: [
        'Automated File Management & Sorting',
        'Batch File Renaming & Organization',
        'Data Scraping & Text Parsing',
        'Scheduled Automation Scripts'
      ],
      iconName: 'workflow',
      startingPrice: 'Custom Scope',
      displayOrder: 1,
      isActive: true
    },
    {
      id: 'srv-python-scripting',
      title: 'Simple Python Scripting',
      slug: 'simple-python-scripting',
      tagline: 'Clean, modular command-line tools and utilities',
      description: 'Developing single-purpose command-line tools, utility scripts, data converters, and computational helpers in Python.',
      features: [
        'Command-Line Utilities & CLI Tools',
        'Data Format Conversion (JSON, CSV, Text)',
        'Mathematical & Logic Helpers',
        'Clean Modular Code Implementation'
      ],
      iconName: 'terminal',
      startingPrice: 'Custom Scope',
      displayOrder: 2,
      isActive: true
    },
    {
      id: 'srv-website-dev',
      title: 'Basic Website Development',
      slug: 'basic-website-development',
      tagline: 'Fast, responsive, modern personal and project websites',
      description: 'Building clean, responsive frontend web projects with modern semantic HTML5, CSS3, JavaScript, and Tailwind CSS.',
      features: [
        'Mobile-First Responsive Layouts',
        'Clean Semantic HTML & CSS',
        'Interactive JavaScript Elements',
        'Static Web Hosting Deployment (Netlify/Vercel)'
      ],
      iconName: 'layout',
      startingPrice: 'Custom Scope',
      displayOrder: 3,
      isActive: true
    },
    {
      id: 'srv-flask-apps',
      title: 'Basic Flask Applications',
      slug: 'basic-flask-applications',
      tagline: 'Lightweight web applications powered by Python Flask',
      description: 'Small-scale Flask web apps featuring dynamic routing, SQLite database integration, forms, and template rendering.',
      features: [
        'Flask Route & Blueprint Architecture',
        'SQLite Data Storage & Form Handling',
        'RESTful API Endpoints',
        'Clean Modular Code Structure'
      ],
      iconName: 'server',
      startingPrice: 'Custom Scope',
      displayOrder: 4,
      isActive: true
    },
    {
      id: 'srv-ai-automation',
      title: 'AI Automation Experiments',
      slug: 'ai-automation-experiments',
      tagline: 'Desktop assistant prototypes and smart workflow enhancements',
      description: 'Prototyping experimental desktop AI assistants, speech-to-text interfaces, and smart workflow automations using Python.',
      features: [
        'Speech Recognition Prototyping',
        'Audio Feedback Integration',
        'Windows Desktop Task Triggers',
        'Local AI Assistant Experiments'
      ],
      iconName: 'bot',
      startingPrice: 'Custom Scope',
      displayOrder: 5,
      isActive: true
    }
  ],
  testimonials: [],
  contactMessages: [],
  media: [
    {
      id: 'med-hanzla-avatar',
      filename: 'hanzla_avatar.jpg',
      originalName: 'HANZLA.DEV Aerospace Emblem Avatar',
      mimeType: 'image/jpeg',
      size: 0,
      url: '/images/hanzla_avatar.jpg',
      category: 'profile',
      tags: ['avatar', 'emblem', 'aerospace'],
      uploadedAt: '2026-02-01T00:00:00.000Z'
    },
    {
      id: 'med-proj-hanzla-dev',
      filename: 'proj_hanzla_dev.jpg',
      originalName: 'HANZLA.DEV Portfolio Platform Preview',
      mimeType: 'image/jpeg',
      size: 0,
      url: '/images/proj_hanzla_dev.jpg',
      category: 'projects',
      tags: ['portfolio', 'dashboard'],
      uploadedAt: '2026-02-01T00:00:00.000Z'
    },
    {
      id: 'med-proj-hanzlas-ai',
      filename: 'proj_hanzlas_ai.jpg',
      originalName: "Hanzla's AI Desktop Assistant Visual",
      mimeType: 'image/jpeg',
      size: 0,
      url: '/images/proj_hanzlas_ai.jpg',
      category: 'projects',
      tags: ['ai', 'desktop', 'python'],
      uploadedAt: '2026-02-01T00:00:00.000Z'
    },
    {
      id: 'med-proj-python-news',
      filename: 'proj_python_news.jpg',
      originalName: 'Python News Application Visual',
      mimeType: 'image/jpeg',
      size: 0,
      url: '/images/proj_python_news.jpg',
      category: 'projects',
      tags: ['python', 'newsapi'],
      uploadedAt: '2026-02-01T00:00:00.000Z'
    },
    {
      id: 'med-proj-pakistan-theme',
      filename: 'proj_pakistan_theme.jpg',
      originalName: 'Pakistan Theme Website Visual',
      mimeType: 'image/jpeg',
      size: 0,
      url: '/images/proj_pakistan_theme.jpg',
      category: 'projects',
      tags: ['pakistan', 'web'],
      uploadedAt: '2026-02-01T00:00:00.000Z'
    },
    {
      id: 'med-proj-web-store',
      filename: 'proj_web_store.jpg',
      originalName: 'AI-Assisted Web Store Visual',
      mimeType: 'image/jpeg',
      size: 0,
      url: '/images/proj_web_store.jpg',
      category: 'projects',
      tags: ['ecommerce', 'ui'],
      uploadedAt: '2026-02-01T00:00:00.000Z'
    }
  ],
  sections: [
    {
      id: 'sec-hero',
      key: 'hero',
      name: 'Hero & Introduction',
      title: 'Engineering Ideas. Building the Future.',
      subtitle: 'Student · Python Developer · Aspiring Aerospace Engineer',
      isEnabled: true,
      displayOrder: 1,
      layoutVariant: 'split'
    },
    {
      id: 'sec-about',
      key: 'about',
      name: 'About Hanzla',
      title: 'Profile & Engineering Ambition',
      subtitle: 'Passionate about coding, AI, and aerospace technology',
      isEnabled: true,
      displayOrder: 2,
      layoutVariant: 'split'
    },
    {
      id: 'sec-education',
      key: 'education',
      name: 'Academic Journey',
      title: 'Education & Academic Performance',
      subtitle: 'Secondary school education under Punjab Board, Pakistan',
      isEnabled: true,
      displayOrder: 3,
      layoutVariant: 'grid'
    },
    {
      id: 'sec-skills',
      key: 'skills',
      name: 'Technical Skills',
      title: 'Skills & Practical Experience',
      subtitle: 'Technologies learned through projects and hands-on coding',
      isEnabled: true,
      displayOrder: 4,
      layoutVariant: 'grid'
    },
    {
      id: 'sec-projects',
      key: 'projects',
      name: 'Featured Projects',
      title: 'Projects & Implementations',
      subtitle: 'Selected software and web projects built from the ground up',
      isEnabled: true,
      displayOrder: 5,
      layoutVariant: 'cards'
    },
    {
      id: 'sec-achievements',
      key: 'achievements',
      name: 'Learning Achievements',
      title: 'Certifications & Milestones',
      subtitle: 'Completed curricula, programming courses, and technical study',
      isEnabled: true,
      displayOrder: 6,
      layoutVariant: 'grid'
    },
    {
      id: 'sec-services',
      key: 'services',
      name: 'Capabilities & Services',
      title: 'Capabilities & What I Can Build',
      subtitle: 'Practical scripting, automation, and web development assistance',
      isEnabled: true,
      displayOrder: 7,
      layoutVariant: 'cards'
    },
    {
      id: 'sec-contact',
      key: 'contact',
      name: 'Contact & Collaboration',
      title: 'Get In Touch',
      subtitle: 'Feel free to reach out for questions, projects, or collaborations',
      isEnabled: true,
      displayOrder: 8,
      layoutVariant: 'split'
    },
    {
      id: 'sec-experience',
      key: 'experience',
      name: 'Work Experience',
      title: 'Experience',
      subtitle: 'Future professional experience',
      isEnabled: false,
      displayOrder: 9,
      layoutVariant: 'timeline'
    },
    {
      id: 'sec-certifications',
      key: 'certifications',
      name: 'Industry Accreditations',
      title: 'Certifications',
      subtitle: 'Industry credentials',
      isEnabled: false,
      displayOrder: 10,
      layoutVariant: 'grid'
    },
    {
      id: 'sec-testimonials',
      key: 'testimonials',
      name: 'Client Endorsements',
      title: 'Testimonials',
      subtitle: 'Endorsements',
      isEnabled: false,
      displayOrder: 11,
      layoutVariant: 'cards'
    }
  ],
  settings: {
    siteName: 'HANZLA.DEV',
    siteTagline: 'Engineering Ideas. Building the Future.',
    logoText: 'HANZLA',
    logoIcon: 'terminal',
    faviconUrl: '/favicon.svg',
    themePreset: 'oled-cyberpunk',
    primaryAccent: '#06b6d4',
    secondaryAccent: '#a855f7',
    heroHeadline: 'Engineering Ideas.',
    heroAnimatedWords: [
      'Python Development',
      'AI & Automation',
      'Web Development',
      'Aerospace Engineering',
      'Aircraft & Technology'
    ],
    heroSubheadline: "I'm Hanzla, a student and aspiring engineer from Pakistan passionate about programming, artificial intelligence, and aerospace engineering.",
    primaryCtaText: 'Explore Projects',
    primaryCtaLink: '#projects',
    secondaryCtaText: 'Contact Me',
    secondaryCtaLink: '#contact',
    footerText: 'Engineering Ideas. Building the Future.',
    copyrightText: '© 2026 HANZLA.DEV · All rights reserved.',
    enableAnimatedBackground: true,
    enableTerminalWidget: true,
    seoTitle: 'HANZLA.DEV — Student, Python Developer & Aspiring Aerospace Engineer',
    seoDescription: 'Official personal portfolio of Hanzla, a student and aspiring engineer from Pakistan specializing in Python development, web projects, AI automation, and aerospace engineering.',
    seoKeywords: 'Hanzla, HANZLA.DEV, Python Developer, Pakistan, Student, Aerospace Engineering, AI Automation, Web Development'
  },
  activityLogs: [
    {
      id: 'log-init',
      action: 'Portfolio Transformed',
      category: 'System',
      details: 'Authentic HANZLA.DEV student and aspiring engineer profile established.',
      timestamp: new Date().toISOString(),
      username: 'System'
    }
  ]
};
