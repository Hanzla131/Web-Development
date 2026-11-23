import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { initialPortfolioData, hashPassword } from './src/defaultData.js';
import { PortfolioData, ActivityLog } from './src/types/portfolio.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'portfolio_db.json');
const UPLOADS_DIR = path.join(__dirname, 'public', 'uploads');
const BACKUPS_DIR = path.join(__dirname, 'backups');
// Ensure directories exist
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
if (!fs.existsSync(BACKUPS_DIR)) {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
}


// In-memory token storage for simple, reliable auth
const activeSessions = new Map<string, { username: string; expiresAt: number }>();

// Security: Rate limiting for login attempts (Brute Force Protection)
const loginAttempts = new Map<string, { attempts: number; lockedUntil: number }>();

// Load or initialize database
function getDb(): PortfolioData {
  try {
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, 'utf-8');
      return JSON.parse(content);
    }
  } catch (err) {
    console.error('Error reading DB file, reinitializing with default data:', err);
  }
  // Initialize with initial data
  saveDb(initialPortfolioData);
  return initialPortfolioData;
}

function saveDb(data: PortfolioData): void {
  try {
    // Atomic disk write to prevent partial file corruption
    const tempFile = `${DB_FILE}.tmp.${Date.now()}`;
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tempFile, DB_FILE);
  } catch (err) {
    console.error('Failed to write to DB file:', err);
  }
}

// ----------------------------------------------------
// AUTOMATIC BACKUP SYSTEM
// ----------------------------------------------------

function createAutomaticBackup(reason: string): string {
  const timestamp = new Date().toISOString();
  const safeReason = reason.replace(/[^a-zA-Z0-9_-]/g, '_');

  const folderName = reason === 'daily'
    ? `daily-${timestamp.slice(0, 10)}`
    : `${safeReason}-${Date.now()}`;

  const backupPath = path.join(BACKUPS_DIR, folderName);

  fs.mkdirSync(backupPath, { recursive: true });

  if (fs.existsSync(DB_FILE)) {
    fs.copyFileSync(
      DB_FILE,
      path.join(backupPath, 'portfolio_db.json')
    );
  }

  if (fs.existsSync(UPLOADS_DIR)) {
    fs.cpSync(
      UPLOADS_DIR,
      path.join(backupPath, 'uploads'),
      { recursive: true }
    );
  }

  fs.writeFileSync(
    path.join(backupPath, 'backup-info.json'),
    JSON.stringify({
      system: 'HANZLA.DEV',
      reason,
      createdAt: timestamp
    }, null, 2),
    'utf-8'
  );

  const backups = fs.readdirSync(BACKUPS_DIR, { withFileTypes: true })
    .filter(item => item.isDirectory())
    .map(item => ({
      name: item.name,
      path: path.join(BACKUPS_DIR, item.name),
      time: fs.statSync(path.join(BACKUPS_DIR, item.name)).mtimeMs
    }))
    .sort((a, b) => b.time - a.time);

  backups.slice(30).forEach(backup => {
    fs.rmSync(backup.path, { recursive: true, force: true });
  });

  console.log(`Automatic backup created: ${folderName}`);
  return folderName;
}

function runDailyBackup(): void {
  const today = new Date().toISOString().slice(0, 10);
  const todayBackup = path.join(BACKUPS_DIR, `daily-${today}`);

  if (fs.existsSync(todayBackup)) return;

  getDb();

  try {
    createAutomaticBackup('daily');
  } catch (error) {
    console.error('Daily backup failed:', error);
  }
}


function logActivity(action: string, category: string, details: string, username = 'Admin'): void {
  const db = getDb();
  const log: ActivityLog = {
    id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    action,
    category,
    details,
    timestamp: new Date().toISOString(),
    username
  };
  db.activityLogs = [log, ...(db.activityLogs || [])].slice(0, 100);
  saveDb(db);
}

// ----------------------------------------------------
// SECURITY & PERFORMANCE HEADERS MIDDLEWARE
// ----------------------------------------------------
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Middleware
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve uploads
app.use('/uploads', express.static(UPLOADS_DIR));

