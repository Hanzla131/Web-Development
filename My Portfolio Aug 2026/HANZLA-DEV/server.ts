
import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { initialPortfolioData, hashPassword } from './src/defaultData.js';
import { PortfolioData, ActivityLog, MediaItem } from './src/types/portfolio.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ----------------------------------------------------
// CONFIGURATION
// ----------------------------------------------------

const app = express();

const PORT = Number(process.env.PORT) || 3000;

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'portfolio_db.json');
const UPLOADS_DIR = path.join(__dirname, 'public', 'uploads');

const MAX_UPLOAD_SIZE = 5 * 1024 * 1024;
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_DURATION = 15 * 60 * 1000;

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('Invalid PORT configuration');
}

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// ----------------------------------------------------
// IN-MEMORY AUTHENTICATION STORAGE
// ----------------------------------------------------

const activeSessions = new Map<
  string,
  { username: string; expiresAt: number }
>();

const loginAttempts = new Map<
  string,
  { attempts: number; lockedUntil: number }
>();

// ----------------------------------------------------
// DATABASE
// ----------------------------------------------------

function cloneData<T>(data: T): T {
  return JSON.parse(JSON.stringify(data));
}

function getDb(): PortfolioData {
  try {
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(content);

      if (
        parsed &&
        typeof parsed === 'object' &&
        parsed.admin &&
        parsed.profile &&
        parsed.settings
      ) {
        return parsed as PortfolioData;
      }

      throw new Error('Invalid database structure');
    }
  } catch (error) {
    console.error('Database read error:', error);

    // Preserve the damaged database for recovery.
    if (fs.existsSync(DB_FILE)) {
      const backupPath = `${DB_FILE}.corrupt.${Date.now()}`;

      try {
        fs.copyFileSync(DB_FILE, backupPath);
        console.error('Corrupt database preserved at:', backupPath);
      } catch (backupError) {
        console.error('Could not preserve corrupt database:', backupError);
      }
    }
  }

  const freshData = cloneData(initialPortfolioData);
  saveDb(freshData);

  return freshData;
}

function saveDb(data: PortfolioData): void {
  const tempFile = `${DB_FILE}.tmp.${crypto.randomUUID()}`;

  try {
    fs.writeFileSync(
      tempFile,
      JSON.stringify(data, null, 2),
      'utf-8'
    );

    fs.renameSync(tempFile, DB_FILE);
  } catch (error) {
    console.error('Database write failed:', error);

    try {
      if (fs.existsSync(tempFile)) {
        fs.unlinkSync(tempFile);
      }
    } catch {
      // Ignore temporary file cleanup errors.
    }

    throw new Error('Could not save portfolio database.');
  }
}

// ----------------------------------------------------
// ACTIVITY LOGGING
// ----------------------------------------------------

