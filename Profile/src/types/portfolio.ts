export interface AdminUser {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  lastLogin?: string;
  createdAt: string;
}

export interface Profile {
  fullName: string;
  username: string;
  professionalTitle: string;
  tagline: string;
  shortBio: string;
  fullBio: string;
  location: string;
  email: string;
  phone?: string;
  availability: string;
  yearsExperience?: number;
  projectsCompleted?: number;
  satisfiedClients?: number;
  ambition?: string;
  academicPerformance?: string;
  currentClass?: string;
  avatarUrl: string;
  coverUrl: string;
  resumeUrl: string;
  socials: {
    github: string;
    linkedin: string;
    twitter?: string;
    instagram?: string;
    facebook?: string;
    youtube?: string;
    website?: string;
  };
  skillsSummary: string[];
}

export interface Education {
  id: string;
  institution: string;
  degree: string;
  subject: string;
  startYear: string;
  endYear: string;
  currentlyStudying: boolean;
  marksCgpa: string;
  description: string;
  institutionLogo?: string;
  location: string;
  displayOrder: number;
  isPublished: boolean;
  createdAt: string;
}

export interface Project {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  fullDescription: string;
  thumbnailUrl: string;
  gallery: string[];
  technologies: string[];
  category: string;
  githubUrl?: string;
  liveDemoUrl?: string;
  demoUrl?: string;
  documentationUrl?: string;
  videoUrl?: string;
  externalResources?: { label: string; url: string }[];
  openSourceCredit?: string;
  completedFeatures?: string[];
  plannedFeatures?: string[];
  completionDate?: string;
  status: 'Completed' | 'In Progress' | 'In Development' | 'Active' | 'Beta' | 'Concept';
  isFeatured: boolean;
  isPublished: boolean;
  displayOrder: number;
  metrics?: { label: string; value: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface Skill {
  id: string;
  name: string;
  category: string;
  proficiency?: number;
  iconName?: string;
  logoUrl?: string;
  description?: string;
  badge?: string;
  displayOrder: number;
  isVisible: boolean;
}

export interface SkillCategory {
  id: string;
  name: string;
  description?: string;
  displayOrder: number;
}

export interface Experience {
  id: string;
  company: string;
  position: string;
  employmentType: 'Full-time' | 'Contract' | 'Part-time' | 'Freelance' | 'Internship';
  location: string;
  locationType: 'Remote' | 'Hybrid' | 'On-site';
  startDate: string;
  endDate?: string;
  isCurrent: boolean;
  description: string;
  achievements: string[];
  technologies: string[];
  companyLogo?: string;
  displayOrder: number;
  isPublished: boolean;
}

export interface Certification {
  id: string;
  title: string;
  issuer: string;
  issueDate: string;
  expiryDate?: string;
  credentialId?: string;
  credentialUrl?: string;
  badgeUrl?: string;
  displayOrder: number;
  isPublished: boolean;
}

export interface Achievement {
  id: string;
  title: string;
  organization: string;
  year: string;
  description: string;
  awardType: 'Award' | 'Hackathon' | 'Publication' | 'Keynote' | 'Milestone';
  badgeIcon?: string;
  proofUrl?: string;
  displayOrder: number;
  isPublished: boolean;
}

export interface Service {
  id: string;
  title: string;
  slug: string;
  tagline: string;
  description: string;
  features: string[];
  iconName: string;
  startingPrice?: string;
  displayOrder: number;
  isActive: boolean;
}

export interface Testimonial {
  id: string;
  name: string;
  role: string;
  company: string;
  avatarUrl?: string;
  content: string;
  rating: number; // 1-5
  date: string;
  isApproved: boolean;
  displayOrder: number;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'unread' | 'read' | 'replied' | 'archived';
  isStarred: boolean;
  receivedAt: string;
  senderIp?: string;
}

export interface MediaItem {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  category: 'projects' | 'profile' | 'education' | 'certificates' | 'general';
  tags: string[];
  dimensions?: { width: number; height: number };
  uploadedAt: string;
}

export interface SectionConfig {
  id: string;
  key: string;
  name: string;
  title: string;
  subtitle: string;
  isEnabled: boolean;
  displayOrder: number;
  layoutVariant: 'grid' | 'cards' | 'timeline' | 'compact' | 'split';
  customBadge?: string;
}

export interface WebsiteSettings {
  siteName: string;
  siteTagline: string;
  logoText: string;
  logoIcon: string;
  faviconUrl: string;
  themePreset: 'oled-cyberpunk' | 'midnight-stealth' | 'deep-cosmos' | 'matrix-emerald';
  primaryAccent: string;
  secondaryAccent: string;
  heroHeadline: string;
  heroAnimatedWords: string[];
  heroSubheadline: string;
  primaryCtaText: string;
  primaryCtaLink: string;
  secondaryCtaText: string;
  secondaryCtaLink: string;
  footerText: string;
  copyrightText: string;
  enableAnimatedBackground: boolean;
  enableTerminalWidget: boolean;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  customCss?: string;
}

export interface ActivityLog {
  id: string;
  action: string;
  category: string;
  details: string;
  timestamp: string;
  username: string;
}

export interface BackupEntry {
  id: string;
  filename: string;
  type: 'manual-db' | 'auto-db' | 'pre-restore' | 'pre-reset' | 'media-zip' | 'full-zip';
  sizeBytes: number;
  sha256: string;
  createdAt: string;
  verified: boolean;
  notes?: string;
}

export interface BackupConfig {
  autoBackupEnabled: boolean;
  intervalHours: number;
  retentionCount: number;
  lastAutoBackupAt?: string;
}

export interface PortfolioData {
  admin: AdminUser;
  profile: Profile;
  education: Education[];
  projects: Project[];
  skills: Skill[];
  skillCategories: SkillCategory[];
  experience: Experience[];
  certifications: Certification[];
  achievements: Achievement[];
  services: Service[];
  testimonials: Testimonial[];
  contactMessages: ContactMessage[];
  media: MediaItem[];
  sections: SectionConfig[];
  settings: WebsiteSettings;
  activityLogs: ActivityLog[];
}