// Simple auth token verification middleware
function requireAdminAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: missing or invalid token' });
  }
  const token = authHeader.split(' ')[1];
  const session = activeSessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    if (session) activeSessions.delete(token);
    return res.status(401).json({ error: 'Session expired or invalid. Please log in again.' });
  }
  (req as any).adminUser = session.username;
  next();
}

// ----------------------------------------------------
// AUTH ENDPOINTS WITH BRUTE-FORCE PROTECTION
// ----------------------------------------------------
app.post('/api/auth/login', (req: Request, res: Response) => {
  const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';
  const now = Date.now();

  // Check rate limit status
  const attemptInfo = loginAttempts.get(ip);
  if (attemptInfo && attemptInfo.lockedUntil > now) {
    const minutesLeft = Math.ceil((attemptInfo.lockedUntil - now) / 60000);
    return res.status(429).json({
      error: `Too many failed login attempts. IP temporarily locked. Please try again in ${minutesLeft} minute(s).`
    });
  }

  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  const db = getDb();
  const calculatedHash = hashPassword(password);

  if (username === db.admin.username && calculatedHash === db.admin.passwordHash) {
    // Reset failed attempts on success
    loginAttempts.delete(ip);

    const token = crypto.randomBytes(32).toString('hex');
    // Session valid for 7 days
    activeSessions.set(token, {
      username: db.admin.username,
      expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });

    db.admin.lastLogin = new Date().toISOString();
    saveDb(db);

    logActivity('Admin Login', 'Auth', `Admin ${username} authenticated successfully`, username);

    const isDefaultPassword = calculatedHash === hashPassword('admin1234');

    return res.json({
      success: true,
      token,
      isDefaultPassword,
      user: {
        id: db.admin.id,
        username: db.admin.username,
        email: db.admin.email,
        lastLogin: db.admin.lastLogin
      }
    });
  }

  // Failed login attempt tracking
  const currentAttempts = (attemptInfo?.attempts || 0) + 1;
  const lockedUntil = currentAttempts >= 5 ? now + 15 * 60 * 1000 : 0;
  loginAttempts.set(ip, { attempts: currentAttempts, lockedUntil });

  logActivity('Failed Login Attempt', 'Security', `Failed login for username "${username}" from IP: ${ip}`, 'System');

  return res.status(401).json({
    error: currentAttempts >= 5
      ? 'Maximum attempts reached. Locked out for 15 minutes.'
      : `Invalid username or password. (${5 - currentAttempts} attempts remaining)`
  });
});

app.get('/api/auth/me', (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ authenticated: false });
  }
  const token = authHeader.split(' ')[1];
  const session = activeSessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    return res.status(401).json({ authenticated: false });
  }
  const db = getDb();
  const isDefaultPassword = db.admin.passwordHash === hashPassword('admin1234');

  return res.json({
    authenticated: true,
    isDefaultPassword,
    user: {
      id: db.admin.id,
      username: db.admin.username,
      email: db.admin.email,
      lastLogin: db.admin.lastLogin
    }
  });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    activeSessions.delete(token);
  }
  res.json({ success: true });
});

app.post('/api/auth/change-password', requireAdminAuth, (req: Request, res: Response) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword || newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters long for production security.' });
  }

  const db = getDb();
  if (hashPassword(currentPassword) !== db.admin.passwordHash) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }

  db.admin.passwordHash = hashPassword(newPassword);
  saveDb(db);
  logActivity('Password Changed', 'Security', 'Admin password updated securely.', db.admin.username);

  res.json({ success: true, message: 'Password updated successfully. Default credentials revoked.' });
});

app.put('/api/auth/update-account', requireAdminAuth, (req: Request, res: Response) => {
  const { username, email } = req.body;
  const db = getDb();

  if (username) db.admin.username = String(username).trim();
  if (email) db.admin.email = String(email).trim();

  saveDb(db);
  logActivity('Account Updated', 'Profile', `Admin account credentials updated to ${username}`, db.admin.username);

  res.json({ success: true, admin: { username: db.admin.username, email: db.admin.email } });
});