function logActivity(
  action: string,
  category: string,
  details: string,
  username = 'Admin'
): void {
  const db = getDb();

  const log: ActivityLog = {
    id: `log-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
    action,
    category,
    details,
    timestamp: new Date().toISOString(),
    username
  };

  db.activityLogs = [
    log,
    ...(db.activityLogs || [])
  ].slice(0, 100);

  saveDb(db);
}

// ----------------------------------------------------
// SECURITY HEADERS
// ----------------------------------------------------

app.disable('x-powered-by');

// Enable only when your deployment proxy is configured
// and trusted. Do not enable blindly on local development.
if (process.env.TRUST_PROXY === 'true') {
  app.set('trust proxy', 1);
}

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');

  next();
});

// ----------------------------------------------------
// BODY PARSING
// ----------------------------------------------------

app.use(express.json({ limit: '8mb' }));

app.use(
  express.urlencoded({
    extended: true,
    limit: '1mb'
  })
);

// ----------------------------------------------------
// STATIC UPLOADS
// ----------------------------------------------------

app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    index: false,
    dotfiles: 'deny'
  })
);

// ----------------------------------------------------
// HELPER FUNCTIONS
// ----------------------------------------------------

function getClientIp(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function safeCompare(a: string, b: string): boolean {
  const first = Buffer.from(a);
  const second = Buffer.from(b);

  if (first.length !== second.length) {
    return false;
  }

  return crypto.timingSafeEqual(first, second);
}

function getToken(req: Request): string | null {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    return null;
  }

  const token = header.slice(7).trim();

  return token || null;
}

function getSession(req: Request) {
  const token = getToken(req);

  if (!token) return null;

  const session = activeSessions.get(token);

  if (!session) return null;

  if (session.expiresAt <= Date.now()) {
    activeSessions.delete(token);
    return null;
  }

  return { token, session };
}

// ----------------------------------------------------
// ADMIN AUTHENTICATION MIDDLEWARE
// ----------------------------------------------------

function requireAdminAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  const result = getSession(req);

  if (!result) {
    return res.status(401).json({
      error: 'Session expired or invalid. Please log in again.'
    });
  }

  (req as any).adminUser = result.session.username;

  next();
}

// ----------------------------------------------------
// LOGIN RATE LIMITING
// ----------------------------------------------------

function cleanLoginAttempts(): void {
  const now = Date.now();

  for (const [ip, info] of loginAttempts.entries()) {
    if (
      info.lockedUntil < now &&
      info.attempts === 0
    ) {
      loginAttempts.delete(ip);
    }
  }
}

// ----------------------------------------------------
// AUTH: LOGIN
// ----------------------------------------------------

app.post('/api/auth/login', (req: Request, res: Response) => {
  cleanLoginAttempts();

  const ip = getClientIp(req);
  const now = Date.now();

  let attemptInfo = loginAttempts.get(ip);

  if (attemptInfo && attemptInfo.lockedUntil > now) {
    const minutesLeft = Math.ceil(
      (attemptInfo.lockedUntil - now) / 60000
    );

    return res.status(429).json({
      error: `Too many failed attempts. Try again in ${minutesLeft} minute(s).`
    });
  }

  if (attemptInfo && attemptInfo.lockedUntil > 0) {
    attemptInfo = { attempts: 0, lockedUntil: 0 };
    loginAttempts.set(ip, attemptInfo);
  }

  const { username, password } = req.body || {};

  if (
    typeof username !== 'string' ||
    typeof password !== 'string' ||
    !username.trim() ||
    !password
  ) {
    return res.status(400).json({
      error: 'Username and password are required.'
    });
  }

  const db = getDb();

  const calculatedHash = hashPassword(password);

  const validUsername = safeCompare(
    username.trim(),
    db.admin.username
  );

  const validPassword = safeCompare(
    calculatedHash,
    db.admin.passwordHash
  );

  if (validUsername && validPassword) {
    loginAttempts.delete(ip);

    const token = crypto.randomBytes(32).toString('hex');

    activeSessions.set(token, {
      username: db.admin.username,
      expiresAt: Date.now() + SESSION_DURATION
    });

    db.admin.lastLogin = new Date().toISOString();

    saveDb(db);

    logActivity(
      'Admin Login',
      'Auth',
      'Administrator authenticated successfully.',
      db.admin.username
    );

    const isDefaultPassword =
      calculatedHash === hashPassword('admin1234');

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

  const attempts = (attemptInfo?.attempts || 0) + 1;

  const lockedUntil =
    attempts >= MAX_LOGIN_ATTEMPTS
      ? now + LOCK_DURATION
      : 0;

  loginAttempts.set(ip, {
    attempts,
    lockedUntil
  });

  logActivity(
    'Failed Login Attempt',
    'Security',
    `Failed login for username "${username.slice(0, 50)}"`,
    'System'
  );

  return res.status(401).json({
    error:
      attempts >= MAX_LOGIN_ATTEMPTS
        ? 'Maximum attempts reached. Locked for 15 minutes.'
        : `Invalid username or password. ${MAX_LOGIN_ATTEMPTS - attempts} attempts remaining.`
  });
});

// ----------------------------------------------------
// AUTH: CURRENT USER
// ----------------------------------------------------

app.get('/api/auth/me', (req: Request, res: Response) => {
  const result = getSession(req);

  if (!result) {
    return res.status(401).json({
      authenticated: false
    });
  }

  const db = getDb();

  const isDefaultPassword =
    db.admin.passwordHash === hashPassword('admin1234');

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

// ----------------------------------------------------
// AUTH: LOGOUT
// ----------------------------------------------------

app.post('/api/auth/logout', (req: Request, res: Response) => {
  const token = getToken(req);

  if (token) {
    activeSessions.delete(token);
  }

  res.json({ success: true });
});

// ----------------------------------------------------
// AUTH: CHANGE PASSWORD
// ----------------------------------------------------

app.post(
  '/api/auth/change-password',
  requireAdminAuth,
  (req: Request, res: Response) => {
    const { currentPassword, newPassword } = req.body || {};

    if (
      typeof currentPassword !== 'string' ||
      typeof newPassword !== 'string' ||
      newPassword.length < 12
    ) {
      return res.status(400).json({
        error: 'New password must contain at least 12 characters.'
      });
    }

    const db = getDb();

    if (
      !safeCompare(
        hashPassword(currentPassword),
        db.admin.passwordHash
      )
    ) {
      return res.status(400).json({
        error: 'Current password is incorrect.'
      });
    }

    db.admin.passwordHash = hashPassword(newPassword);

    saveDb(db);

    // Invalidate existing sessions after password change.
    activeSessions.clear();

    logActivity(
      'Password Changed',
      'Security',
      'Administrator password updated.',
      db.admin.username
    );

    res.json({
      success: true,
      message: 'Password updated successfully. Please log in again.'
    });
  }
);

// ----------------------------------------------------
// AUTH: UPDATE ACCOUNT
// ----------------------------------------------------

app.put(
  '/api/auth/update-account',
  requireAdminAuth,
  (req: Request, res: Response) => {
    const { username, email } = req.body || {};

    const db = getDb();

    if (username !== undefined) {
      if (
        typeof username !== 'string' ||
        username.trim().length < 3 ||
        username.trim().length > 50
      ) {
        return res.status(400).json({
          error: 'Username must contain 3–50 characters.'
        });
      }

      db.admin.username = username.trim();
    }

    if (email !== undefined) {
      if (
        typeof email !== 'string' ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      ) {
        return res.status(400).json({
          error: 'Please enter a valid email address.'
        });
      }

      db.admin.email = email.trim();
    }

    saveDb(db);

    logActivity(
      'Account Updated',
      'Profile',
      'Administrator account details updated.',
      db.admin.username
    );

    res.json({
      success: true,
      admin: {
        username: db.admin.username,
        email: db.admin.email
      }
    });
  }
);

// ----------------------------------------------------
// PUBLIC PORTFOLIO API
// ----------------------------------------------------

app.get('/api/portfolio', (_req: Request, res: Response) => {
  const db = getDb();

  const publicData = {
    profile: db.profile,

    education: (db.education || [])
      .filter(item => item.isPublished)
      .sort((a, b) => a.displayOrder - b.displayOrder),

    projects: (db.projects || [])
      .filter(item => item.isPublished)
      .sort((a, b) => a.displayOrder - b.displayOrder),

    skills: (db.skills || [])
      .filter(item => item.isVisible)
      .sort((a, b) => a.displayOrder - b.displayOrder),

    skillCategories: (db.skillCategories || [])
      .sort((a, b) => a.displayOrder - b.displayOrder),

    experience: (db.experience || [])
      .filter(item => item.isPublished)
      .sort((a, b) => a.displayOrder - b.displayOrder),

    certifications: (db.certifications || [])
      .filter(item => item.isPublished)
      .sort((a, b) => a.displayOrder - b.displayOrder),

    achievements: (db.achievements || [])
      .filter(item => item.isPublished)
      .sort((a, b) => a.displayOrder - b.displayOrder),

    services: (db.services || [])
      .filter(item => item.isActive)
      .sort((a, b) => a.displayOrder - b.displayOrder),

    testimonials: (db.testimonials || [])
      .filter(item => item.isApproved)
      .sort((a, b) => a.displayOrder - b.displayOrder),

    sections: (db.sections || [])
      .filter(item => item.isEnabled)
      .sort((a, b) => a.displayOrder - b.displayOrder),

    settings: db.settings
  };

  res.json(publicData);
});

// ----------------------------------------------------
// PUBLIC CONTACT FORM
// ----------------------------------------------------

app.post('/api/contact', (req: Request, res: Response) => {
  const {
    name,
    email,
    subject,
    message,
    honeypot
  } = req.body || {};

  if (honeypot) {
    return res.status(200).json({
      success: true,
      message: 'Message transmitted successfully.'
    });
  }

  if (
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof message !== 'string' ||
    !name.trim() ||
    !email.trim() ||
    !message.trim()
  ) {
    return res.status(400).json({
      error: 'Name, email and message are required.'
    });
  }

  const cleanName = name.trim().slice(0, 100);
  const cleanEmail = email.trim().slice(0, 150);
  const cleanMessage = message.trim().slice(0, 3000);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({
      error: 'Please enter a valid email address.'
    });
  }

  const db = getDb();

  const newMessage = {
    id: `msg-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
    name: cleanName,
    email: cleanEmail,
    subject:
      typeof subject === 'string'
        ? subject.trim().slice(0, 200)
        : 'General Inquiry',
    message: cleanMessage,
    status: 'unread' as const,
    isStarred: false,
    receivedAt: new Date().toISOString(),
    senderIp: getClientIp(req)
  };

  db.contactMessages = [
    newMessage,
    ...(db.contactMessages || [])
  ];

  saveDb(db);

  logActivity(
    'Contact Message Received',
    'Contact',
    `New message from ${cleanName} (${cleanEmail})`
  );

  res.status(201).json({
    success: true,
    message: 'Thank you! Your message has been received.'
  });
});