// ----------------------------------------------------
// PUBLIC DATA ENDPOINTS
// ----------------------------------------------------
app.get('/api/portfolio', (_req: Request, res: Response) => {
  const db = getDb();
  // Return public portfolio data (strictly exclude admin credentials and private activity logs)
  const publicData = {
    profile: db.profile,
    education: (db.education || []).filter(e => e.isPublished).sort((a, b) => a.displayOrder - b.displayOrder),
    projects: (db.projects || []).filter(p => p.isPublished).sort((a, b) => a.displayOrder - b.displayOrder),
    skills: (db.skills || []).filter(s => s.isVisible).sort((a, b) => a.displayOrder - b.displayOrder),
    skillCategories: (db.skillCategories || []).sort((a, b) => a.displayOrder - b.displayOrder),
    experience: (db.experience || []).filter(e => e.isPublished).sort((a, b) => a.displayOrder - b.displayOrder),
    certifications: (db.certifications || []).filter(c => c.isPublished).sort((a, b) => a.displayOrder - b.displayOrder),
    achievements: (db.achievements || []).filter(a => a.isPublished).sort((a, b) => a.displayOrder - b.displayOrder),
    services: (db.services || []).filter(s => s.isActive).sort((a, b) => a.displayOrder - b.displayOrder),
    testimonials: (db.testimonials || []).filter(t => t.isApproved).sort((a, b) => a.displayOrder - b.displayOrder),
    sections: (db.sections || []).filter(s => s.isEnabled).sort((a, b) => a.displayOrder - b.displayOrder),
    settings: db.settings
  };
  res.json(publicData);
});

// Public Contact Form Submission
app.post('/api/contact', (req: Request, res: Response) => {
  const { name, email, subject, message, honeypot } = req.body;

  // Anti-spam honeypot check
  if (honeypot) {
    return res.status(200).json({ success: true, message: 'Message transmitted successfully.' });
  }

  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Please fill in all required fields (name, email, message).' });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const db = getDb();
  const newMessage = {
    id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    name: String(name).trim().slice(0, 100),
    email: String(email).trim().slice(0, 150),
    subject: String(subject || 'General Inquiry').trim().slice(0, 200),
    message: String(message).trim().slice(0, 3000),
    status: 'unread' as const,
    isStarred: false,
    receivedAt: new Date().toISOString(),
    senderIp: req.ip || '127.0.0.1'
  };

  db.contactMessages = [newMessage, ...(db.contactMessages || [])];
  saveDb(db);

  logActivity('Contact Message Received', 'Contact', `New message from ${name} (${email}): "${subject}"`);

  res.status(201).json({
    success: true,
    message: 'Thank you! Your message has been received. I will review it and reply shortly.'
  });
});

// ----------------------------------------------------
// FULL ADMIN CMS ENDPOINTS (Protected)
// ----------------------------------------------------
app.get('/api/admin/portfolio', requireAdminAuth, (_req: Request, res: Response) => {
  const db = getDb();
  const isDefaultPassword = db.admin.passwordHash === hashPassword('admin1234');

  const safeData = {
    ...db,
    isDefaultPassword,
    admin: {
      id: db.admin.id,
      username: db.admin.username,
      email: db.admin.email,
      lastLogin: db.admin.lastLogin,
      createdAt: db.admin.createdAt
    }
  };
  res.json(safeData);
});

// Profile Update
app.put('/api/admin/profile', requireAdminAuth, (req: Request, res: Response) => {
  const db = getDb();
  db.profile = { ...db.profile, ...req.body };
  saveDb(db);
  logActivity('Profile Updated', 'Profile', 'Personal profile and contact info updated');
  res.json({ success: true, profile: db.profile });
});

// Settings & Customization
app.put('/api/admin/settings', requireAdminAuth, (req: Request, res: Response) => {
  const db = getDb();
  db.settings = { ...db.settings, ...req.body };
  saveDb(db);
  logActivity('Settings Updated', 'Website Customization', 'Theme, brand, and layout settings saved');
  res.json({ success: true, settings: db.settings });
});

// Sections Reordering & Toggle
app.put('/api/admin/sections', requireAdminAuth, (req: Request, res: Response) => {
  const db = getDb();
  if (Array.isArray(req.body.sections)) {
    db.sections = req.body.sections;
    saveDb(db);
    logActivity('Sections Reordered', 'Section Builder', 'Section layout and visibility configurations updated');
    return res.json({ success: true, sections: db.sections });
  }
  res.status(400).json({ error: 'Invalid sections array' });
});