// ----------------------------------------------------
// ADMIN PORTFOLIO DATA
// ----------------------------------------------------

app.get(
  '/api/admin/portfolio',
  requireAdminAuth,
  (_req: Request, res: Response) => {
    const db = getDb();

    const safeData = {
      ...db,

      isDefaultPassword:
        db.admin.passwordHash === hashPassword('admin1234'),

      admin: {
        id: db.admin.id,
        username: db.admin.username,
        email: db.admin.email,
        lastLogin: db.admin.lastLogin,
        createdAt: db.admin.createdAt
      }
    };

    res.json(safeData);
  }
);

// ----------------------------------------------------
// ADMIN PROFILE UPDATE
// ----------------------------------------------------

app.put(
  '/api/admin/profile',
  requireAdminAuth,
  (req: Request, res: Response) => {
    const db = getDb();

    db.profile = {
      ...db.profile,
      ...req.body
    };

    saveDb(db);

    logActivity(
      'Profile Updated',
      'Profile',
      'Personal profile and contact information updated.'
    );

    res.json({
      success: true,
      profile: db.profile
    });
  }
);

// ----------------------------------------------------
// ADMIN SETTINGS
// ----------------------------------------------------

app.put(
  '/api/admin/settings',
  requireAdminAuth,
  (req: Request, res: Response) => {
    const db = getDb();

    db.settings = {
      ...db.settings,
      ...req.body
    };

    saveDb(db);

    logActivity(
      'Settings Updated',
      'Website Customization',
      'Website settings updated.'
    );

    res.json({
      success: true,
      settings: db.settings
    });
  }
);