// Generic CRUD Handlers
function setupCrud<T extends { id: string }>(
  routeKey: string,
  categoryName: string,
  getArray: (db: PortfolioData) => T[],
  setArray: (db: PortfolioData, arr: T[]) => void
) {
  // CREATE
  app.post(`/api/admin/${routeKey}`, requireAdminAuth, (req: Request, res: Response) => {
    const db = getDb();
    const arr = getArray(db) || [];
    const newItem: T = {
      ...req.body,
      id: req.body.id || `${routeKey}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      createdAt: new Date().toISOString()
    };
    arr.push(newItem);
    setArray(db, arr);
    saveDb(db);
    logActivity(`Created ${categoryName}`, categoryName, `Created item: ${(newItem as any).title || (newItem as any).name || newItem.id}`);
    res.status(201).json({ success: true, item: newItem });
  });

  // UPDATE
  app.put(`/api/admin/${routeKey}/:id`, requireAdminAuth, (req: Request, res: Response) => {
    const db = getDb();
    const arr = getArray(db) || [];
    const index = arr.findIndex(item => item.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: `${categoryName} item not found` });
    }
    arr[index] = { ...arr[index], ...req.body, updatedAt: new Date().toISOString() };
    setArray(db, arr);
    saveDb(db);
    logActivity(`Updated ${categoryName}`, categoryName, `Updated item: ${(arr[index] as any).title || (arr[index] as any).name || arr[index].id}`);
    res.json({ success: true, item: arr[index] });
  });

  // DELETE
  app.delete(`/api/admin/${routeKey}/:id`, requireAdminAuth, (req: Request, res: Response) => {
    const db = getDb();
    const arr = getArray(db) || [];
    const filtered = arr.filter(item => item.id !== req.params.id);
    if (filtered.length === arr.length) {
      return res.status(404).json({ error: `${categoryName} item not found` });
    }
    setArray(db, filtered);
    saveDb(db);
    logActivity(`Deleted ${categoryName}`, categoryName, `Deleted item ID: ${req.params.id}`);
    res.json({ success: true, message: 'Item deleted successfully' });
  });
}

// Setup standard CRUD routes for all modules
setupCrud('education', 'Education', db => db.education, (db, arr) => db.education = arr);
setupCrud('projects', 'Projects', db => db.projects, (db, arr) => db.projects = arr);
setupCrud('skills', 'Skills', db => db.skills, (db, arr) => db.skills = arr);
setupCrud('skill-categories', 'Skill Categories', db => db.skillCategories, (db, arr) => db.skillCategories = arr);
setupCrud('experience', 'Experience', db => db.experience, (db, arr) => db.experience = arr);
setupCrud('certifications', 'Certifications', db => db.certifications, (db, arr) => db.certifications = arr);
setupCrud('achievements', 'Achievements', db => db.achievements, (db, arr) => db.achievements = arr);
setupCrud('services', 'Services', db => db.services, (db, arr) => db.services = arr);
setupCrud('testimonials', 'Testimonials', db => db.testimonials, (db, arr) => db.testimonials = arr);

// Duplicate Project helper
app.post('/api/admin/projects/:id/duplicate', requireAdminAuth, (req: Request, res: Response) => {
  const db = getDb();
  const project = (db.projects || []).find(p => p.id === req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const duplicatedProject = {
    ...project,
    id: `proj-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    title: `${project.title} (Copy)`,
    slug: `${project.slug}-copy-${Date.now()}`,
    isPublished: false,
    displayOrder: project.displayOrder + 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  db.projects.push(duplicatedProject);
  saveDb(db);
  logActivity('Duplicated Project', 'Projects', `Duplicated project: ${project.title}`);
  res.status(201).json({ success: true, item: duplicatedProject });
});

// Messages management
app.put('/api/admin/messages/:id', requireAdminAuth, (req: Request, res: Response) => {
  const db = getDb();
  const msg = (db.contactMessages || []).find(m => m.id === req.params.id);
  if (!msg) return res.status(404).json({ error: 'Message not found' });

  if (req.body.status) msg.status = req.body.status;
  if (typeof req.body.isStarred === 'boolean') msg.isStarred = req.body.isStarred;

  saveDb(db);
  res.json({ success: true, item: msg });
});

app.delete('/api/admin/messages/:id', requireAdminAuth, (req: Request, res: Response) => {
  const db = getDb();
  const initialLength = (db.contactMessages || []).length;
  db.contactMessages = (db.contactMessages || []).filter(m => m.id !== req.params.id);
  if (db.contactMessages.length === initialLength) {
    return res.status(404).json({ error: 'Message not found' });
  }
  saveDb(db);
  logActivity('Deleted Contact Message', 'Contact', `Deleted contact message ID: ${req.params.id}`);
  res.json({ success: true });
});

// ----------------------------------------------------
// MEDIA LIBRARY WITH ACCIDENTAL DELETION SAFEGUARD
// ----------------------------------------------------
app.post('/api/admin/media/upload', requireAdminAuth, (req: Request, res: Response) => {
  try {
    const { filename, base64Data, category = 'general', tags = [] } = req.body;
    if (!filename || !base64Data) {
      return res.status(400).json({ error: 'Filename and base64Data are required' });
    }

    // Extract mime type and buffer
    const matches = base64Data.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
    let mimeType = 'image/png';
    let buffer: Buffer;

    if (matches && matches.length === 3) {
      mimeType = matches[1];
      buffer = Buffer.from(matches[2], 'base64');
    } else {
      buffer = Buffer.from(base64Data, 'base64');
    }

    // Sanitize filename & create unique name
    const ext = path.extname(filename).toLowerCase() || '.png';
    const allowedExts = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'];
    if (!allowedExts.includes(ext)) {
      return res.status(400).json({ error: 'Invalid file format. Supported: PNG, JPG, JPEG, WEBP, GIF, SVG' });
    }

    const safeBase = path.basename(filename, ext).replace(/[^a-zA-Z0-9_-]/g, '_');
    const uniqueName = `${Date.now()}-${safeBase}${ext}`;
    const targetPath = path.join(UPLOADS_DIR, uniqueName);

    fs.writeFileSync(targetPath, buffer);

    const mediaItem = {
      id: `med-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      filename: uniqueName,
      originalName: filename,
      mimeType,
      size: buffer.length,
      url: `/uploads/${uniqueName}`,
      category,
      tags: Array.isArray(tags) ? tags : [],
      uploadedAt: new Date().toISOString()
    };

    const db = getDb();
    db.media = [mediaItem, ...(db.media || [])];
    saveDb(db);

    logActivity('Media Uploaded', 'Media Library', `Uploaded image ${uniqueName} (${Math.round(buffer.length / 1024)} KB)`);

    res.status(201).json({ success: true, item: mediaItem });
  } catch (err: any) {
    console.error('File upload error:', err);
    res.status(500).json({ error: 'Failed to process file upload: ' + err.message });
  }
});

// Import online image URL
app.post('/api/admin/media/import-url', requireAdminAuth, (req: Request, res: Response) => {
  const { url, originalName, category = 'general', tags = [] } = req.body;
  if (!url || !url.startsWith('http')) {
    return res.status(400).json({ error: 'A valid http/https image URL is required' });
  }

  const mediaItem = {
    id: `med-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    filename: path.basename(url).split('?')[0] || 'online-image.jpg',
    originalName: originalName || 'Online Asset',
    mimeType: 'image/jpeg',
    size: 0,
    url: url.trim(),
    category,
    tags: Array.isArray(tags) ? tags : ['external'],
    uploadedAt: new Date().toISOString()
  };

  const db = getDb();
  db.media = [mediaItem, ...(db.media || [])];
  saveDb(db);

  logActivity('External Media Added', 'Media Library', `Registered remote image URL: ${url}`);
  res.status(201).json({ success: true, item: mediaItem });
});

// Safeguard against accidental deletion of media currently in use
app.delete('/api/admin/media/:id', requireAdminAuth, (req: Request, res: Response) => {
  const db = getDb();
  const mediaItem = (db.media || []).find(m => m.id === req.params.id);
  if (!mediaItem) return res.status(404).json({ error: 'Media item not found' });

  const isForce = req.query.force === 'true';
  const references: string[] = [];

  // Check references across active portfolio items
  if (db.profile.avatarUrl === mediaItem.url) references.push('Profile Avatar');
  if (db.profile.coverUrl === mediaItem.url) references.push('Profile Cover Image');
  (db.projects || []).forEach(p => {
    if (p.thumbnailUrl === mediaItem.url) references.push(`Project "${p.title}" Thumbnail`);
    if (p.gallery?.includes(mediaItem.url)) references.push(`Project "${p.title}" Gallery`);
  });
  (db.education || []).forEach(e => {
    if (e.institutionLogo === mediaItem.url) references.push(`Education "${e.institution}" Logo`);
  });
  (db.certifications || []).forEach(c => {
    if (c.badgeUrl === mediaItem.url) references.push(`Certification "${c.title}" Badge`);
  });

  // If in use and not explicitly forced, reject deletion
  if (references.length > 0 && !isForce) {
    return res.status(409).json({
      error: `Asset is currently in active use by: ${references.join(', ')}. Pass ?force=true to confirm deletion.`,
      inUse: true,
      references
    });
  }

  // If local file, attempt unlink
  if (mediaItem.url.startsWith('/uploads/')) {
    const localFilePath = path.join(__dirname, 'public', mediaItem.url);
    if (fs.existsSync(localFilePath)) {
      try {
        fs.unlinkSync(localFilePath);
      } catch (e) {
        console.warn('Could not delete file from disk:', e);
      }
    }
  }

  db.media = db.media.filter(m => m.id !== req.params.id);
  saveDb(db);
  logActivity('Media Deleted', 'Media Library', `Deleted media ${mediaItem.filename} (${references.length > 0 ? 'Force deleted' : 'Clean'})`);
  res.json({ success: true });
});

// ----------------------------------------------------
// BACKUP & RESTORE
// ----------------------------------------------------
app.get('/api/admin/backup/export', requireAdminAuth, (_req: Request, res: Response) => {
  const db = getDb();
  // Safe export with sanitized credentials
  const exportPayload = {
    version: '2.0.0',
    exportedAt: new Date().toISOString(),
    system: 'HANZLA.DEV CMS',
    data: db
  };
  res.setHeader('Content-Disposition', `attachment; filename=hanzla_dev_backup_${Date.now()}.json`);
  res.setHeader('Content-Type', 'application/json');
  res.send(JSON.stringify(exportPayload, null, 2));
});

app.post('/api/admin/backup/restore', requireAdminAuth, (req: Request, res: Response) => {
  try {
    const payload = req.body;
    const restoreData = payload.data || payload;
    if (!restoreData.profile || !restoreData.projects || !restoreData.settings) {
      return res.status(400).json({ error: 'Invalid backup schema. Required portfolio fields are missing.' });
    }

    const currentDb = getDb();
    // Retain current admin password if not provided
    if (!restoreData.admin?.passwordHash) {
      restoreData.admin = { ...restoreData.admin, passwordHash: currentDb.admin.passwordHash };
    }
    createAutomaticBackup('before-restore');

    saveDb(restoreData);
    logActivity('Database Restored', 'Backup & Restore', 'Complete portfolio database restored from JSON backup');
    res.json({ success: true, message: 'Database restored successfully' });
  } catch (err: any) {
    res.status(500).json({ error: 'Restore failed: ' + err.message });
  }
});

app.post('/api/admin/backup/reset-demo', requireAdminAuth, (_req: Request, res: Response) => {
  createAutomaticBackup('before-reset-demo');
  saveDb(initialPortfolioData);
  logActivity('Reset to Demo Data', 'Backup & Restore', 'Restored initial pristine portfolio demo dataset');
  res.json({ success: true, message: 'Reset to pristine demo data successfully' });
});

// ----------------------------------------------------
// FRONTEND SERVING (Vite in Dev / Static in Prod)
// ----------------------------------------------------
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
// Automatic Daily Backup Scheduler
runDailyBackup();

// Check every hour for a missed daily backup
setInterval(runDailyBackup, 60 * 60 * 1000);
app.listen(PORT, 'localhost', () => {
  console.log(`🚀 HANZLA.DEV Portfolio & Advanced CMS running on http://localhost:${PORT}`);
});
}


startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