// ----------------------------------------------------
// SECTION MANAGER
// ----------------------------------------------------

app.put(
  '/api/admin/sections',
  requireAdminAuth,
  (req: Request, res: Response) => {
    const db = getDb();

    if (!Array.isArray(req.body?.sections)) {
      return res.status(400).json({
        error: 'Invalid sections array.'
      });
    }

    db.sections = req.body.sections;

    saveDb(db);

    logActivity(
      'Sections Updated',
      'Section Builder',
      'Section configuration updated.'
    );

    res.json({
      success: true,
      sections: db.sections
    });
  }
);

// ----------------------------------------------------
// GENERIC CMS CRUD
// ----------------------------------------------------

function setupCrud<T extends { id: string }>(
  routeKey: string,
  categoryName: string,
  getArray: (db: PortfolioData) => T[],
  setArray: (db: PortfolioData, arr: T[]) => void
) {
  // CREATE
  app.post(
    `/api/admin/${routeKey}`,
    requireAdminAuth,
    (req: Request, res: Response) => {
      const db = getDb();

      const arr = getArray(db) || [];

      const newItem = {
        ...req.body,
        id:
          typeof req.body?.id === 'string' && req.body.id
            ? req.body.id
            : `${routeKey}-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        createdAt: new Date().toISOString()
      } as T;

      if (arr.some(item => item.id === newItem.id)) {
        return res.status(409).json({
          error: 'An item with this ID already exists.'
        });
      }

      arr.push(newItem);

      setArray(db, arr);

      saveDb(db);

      logActivity(
        `Created ${categoryName}`,
        categoryName,
        `Created item: ${newItem.id}`
      );

      res.status(201).json({
        success: true,
        item: newItem
      });
    }
  );

  // UPDATE
  app.put(
    `/api/admin/${routeKey}/:id`,
    requireAdminAuth,
    (req: Request, res: Response) => {
      const db = getDb();

      const arr = getArray(db) || [];
      const id = String(req.params.id);

      const index = arr.findIndex(item => item.id === id);

      if (index === -1) {
        return res.status(404).json({
          error: `${categoryName} item not found.`
        });
      }

      const updatedItem = {
        ...arr[index],
        ...req.body,
        id: arr[index].id,
        updatedAt: new Date().toISOString()
      } as T;

      arr[index] = updatedItem;

      setArray(db, arr);

      saveDb(db);

      logActivity(
        `Updated ${categoryName}`,
        categoryName,
        `Updated item: ${id}`
      );

      res.json({
        success: true,
        item: updatedItem
      });
    }
  );

  // DELETE
  app.delete(
    `/api/admin/${routeKey}/:id`,
    requireAdminAuth,
    (req: Request, res: Response) => {
      const db = getDb();

      const arr = getArray(db) || [];
      const id = String(req.params.id);

      const filtered = arr.filter(item => item.id !== id);

      if (filtered.length === arr.length) {
        return res.status(404).json({
          error: `${categoryName} item not found.`
        });
      }

      setArray(db, filtered);

      saveDb(db);

      logActivity(
        `Deleted ${categoryName}`,
        categoryName,
        `Deleted item ID: ${id}`
      );

      res.json({
        success: true,
        message: 'Item deleted successfully.'
      });
    }
  );
}

// ----------------------------------------------------
// REGISTER CMS MODULES
// ----------------------------------------------------

setupCrud(
  'education',
  'Education',
  db => db.education,
  (db, arr) => db.education = arr
);

setupCrud(
  'projects',
  'Projects',
  db => db.projects,
  (db, arr) => db.projects = arr
);

setupCrud(
  'skills',
  'Skills',
  db => db.skills,
  (db, arr) => db.skills = arr
);

setupCrud(
  'skill-categories',
  'Skill Categories',
  db => db.skillCategories,
  (db, arr) => db.skillCategories = arr
);

setupCrud(
  'experience',
  'Experience',
  db => db.experience,
  (db, arr) => db.experience = arr
);

setupCrud(
  'certifications',
  'Certifications',
  db => db.certifications,
  (db, arr) => db.certifications = arr
);

setupCrud(
  'achievements',
  'Achievements',
  db => db.achievements,
  (db, arr) => db.achievements = arr
);

setupCrud(
  'services',
  'Services',
  db => db.services,
  (db, arr) => db.services = arr
);

setupCrud(
  'testimonials',
  'Testimonials',
  db => db.testimonials,
  (db, arr) => db.testimonials = arr
);

// ----------------------------------------------------
// DUPLICATE PROJECT
// ----------------------------------------------------

app.post(
  '/api/admin/projects/:id/duplicate',
  requireAdminAuth,
  (req: Request, res: Response) => {
    const db = getDb();

    const project = (db.projects || []).find(
      item => item.id === String(req.params.id)
    );

    if (!project) {
      return res.status(404).json({
        error: 'Project not found.'
      });
    }

    const duplicatedProject = {
      ...project,
      id: `proj-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
      title: `${project.title} (Copy)`,
      slug: `${project.slug}-copy-${Date.now()}`,
      isPublished: false,
      displayOrder: project.displayOrder + 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    db.projects.push(duplicatedProject);

    saveDb(db);

    logActivity(
      'Duplicated Project',
      'Projects',
      `Duplicated project: ${project.title}`
    );

    res.status(201).json({
      success: true,
      item: duplicatedProject
    });
  }
);

// ----------------------------------------------------
// CONTACT MESSAGE MANAGEMENT
// ----------------------------------------------------

app.put(
  '/api/admin/messages/:id',
  requireAdminAuth,
  (req: Request, res: Response) => {
    const db = getDb();

    const msg = (db.contactMessages || []).find(
      item => item.id === String(req.params.id)
    );

    if (!msg) {
      return res.status(404).json({
        error: 'Message not found.'
      });
    }

    if (req.body.status !== undefined) {
      if (!['unread', 'read', 'archived'].includes(req.body.status)) {
        return res.status(400).json({
          error: 'Invalid message status.'
        });
      }

      msg.status = req.body.status;
    }

    if (typeof req.body.isStarred === 'boolean') {
      msg.isStarred = req.body.isStarred;
    }

    saveDb(db);

    res.json({
      success: true,
      item: msg
    });
  }
);

app.delete(
  '/api/admin/messages/:id',
  requireAdminAuth,
  (req: Request, res: Response) => {
    const db = getDb();

    const initialLength = (db.contactMessages || []).length;

    db.contactMessages = (db.contactMessages || []).filter(
      item => item.id !== String(req.params.id)
    );

    if (db.contactMessages.length === initialLength) {
      return res.status(404).json({
        error: 'Message not found.'
      });
    }

    saveDb(db);

    logActivity(
      'Deleted Contact Message',
      'Contact',
      `Deleted message ID: ${req.params.id}`
    );

    res.json({ success: true });
  }
);

// ----------------------------------------------------
// IMAGE VALIDATION HELPERS
// ----------------------------------------------------

function getImageExtension(mimeType: string): string | null {
  const extensions: Record<string, string> = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/webp': '.webp',
    'image/gif': '.gif'
  };

  return extensions[mimeType] || null;
}

function validateImageBuffer(
  buffer: Buffer,
  mimeType: string
): boolean {
  if (mimeType === 'image/png') {
    return buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
      );
  }

  if (mimeType === 'image/jpeg') {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }

  if (mimeType === 'image/gif') {
    const signature = buffer.subarray(0, 6).toString('ascii');

    return signature === 'GIF87a' || signature === 'GIF89a';
  }

  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }

  return false;
}

// ----------------------------------------------------
// MEDIA LIBRARY: UPLOAD
// ----------------------------------------------------

app.post(
  '/api/admin/media/upload',
  requireAdminAuth,
  (req: Request, res: Response) => {
    try {
      const {
        filename,
        base64Data,
        category = 'general',
        tags = []
      } = req.body || {};

      if (
        typeof filename !== 'string' ||
        typeof base64Data !== 'string' ||
        !filename.trim()
      ) {
        return res.status(400).json({
          error: 'Filename and base64Data are required.'
        });
      }

      const matches = base64Data.match(
        /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/]+=*)$/
      );

      if (!matches) {
        return res.status(400).json({
          error: 'Only PNG, JPG, WEBP and GIF images are supported.'
        });
      }

      const mimeType = matches[1];
      const imageData = matches[2];

      const buffer = Buffer.from(imageData, 'base64');

      if (
        buffer.length === 0 ||
        buffer.length > MAX_UPLOAD_SIZE
      ) {
        return res.status(400).json({
          error: 'Image must be smaller than 5 MB.'
        });
      }

      if (!validateImageBuffer(buffer, mimeType)) {
        return res.status(400).json({
          error: 'Invalid image data.'
        });
      }

      const ext = getImageExtension(mimeType);

      if (!ext) {
        return res.status(400).json({
          error: 'Unsupported image type.'
        });
      }

      const safeBase = path
        .basename(filename, path.extname(filename))
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 80) || 'image';

      const uniqueName =
        `${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeBase}${ext}`;

      const targetPath = path.join(UPLOADS_DIR, uniqueName);

      fs.writeFileSync(targetPath, buffer, { flag: 'wx' });

      const mediaItem = {
        id: `med-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
        filename: uniqueName,
        originalName: filename.slice(0, 200),
        mimeType,
        size: buffer.length,
        url: `/uploads/${uniqueName}`,
        category: (
  ['education', 'projects', 'general', 'profile', 'certificates'].includes(category)
    ? category
    : 'general'
) as MediaItem['category'],
        tags: Array.isArray(tags)
          ? tags.filter((tag: unknown) => typeof tag === 'string').slice(0, 20)
          : [],
        uploadedAt: new Date().toISOString()
      };

      const db = getDb();

      db.media = [
        mediaItem,
        ...(db.media || [])
      ];

      saveDb(db);

      logActivity(
        'Media Uploaded',
        'Media Library',
        `Uploaded image ${uniqueName}`
      );

      res.status(201).json({
        success: true,
        item: mediaItem
      });
    } catch (error) {
      console.error('Media upload error:', error);

      res.status(500).json({
        error: 'Failed to process image upload.'
      });
    }
  }
);

// ----------------------------------------------------
// MEDIA LIBRARY: IMPORT EXTERNAL IMAGE URL
// ----------------------------------------------------

app.post(
  '/api/admin/media/import-url',
  requireAdminAuth,
  (req: Request, res: Response) => {
    const {
      url,
      originalName,
      category = 'general',
      tags = []
    } = req.body || {};

    if (typeof url !== 'string') {
      return res.status(400).json({
        error: 'Image URL is required.'
      });
    }

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(url);
    } catch {
      return res.status(400).json({
        error: 'Invalid image URL.'
      });
    }

    if (!['https:', 'http:'].includes(parsedUrl.protocol)) {
      return res.status(400).json({
        error: 'Only HTTP and HTTPS URLs are supported.'
      });
    }

    const mediaItem = {
      id: `med-${Date.now()}-${crypto.randomUUID().slice(0, 6)}`,
      filename: path.basename(parsedUrl.pathname) || 'online-image',
      originalName:
        typeof originalName === 'string'
          ? originalName.slice(0, 200)
          : 'Online Asset',
      mimeType: 'image/external',
      size: 0,
      url: parsedUrl.toString(),
      category: (
  ['education', 'projects', 'general', 'profile', 'certificates'].includes(category)
    ? category
    : 'general'
) as MediaItem['category'],
      tags: Array.isArray(tags)
        ? tags.filter((tag: unknown) => typeof tag === 'string').slice(0, 20)
        : ['external'],
      uploadedAt: new Date().toISOString()
    };

    const db = getDb();

    db.media = [
      mediaItem,
      ...(db.media || [])
    ];

    saveDb(db);

    logActivity(
      'External Media Added',
      'Media Library',
      `Registered external image: ${parsedUrl.hostname}`
    );

    res.status(201).json({
      success: true,
      item: mediaItem
    });
  }
);

// ----------------------------------------------------
// MEDIA LIBRARY: SAFE DELETE
// ----------------------------------------------------

app.delete(
  '/api/admin/media/:id',
  requireAdminAuth,
  (req: Request, res: Response) => {
    const db = getDb();

    const mediaItem = (db.media || []).find(
      item => item.id === String(req.params.id)
    );

    if (!mediaItem) {
      return res.status(404).json({
        error: 'Media item not found.'
      });
    }

    const isForce = req.query.force === 'true';

    const references: string[] = [];

    if (db.profile.avatarUrl === mediaItem.url) {
      references.push('Profile Avatar');
    }

    if (db.profile.coverUrl === mediaItem.url) {
      references.push('Profile Cover Image');
    }

    (db.projects || []).forEach(project => {
      if (project.thumbnailUrl === mediaItem.url) {
        references.push(`Project "${project.title}" Thumbnail`);
      }

      if (project.gallery?.includes(mediaItem.url)) {
        references.push(`Project "${project.title}" Gallery`);
      }
    });

    (db.education || []).forEach(item => {
      if (item.institutionLogo === mediaItem.url) {
        references.push(`Education "${item.institution}" Logo`);
      }
    });

    (db.certifications || []).forEach(item => {
      if (item.badgeUrl === mediaItem.url) {
        references.push(`Certification "${item.title}" Badge`);
      }
    });

    if (references.length > 0 && !isForce) {
      return res.status(409).json({
        error: `Asset is currently in use: ${references.join(', ')}`,
        inUse: true,
        references
      });
    }

    if (mediaItem.url.startsWith('/uploads/')) {
      const localFilePath = path.join(
        UPLOADS_DIR,
        path.basename(mediaItem.url)
      );

      if (fs.existsSync(localFilePath)) {
        try {
          fs.unlinkSync(localFilePath);
        } catch (error) {
          console.error('Could not delete image:', error);

          return res.status(500).json({
            error: 'Could not delete image file.'
          });
        }
      }
    }

    db.media = (db.media || []).filter(
      item => item.id !== String(req.params.id)
    );

    saveDb(db);

    logActivity(
      'Media Deleted',
      'Media Library',
      `Deleted media ${mediaItem.filename}`
    );

    res.json({ success: true });
  }
);

// ----------------------------------------------------
// BACKUP: EXPORT
// ----------------------------------------------------

app.get(
  '/api/admin/backup/export',
  requireAdminAuth,
  (_req: Request, res: Response) => {
    const db = getDb();

    const exportPayload = {
      version: '2.0.0',
      exportedAt: new Date().toISOString(),
      system: 'HANZLA.DEV CMS',
      data: db
    };

    res.setHeader(
      'Content-Disposition',
      `attachment; filename=hanzla_dev_backup_${Date.now()}.json`
    );

    res.setHeader('Content-Type', 'application/json');

    res.send(JSON.stringify(exportPayload, null, 2));
  }
);

// ----------------------------------------------------
// BACKUP: RESTORE
// ----------------------------------------------------

app.post(
  '/api/admin/backup/restore',
  requireAdminAuth,
  (req: Request, res: Response) => {
    try {
      const payload = req.body;

      const restoreData = payload?.data || payload;

      if (
        !restoreData ||
        typeof restoreData !== 'object' ||
        Array.isArray(restoreData) ||
        !restoreData.profile ||
        !restoreData.admin ||
        !Array.isArray(restoreData.projects) ||
        !restoreData.settings
      ) {
        return res.status(400).json({
          error: 'Invalid backup structure.'
        });
      }

      const currentDb = getDb();

      if (!restoreData.admin.passwordHash) {
        restoreData.admin.passwordHash =
          currentDb.admin.passwordHash;
      }

      saveDb(restoreData as PortfolioData);

      logActivity(
        'Database Restored',
        'Backup & Restore',
        'Portfolio database restored from backup.'
      );

      res.json({
        success: true,
        message: 'Database restored successfully.'
      });
    } catch (error) {
      console.error('Backup restore error:', error);

      res.status(500).json({
        error: 'Backup restore failed.'
      });
    }
  }
);

// ----------------------------------------------------
// BACKUP: RESET DEMO DATA
// ----------------------------------------------------

app.post(
  '/api/admin/backup/reset-demo',
  requireAdminAuth,
  (_req: Request, res: Response) => {
    const currentDb = getDb();

    const freshData = cloneData(initialPortfolioData);

    // Preserve the existing admin account.
    freshData.admin = {
      ...freshData.admin,
      ...currentDb.admin
    };

    saveDb(freshData);

    logActivity(
      'Reset to Demo Data',
      'Backup & Restore',
      'Portfolio demo data restored while preserving admin credentials.'
    );

    res.json({
      success: true,
      message: 'Demo data restored successfully.'
    });
  }
);

// ----------------------------------------------------
// HEALTH CHECK
// ----------------------------------------------------

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    application: 'HANZLA.DEV',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString()
  });
});

// ----------------------------------------------------
// FRONTEND SERVING
// ----------------------------------------------------

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');

    const vite = await createViteServer({
      server: {
        middlewareMode: true
      },
      appType: 'spa'
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');

    if (!fs.existsSync(path.join(distPath, 'index.html'))) {
      throw new Error(
        'Production build not found. Run the build command first.'
      );
    }

    app.use(
      express.static(distPath, {
        index: false
      })
    );

    // Express 5 compatible SPA fallback.
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Unknown API routes.
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      error: 'API endpoint not found.'
    });
  });

  // Global error handler.
  app.use(
    (
      error: any,
      _req: Request,
      res: Response,
      _next: NextFunction
    ) => {
      console.error('Server error:', error);

      if (res.headersSent) {
        return;
      }

      res.status(error.status || 500).json({
        error:
          error.status === 413
            ? 'Request payload is too large.'
            : 'An internal server error occurred.'
      });
    }
  );

  app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `🚀 HANZLA.DEV Portfolio & Advanced CMS running on http://localhost:${PORT}`
    );

    console.log(
      `Environment: ${process.env.NODE_ENV || 'development'}`
    );
  });
}

// ----------------------------------------------------
// START APPLICATION
// ----------------------------------------------------

startServer().catch(error => {
  console.error('Failed to start HANZLA.DEV:', error);
  process.exit(1);
});
