import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import JSZip from 'jszip';
import { initialPortfolioData, hashPassword } from './src/defaultData.js';
import { PortfolioData, ActivityLog, BackupEntry, BackupConfig } from './src/types/portfolio.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'portfolio_db.json');
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const BACKUP_MANIFEST_FILE = path.join(BACKUPS_DIR, 'manifest.json');
const BACKUP_CONFIG_FILE = path.join(BACKUPS_DIR, 'config.json');
const UPLOADS_DIR = path.join(__dirname, 'public', 'uploads');

// Ensure directories exist
[DATA_DIR, BACKUPS_DIR, UPLOADS_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// In-memory token storage for reliable auth
const activeSessions = new Map<string, { username: string; expiresAt: number }>();

// Security: Rate limiting for login attempts (Brute Force Protection)
const loginAttempts = new Map<string, { attempts: number; lockedUntil: number }>();

// Security: Rate limiting for contact submissions (Anti-Spam)
const contactAttempts = new Map<string, { count: number; resetAt: number }>();

// ----------------------------------------------------
// SECURITY & VALIDATION HELPERS
// ----------------------------------------------------
function isSafeHttpUrl(value?: string | null): boolean {
  if (!value || value.trim() === '' || value.trim() === '#') return true;
  const trimmed = value.trim();
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function sanitizeText(value: unknown, maxLen: number): string {
  return String(value || '')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function resolveSafeChild(baseDir: string, childName: string): string | null {
  const baseResolved = path.resolve(baseDir);
  const targetResolved = path.resolve(baseResolved, childName);
  if (targetResolved === baseResolved || !targetResolved.startsWith(baseResolved + path.sep)) {
    return null;
  }
  return targetResolved;
}

function verifyImageMagicBytes(ext: string, buffer: Buffer): { valid: boolean; reason?: string } {
  if (buffer.length === 0) return { valid: false, reason: 'Empty image buffer' };

  if (ext === '.png') {
    const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
    if (buffer.length < 4 || !buffer.subarray(0, 4).equals(pngSig)) {
      return { valid: false, reason: 'Invalid PNG file signature' };
    }
  } else if (ext === '.jpg' || ext === '.jpeg') {
    if (buffer.length < 3 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
      return { valid: false, reason: 'Invalid JPEG file signature' };
    }
  } else if (ext === '.gif') {
    const header = buffer.subarray(0, 6).toString('ascii');
    if (header !== 'GIF87a' && header !== 'GIF89a') {
      return { valid: false, reason: 'Invalid GIF file signature' };
    }
  } else if (ext === '.webp') {
    if (
      buffer.length < 12 ||
      buffer.subarray(0, 4).toString('ascii') !== 'RIFF' ||
      buffer.subarray(8, 12).toString('ascii') !== 'WEBP'
    ) {
      return { valid: false, reason: 'Invalid WEBP file signature' };
    }
  } else if (ext === '.svg') {
    const svgText = buffer.toString('utf-8');
    if (!/<svg[\s>]/i.test(svgText)) {
      return { valid: false, reason: 'Invalid SVG markup' };
    }
    if (/<script[\s>]/i.test(svgText) || /javascript:/i.test(svgText) || /\son\w+\s*=/i.test(svgText)) {
      return { valid: false, reason: 'SVG contains disallowed active script content' };
    }
  }

  return { valid: true };
}

function sanitizeDbForBackup(db: PortfolioData): Record<string, any> {
  const cloned = JSON.parse(JSON.stringify(db));
  if (cloned.admin) {
    cloned.admin = {
      id: cloned.admin.id,
      username: cloned.admin.username,
      email: cloned.admin.email,
      lastLogin: cloned.admin.lastLogin,
      createdAt: cloned.admin.createdAt,
    };
  }
  return cloned;
}

// ----------------------------------------------------
// DATABASE PERSISTENCE HELPERS
// ----------------------------------------------------
function getDb(): PortfolioData {
  try {
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, 'utf-8');
      return JSON.parse(content);
    }
  } catch (err) {
    console.error('Error reading DB file, reinitializing with default data:', err);
  }
  saveDb(initialPortfolioData);
  return initialPortfolioData;
}

function saveDb(data: PortfolioData): void {
  try {
    const tempFile = `${DB_FILE}.tmp.${Date.now()}`;
    fs.writeFileSync(tempFile, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tempFile, DB_FILE);
  } catch (err) {
    console.error('Failed to write to DB file:', err);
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
    username,
  };
  db.activityLogs = [log, ...(db.activityLogs || [])].slice(0, 150);
  saveDb(db);
}

// ----------------------------------------------------
// ENTERPRISE BACKUP & PROTECTION MANAGER
// ----------------------------------------------------
const DEFAULT_BACKUP_CONFIG: BackupConfig = {
  autoBackupEnabled: true,
  intervalHours: 12,
  retentionCount: 10,
};

function loadBackupConfig(): BackupConfig {
  try {
    if (fs.existsSync(BACKUP_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(BACKUP_CONFIG_FILE, 'utf-8'));
      return {
        autoBackupEnabled: Boolean(parsed.autoBackupEnabled ?? true),
        intervalHours: Math.max(1, Math.min(168, Number(parsed.intervalHours) || 12)),
        retentionCount: Math.max(2, Math.min(50, Number(parsed.retentionCount) || 10)),
        lastAutoBackupAt: parsed.lastAutoBackupAt,
      };
    }
  } catch (err) {
    console.error('Failed to read backup config:', err);
  }
  return { ...DEFAULT_BACKUP_CONFIG };
}

function saveBackupConfig(cfg: BackupConfig): void {
  const temp = `${BACKUP_CONFIG_FILE}.tmp.${Date.now()}`;
  fs.writeFileSync(temp, JSON.stringify(cfg, null, 2), 'utf-8');
  fs.renameSync(temp, BACKUP_CONFIG_FILE);
}

function loadBackupManifest(): BackupEntry[] {
  try {
    if (fs.existsSync(BACKUP_MANIFEST_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(BACKUP_MANIFEST_FILE, 'utf-8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (err) {
    console.error('Failed to read backup manifest:', err);
  }
  return [];
}

function saveBackupManifest(entries: BackupEntry[]): void {
  const temp = `${BACKUP_MANIFEST_FILE}.tmp.${Date.now()}`;
  fs.writeFileSync(temp, JSON.stringify(entries, null, 2), 'utf-8');
  fs.renameSync(temp, BACKUP_MANIFEST_FILE);
}

function computeSha256(buf: Buffer): string {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function enforceBackupRetention(entries: BackupEntry[], config: BackupConfig): BackupEntry[] {
  const limit = Math.max(2, config.retentionCount || 10);
  if (entries.length <= limit) return entries;

  const sorted = [...entries].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const kept = sorted.slice(0, limit);
  const removed = sorted.slice(limit);

  for (const old of removed) {
    const safePath = resolveSafeChild(BACKUPS_DIR, old.filename);
    if (safePath && fs.existsSync(safePath)) {
      try {
        fs.unlinkSync(safePath);
      } catch (e) {
        console.warn('Could not unlink pruned backup:', e);
      }
    }
  }
  return kept;
}

function createDatabaseBackup(
  type: 'manual-db' | 'auto-db' | 'pre-restore' | 'pre-reset',
  notes = ''
): BackupEntry {
  const db = getDb();
  const sanitized = sanitizeDbForBackup(db);
  const payload = {
    version: '2.0.0',
    exportedAt: new Date().toISOString(),
    system: 'HANZLA.DEV CMS',
    backupType: type,
    data: sanitized,
  };

  const jsonString = JSON.stringify(payload, null, 2);
  const buffer = Buffer.from(jsonString, 'utf-8');
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const rand = Math.random().toString(36).substring(2, 6);
  const filename = `hanzla_${type}_${stamp}_${rand}.json`;
  const targetPath = path.join(BACKUPS_DIR, filename);

  fs.writeFileSync(targetPath, buffer);

  const entry: BackupEntry = {
    id: `bak-${Date.now()}-${rand}`,
    filename,
    type,
    sizeBytes: buffer.length,
    sha256: computeSha256(buffer),
    createdAt: new Date().toISOString(),
    verified: true,
    notes: notes || undefined,
  };

  const cfg = loadBackupConfig();
  const manifest = enforceBackupRetention([entry, ...loadBackupManifest()], cfg);
  saveBackupManifest(manifest);

  return entry;
}

async function createMediaZipBackup(notes = ''): Promise<BackupEntry> {
  const zip = new JSZip();
  const db = getDb();
  const mediaFolder = zip.folder('uploads');
  const imagesFolder = zip.folder('portfolio-images');

  if (mediaFolder && fs.existsSync(UPLOADS_DIR)) {
    for (const file of fs.readdirSync(UPLOADS_DIR)) {
      const fullPath = path.join(UPLOADS_DIR, file);
      if (fs.statSync(fullPath).isFile()) {
        mediaFolder.file(file, fs.readFileSync(fullPath));
      }
    }
  }

  const publicImagesDir = path.join(__dirname, 'public', 'images');
  if (imagesFolder && fs.existsSync(publicImagesDir)) {
    for (const file of fs.readdirSync(publicImagesDir)) {
      const fullPath = path.join(publicImagesDir, file);
      if (fs.statSync(fullPath).isFile()) {
        imagesFolder.file(file, fs.readFileSync(fullPath));
      }
    }
  }

  zip.file('media-manifest.json', JSON.stringify(db.media || [], null, 2));

  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const rand = Math.random().toString(36).substring(2, 6);
  const filename = `hanzla_media-zip_${stamp}_${rand}.zip`;
  fs.writeFileSync(path.join(BACKUPS_DIR, filename), buffer);

  const entry: BackupEntry = {
    id: `bak-${Date.now()}-${rand}`,
    filename,
    type: 'media-zip',
    sizeBytes: buffer.length,
    sha256: computeSha256(buffer),
    createdAt: new Date().toISOString(),
    verified: true,
    notes: notes || 'Uploaded & portfolio media archive',
  };

  const cfg = loadBackupConfig();
  const manifest = enforceBackupRetention([entry, ...loadBackupManifest()], cfg);
  saveBackupManifest(manifest);

  return entry;
}

async function createCompleteProjectZipBackup(notes = ''): Promise<BackupEntry> {
  const zip = new JSZip();
  const excludedDirs = new Set(['node_modules', 'dist', '.git', 'backups', '.next']);
  const excludedFiles = new Set(['.env', '.env.local', '.env.production', 'portfolio_db.backup.json']);

  function addDirRecursive(currentDir: string, zipRelativeBase: string) {
    for (const item of fs.readdirSync(currentDir)) {
      if (excludedDirs.has(item) || excludedFiles.has(item) || item.includes('.tmp.')) continue;
      const fullPath = path.join(currentDir, item);
      const relPath = zipRelativeBase ? `${zipRelativeBase}/${item}` : item;
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory()) {
        addDirRecursive(fullPath, relPath);
      } else if (stat.isFile()) {
        if (relPath === 'data/portfolio_db.json') {
          // Always store sanitized DB inside complete project ZIP (zero password hashes)
          const sanitized = sanitizeDbForBackup(getDb());
          zip.file(relPath, JSON.stringify(sanitized, null, 2));
        } else {
          zip.file(relPath, fs.readFileSync(fullPath));
        }
      }
    }
  }

  addDirRecursive(__dirname, '');

  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const rand = Math.random().toString(36).substring(2, 6);
  const filename = `hanzla_full-project_${stamp}_${rand}.zip`;
  fs.writeFileSync(path.join(BACKUPS_DIR, filename), buffer);

  const entry: BackupEntry = {
    id: `bak-${Date.now()}-${rand}`,
    filename,
    type: 'full-zip',
    sizeBytes: buffer.length,
    sha256: computeSha256(buffer),
    createdAt: new Date().toISOString(),
    verified: true,
    notes: notes || 'Complete project codebase, media & sanitized database',
  };

  const cfg = loadBackupConfig();
  const manifest = enforceBackupRetention([entry, ...loadBackupManifest()], cfg);
  saveBackupManifest(manifest);

  return entry;
}

async function verifyBackupEntry(entry: BackupEntry): Promise<{
  valid: boolean;
  checksumMatch: boolean;
  structureValid: boolean;
  reason?: string;
}> {
  const safePath = resolveSafeChild(BACKUPS_DIR, entry.filename);
  if (!safePath || !fs.existsSync(safePath)) {
    return { valid: false, checksumMatch: false, structureValid: false, reason: 'Backup file missing from storage' };
  }

  const buffer = fs.readFileSync(safePath);
  const actualSha = computeSha256(buffer);
  const checksumMatch = actualSha === entry.sha256;

  let structureValid = false;
  let reason: string | undefined;

  if (entry.filename.endsWith('.json')) {
    try {
      const parsed = JSON.parse(buffer.toString('utf-8'));
      const payload = parsed.data || parsed;
      const hasCore = Boolean(payload?.profile && Array.isArray(payload?.projects) && payload?.settings);
      const hasPasswordLeak = Boolean(payload?.admin?.passwordHash);
      structureValid = hasCore && !hasPasswordLeak;
      if (!hasCore) reason = 'Invalid database backup schema';
      if (hasPasswordLeak) reason = 'Backup contains unsanitized passwordHash field';
    } catch {
      reason = 'Corrupted JSON structure';
    }
  } else if (entry.filename.endsWith('.zip')) {
    try {
      const loadedZip = await JSZip.loadAsync(buffer);
      structureValid = Object.keys(loadedZip.files).length > 0;
      if (!structureValid) reason = 'ZIP archive is empty';
    } catch {
      reason = 'Corrupted ZIP archive';
    }
  }

  return {
    valid: checksumMatch && structureValid,
    checksumMatch,
    structureValid,
    reason,
  };
}

function startAutoBackupScheduler(): void {
  setInterval(() => {
    try {
      const cfg = loadBackupConfig();
      if (!cfg.autoBackupEnabled) return;
      const lastTime = cfg.lastAutoBackupAt ? new Date(cfg.lastAutoBackupAt).getTime() : 0;
      const intervalMs = cfg.intervalHours * 60 * 60 * 1000;
      if (Date.now() - lastTime >= intervalMs) {
        const created = createDatabaseBackup('auto-db', `Scheduled automatic backup (${cfg.intervalHours}h cycle)`);
        cfg.lastAutoBackupAt = created.createdAt;
        saveBackupConfig(cfg);
        logActivity('Scheduled Auto Backup', 'Backup & Restore', `Automatic database backup created (${created.filename})`, 'Scheduler');
      }
    } catch (err) {
      console.error('Auto backup scheduler check failed:', err);
    }
  }, 15 * 60 * 1000).unref();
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

// Auth token verification middleware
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
    loginAttempts.delete(ip);

    const token = crypto.randomBytes(32).toString('hex');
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

  const currentAttempts = (attemptInfo?.attempts || 0) + 1;
  const lockedUntil = currentAttempts >= 5 ? now + 15 * 60 * 1000 : 0;
  loginAttempts.set(ip, { attempts: currentAttempts, lockedUntil });

  logActivity('Failed Login Attempt', 'Security', `Failed login attempt from IP: ${ip}`, 'System');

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
  if (!currentPassword || !newPassword || String(newPassword).length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters long for security.' });
  }

  const db = getDb();
  if (hashPassword(currentPassword) !== db.admin.passwordHash) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }

  db.admin.passwordHash = hashPassword(newPassword);
  saveDb(db);
  logActivity('Password Changed', 'Security', 'Admin password updated securely.', db.admin.username);

  res.json({ success: true, message: 'Password updated successfully.' });
});

app.put('/api/auth/update-account', requireAdminAuth, (req: Request, res: Response) => {
  const { currentPassword, username, email } = req.body;
  if (!currentPassword) {
    return res.status(400).json({ error: 'Current password is required to update account credentials.' });
  }

  const db = getDb();
  if (hashPassword(String(currentPassword)) !== db.admin.passwordHash) {
    return res.status(401).json({ error: 'Current password verification failed.' });
  }

  const oldUsername = db.admin.username;
  if (username !== undefined) {
    const cleanUsername = String(username).trim();
    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(cleanUsername)) {
      return res.status(400).json({
        error: 'Username must be 3–30 characters and contain only letters, numbers, dots, underscores, or hyphens.'
      });
    }
    db.admin.username = cleanUsername;

    // Keep active sessions aligned with new username
    for (const [tok, sess] of activeSessions.entries()) {
      if (sess.username === oldUsername) {
        activeSessions.set(tok, { ...sess, username: cleanUsername });
      }
    }
  }

  if (email !== undefined) {
    const cleanEmail = String(email).trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ error: 'Please provide a valid administrator email address.' });
    }
    db.admin.email = cleanEmail;
  }

  saveDb(db);
  logActivity(
    'Account Credentials Updated',
    'Security',
    `Admin account updated (${oldUsername} -> ${db.admin.username})`,
    db.admin.username
  );

  res.json({
    success: true,
    admin: { username: db.admin.username, email: db.admin.email }
  });
});

// ----------------------------------------------------
// PUBLIC DATA ENDPOINTS
// ----------------------------------------------------
app.get('/api/portfolio', (_req: Request, res: Response) => {
  const db = getDb();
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
  const ip = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const rate = contactAttempts.get(ip);
  if (rate && rate.resetAt > now && rate.count >= 25) {
    return res.status(429).json({ error: 'Too many inquiries sent recently. Please try again shortly.' });
  }
  if (!rate || rate.resetAt <= now) {
    contactAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    rate.count += 1;
  }

  const { name, email, subject, message, honeypot } = req.body;

  if (honeypot) {
    return res.status(200).json({ success: true, message: 'Message transmitted successfully.' });
  }

  if (!name || !email || !message) {
    return res.status(400).json({ error: 'Please fill in all required fields (name, email, message).' });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(String(email).trim())) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const cleanName = sanitizeText(name, 100);
  const cleanEmail = sanitizeText(email, 150);
  const cleanSubject = sanitizeText(subject || 'General Inquiry', 200);
  const cleanMessage = sanitizeText(message, 3000);

  if (!cleanName || !cleanMessage) {
    return res.status(400).json({ error: 'Please enter valid text for your name and message.' });
  }

  const db = getDb();
  const newMessage = {
    id: `msg-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    name: cleanName,
    email: cleanEmail,
    subject: cleanSubject,
    message: cleanMessage,
    status: 'unread' as const,
    isStarred: false,
    receivedAt: new Date().toISOString(),
    senderIp: req.ip || '127.0.0.1'
  };

  db.contactMessages = [newMessage, ...(db.contactMessages || [])];
  saveDb(db);

  logActivity('Contact Message Received', 'Contact', `New inquiry from ${cleanName} (${cleanEmail}): "${cleanSubject}"`);

  res.status(201).json({
    success: true,
    message: 'Thank you! Your message has been received. Hanzla will review it and reply shortly.'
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
  const body = req.body || {};
  if (body.resumeUrl && !isSafeHttpUrl(body.resumeUrl)) {
    return res.status(400).json({ error: 'Resume URL must be a valid http(s) URL or relative path.' });
  }
  if (body.socials) {
    for (const [k, v] of Object.entries(body.socials)) {
      if (v && !isSafeHttpUrl(String(v))) {
        return res.status(400).json({ error: `Invalid social URL for "${k}". Only http:// and https:// URLs are allowed.` });
      }
    }
  }

  const db = getDb();
  db.profile = { ...db.profile, ...body };
  saveDb(db);
  logActivity('Profile Updated', 'Profile', 'Personal profile and contact info updated', (req as any).adminUser);
  res.json({ success: true, profile: db.profile });
});

// Settings & Customization
app.put('/api/admin/settings', requireAdminAuth, (req: Request, res: Response) => {
  const db = getDb();
  db.settings = { ...db.settings, ...req.body };
  saveDb(db);
  logActivity('Settings Updated', 'Website Customization', 'Theme, brand, and layout settings saved', (req as any).adminUser);
  res.json({ success: true, settings: db.settings });
});

// Sections Reordering & Toggle
app.put('/api/admin/sections', requireAdminAuth, (req: Request, res: Response) => {
  const db = getDb();
  if (Array.isArray(req.body.sections)) {
    db.sections = req.body.sections;
    saveDb(db);
    logActivity('Sections Reordered', 'Section Builder', 'Section layout and visibility configurations updated', (req as any).adminUser);
    return res.json({ success: true, sections: db.sections });
  }
  res.status(400).json({ error: 'Invalid sections array' });
});

function validateModuleUrls(routeKey: string, payload: any): string | null {
  if (routeKey === 'projects') {
    const urlFields = ['githubUrl', 'liveDemoUrl', 'demoUrl', 'documentationUrl', 'videoUrl'];
    for (const field of urlFields) {
      if (payload[field] && !isSafeHttpUrl(String(payload[field]))) {
        return `Invalid URL for ${field}. Only http://, https://, or relative asset paths are permitted.`;
      }
    }
    if (Array.isArray(payload.externalResources)) {
      for (const r of payload.externalResources) {
        if (r?.url && !isSafeHttpUrl(String(r.url))) {
          return `Invalid external resource URL for "${r.label || 'resource'}".`;
        }
      }
    }
  }
  return null;
}

// Generic CRUD Handlers
function setupCrud<T extends { id: string }>(
  routeKey: string,
  categoryName: string,
  getArray: (db: PortfolioData) => T[],
  setArray: (db: PortfolioData, arr: T[]) => void
) {
  app.post(`/api/admin/${routeKey}`, requireAdminAuth, (req: Request, res: Response) => {
    const urlErr = validateModuleUrls(routeKey, req.body);
    if (urlErr) return res.status(400).json({ error: urlErr });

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
    logActivity(`Created ${categoryName}`, categoryName, `Created item: ${(newItem as any).title || (newItem as any).name || newItem.id}`, (req as any).adminUser);
    res.status(201).json({ success: true, item: newItem });
  });

  app.put(`/api/admin/${routeKey}/:id`, requireAdminAuth, (req: Request, res: Response) => {
    const urlErr = validateModuleUrls(routeKey, req.body);
    if (urlErr) return res.status(400).json({ error: urlErr });

    const db = getDb();
    const arr = getArray(db) || [];
    const index = arr.findIndex(item => item.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: `${categoryName} item not found` });
    }
    arr[index] = { ...arr[index], ...req.body, updatedAt: new Date().toISOString() };
    setArray(db, arr);
    saveDb(db);
    logActivity(`Updated ${categoryName}`, categoryName, `Updated item: ${(arr[index] as any).title || (arr[index] as any).name || arr[index].id}`, (req as any).adminUser);
    res.json({ success: true, item: arr[index] });
  });

  app.delete(`/api/admin/${routeKey}/:id`, requireAdminAuth, (req: Request, res: Response) => {
    const db = getDb();
    const arr = getArray(db) || [];
    const filtered = arr.filter(item => item.id !== req.params.id);
    if (filtered.length === arr.length) {
      return res.status(404).json({ error: `${categoryName} item not found` });
    }
    setArray(db, filtered);
    saveDb(db);
    logActivity(`Deleted ${categoryName}`, categoryName, `Deleted item ID: ${req.params.id}`, (req as any).adminUser);
    res.json({ success: true, message: 'Item deleted successfully' });
  });
}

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
  logActivity('Duplicated Project', 'Projects', `Duplicated project: ${project.title}`, (req as any).adminUser);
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
  logActivity('Deleted Contact Message', 'Contact', `Deleted contact message ID: ${req.params.id}`, (req as any).adminUser);
  res.json({ success: true });
});

// ----------------------------------------------------
// MEDIA LIBRARY WITH UPLOAD SECURITY & DELETION SAFEGUARD
// ----------------------------------------------------
app.post('/api/admin/media/upload', requireAdminAuth, (req: Request, res: Response) => {
  try {
    const { filename, base64Data, category = 'general', tags = [] } = req.body;
    if (!filename || !base64Data) {
      return res.status(400).json({ error: 'Filename and base64Data are required' });
    }

    const matches = String(base64Data).match(/^data:([A-Za-z0-9.+\/-]+);base64,(.+)$/);
    let mimeType = 'image/png';
    let buffer: Buffer;

    if (matches && matches.length === 3) {
      mimeType = matches[1].toLowerCase();
      buffer = Buffer.from(matches[2], 'base64');
    } else {
      buffer = Buffer.from(String(base64Data), 'base64');
    }

    // Enforce 10MB decoded file size limit
    const MAX_BYTES = 10 * 1024 * 1024;
    if (buffer.length > MAX_BYTES) {
      return res.status(400).json({ error: 'File exceeds maximum 10MB upload limit.' });
    }

    const ext = path.extname(String(filename)).toLowerCase() || '.png';
    const allowedExts = ['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg'];
    if (!allowedExts.includes(ext)) {
      return res.status(400).json({ error: 'Invalid file format. Supported: PNG, JPG, JPEG, WEBP, GIF, SVG' });
    }

    const sigCheck = verifyImageMagicBytes(ext, buffer);
    if (!sigCheck.valid) {
      return res.status(400).json({ error: sigCheck.reason || 'Uploaded file failed security verification.' });
    }

    const safeBase = path.basename(String(filename), ext).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60) || 'asset';
    const uniqueName = `${Date.now()}-${safeBase}${ext}`;
    const targetPath = resolveSafeChild(UPLOADS_DIR, uniqueName);
    if (!targetPath) {
      return res.status(400).json({ error: 'Invalid upload destination path' });
    }

    fs.writeFileSync(targetPath, buffer);

    const mediaItem = {
      id: `med-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      filename: uniqueName,
      originalName: sanitizeText(filename, 120),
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

    logActivity('Media Uploaded', 'Media Library', `Uploaded image ${uniqueName} (${Math.round(buffer.length / 1024)} KB)`, (req as any).adminUser);

    res.status(201).json({ success: true, item: mediaItem });
  } catch (err: any) {
    console.error('File upload error:', err);
    res.status(500).json({ error: 'Failed to process file upload: ' + err.message });
  }
});

app.post('/api/admin/media/import-url', requireAdminAuth, (req: Request, res: Response) => {
  const { url, originalName, category = 'general', tags = [] } = req.body;
  if (!url || !isSafeHttpUrl(String(url)) || !String(url).trim().startsWith('http')) {
    return res.status(400).json({ error: 'A valid http:// or https:// image URL is required' });
  }

  const cleanUrl = String(url).trim();
  const mediaItem = {
    id: `med-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    filename: path.basename(cleanUrl).split('?')[0].replace(/[^a-zA-Z0-9._-]/g, '_') || 'online-image.jpg',
    originalName: sanitizeText(originalName || 'Online Asset', 120),
    mimeType: 'image/jpeg',
    size: 0,
    url: cleanUrl,
    category,
    tags: Array.isArray(tags) ? tags : ['external'],
    uploadedAt: new Date().toISOString()
  };

  const db = getDb();
  db.media = [mediaItem, ...(db.media || [])];
  saveDb(db);

  logActivity('External Media Added', 'Media Library', `Registered remote image URL`, (req as any).adminUser);
  res.status(201).json({ success: true, item: mediaItem });
});

app.delete('/api/admin/media/:id', requireAdminAuth, (req: Request, res: Response) => {
  const db = getDb();
  const mediaItem = (db.media || []).find(m => m.id === req.params.id);
  if (!mediaItem) return res.status(404).json({ error: 'Media item not found' });

  const isForce = req.query.force === 'true';
  const references: string[] = [];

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

  if (references.length > 0 && !isForce) {
    return res.status(409).json({
      error: `Asset is currently in active use by: ${references.join(', ')}. Pass ?force=true to confirm deletion.`,
      inUse: true,
      references
    });
  }

  if (mediaItem.url.startsWith('/uploads/')) {
    const filenameOnly = mediaItem.url.replace('/uploads/', '');
    const safeFilePath = resolveSafeChild(UPLOADS_DIR, filenameOnly);
    if (safeFilePath && fs.existsSync(safeFilePath)) {
      try {
        fs.unlinkSync(safeFilePath);
      } catch (e) {
        console.warn('Could not delete file from disk:', e);
      }
    }
  }

  db.media = db.media.filter(m => m.id !== req.params.id);
  saveDb(db);
  logActivity('Media Deleted', 'Media Library', `Deleted media ${mediaItem.filename} (${references.length > 0 ? 'Force deleted' : 'Clean'})`, (req as any).adminUser);
  res.json({ success: true });
});

// ----------------------------------------------------
// ENTERPRISE BACKUP, VERIFICATION & RECOVERY ROUTES
// ----------------------------------------------------
app.get('/api/admin/backups', requireAdminAuth, (_req: Request, res: Response) => {
  const backups = loadBackupManifest().sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  const config = loadBackupConfig();
  res.json({ backups, config });
});

app.put('/api/admin/backups/config', requireAdminAuth, (req: Request, res: Response) => {
  const current = loadBackupConfig();
  const nextConfig: BackupConfig = {
    autoBackupEnabled: req.body.autoBackupEnabled !== undefined ? Boolean(req.body.autoBackupEnabled) : current.autoBackupEnabled,
    intervalHours: Math.max(1, Math.min(168, Number(req.body.intervalHours) || current.intervalHours)),
    retentionCount: Math.max(2, Math.min(50, Number(req.body.retentionCount) || current.retentionCount)),
    lastAutoBackupAt: current.lastAutoBackupAt,
  };
  saveBackupConfig(nextConfig);
  logActivity('Backup Config Updated', 'Backup & Restore', `Auto-backup: ${nextConfig.autoBackupEnabled ? 'ON' : 'OFF'}, Interval: ${nextConfig.intervalHours}h, Retention: ${nextConfig.retentionCount}`, (req as any).adminUser);
  res.json({ success: true, config: nextConfig });
});

app.post('/api/admin/backups/create', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const type = req.body.type as 'manual-db' | 'media-zip' | 'full-zip';
    const notes = sanitizeText(req.body.notes || '', 200);
    let backup: BackupEntry;

    if (type === 'media-zip') {
      backup = await createMediaZipBackup(notes);
    } else if (type === 'full-zip') {
      backup = await createCompleteProjectZipBackup(notes);
    } else {
      backup = createDatabaseBackup('manual-db', notes || 'Manual database backup');
    }

    logActivity('Backup Created', 'Backup & Restore', `Created ${backup.type} backup (${backup.filename})`, (req as any).adminUser);
    res.status(201).json({ success: true, backup });
  } catch (err: any) {
    console.error('Backup creation failed:', err);
    res.status(500).json({ error: 'Failed to create backup: ' + err.message });
  }
});

app.post('/api/admin/backups/:id/verify', requireAdminAuth, async (req: Request, res: Response) => {
  const manifest = loadBackupManifest();
  const idx = manifest.findIndex((b) => b.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Backup record not found' });

  const result = await verifyBackupEntry(manifest[idx]);
  manifest[idx] = { ...manifest[idx], verified: result.valid };
  saveBackupManifest(manifest);

  res.json({
    success: true,
    ...result,
    backup: manifest[idx],
  });
});

app.get('/api/admin/backups/:id/download', requireAdminAuth, (req: Request, res: Response) => {
  const manifest = loadBackupManifest();
  const entry = manifest.find((b) => b.id === req.params.id);
  if (!entry) return res.status(404).json({ error: 'Backup record not found' });

  const safePath = resolveSafeChild(BACKUPS_DIR, entry.filename);
  if (!safePath || !fs.existsSync(safePath)) {
    return res.status(404).json({ error: 'Backup file not found on disk' });
  }

  const contentType = entry.filename.endsWith('.zip') ? 'application/zip' : 'application/json';
  res.setHeader('Content-Disposition', `attachment; filename="${entry.filename}"`);
  res.setHeader('Content-Type', contentType);
  res.sendFile(safePath);
});

app.post('/api/admin/backups/:id/restore', requireAdminAuth, async (req: Request, res: Response) => {
  try {
    const manifest = loadBackupManifest();
    const entry = manifest.find((b) => b.id === req.params.id);
    if (!entry) return res.status(404).json({ error: 'Backup record not found' });
    if (!entry.filename.endsWith('.json')) {
      return res.status(400).json({ error: 'Only JSON database snapshots can be restored directly via CMS.' });
    }

    const verification = await verifyBackupEntry(entry);
    if (!verification.valid) {
      return res.status(400).json({ error: `Backup verification failed: ${verification.reason || 'Checksum mismatch'}` });
    }

    const safePath = resolveSafeChild(BACKUPS_DIR, entry.filename)!;
    const raw = JSON.parse(fs.readFileSync(safePath, 'utf-8'));
    const restoreData = raw.data || raw;

    // Create Pre-Restore Safety Backup automatically BEFORE overwriting
    const safetyBackup = createDatabaseBackup('pre-restore', `Automatic Pre-Restore safety snapshot before restoring ${entry.filename}`);

    const currentDb = getDb();
    restoreData.admin = {
      ...restoreData.admin,
      id: currentDb.admin.id,
      username: restoreData.admin?.username || currentDb.admin.username,
      email: restoreData.admin?.email || currentDb.admin.email,
      passwordHash: currentDb.admin.passwordHash,
      createdAt: currentDb.admin.createdAt,
      lastLogin: currentDb.admin.lastLogin,
    };

    saveDb(restoreData);
    logActivity('Database Restored', 'Backup & Restore', `Restored from ${entry.filename} (Safety backup: ${safetyBackup.filename})`, (req as any).adminUser);
    res.json({
      success: true,
      message: `Database restored successfully. Pre-Restore safety backup saved (${safetyBackup.filename}).`,
      safetyBackup,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Restore failed: ' + err.message });
  }
});

app.delete('/api/admin/backups/:id', requireAdminAuth, (req: Request, res: Response) => {
  const manifest = loadBackupManifest();
  const entry = manifest.find((b) => b.id === req.params.id);
  if (!entry) return res.status(404).json({ error: 'Backup record not found' });

  const safePath = resolveSafeChild(BACKUPS_DIR, entry.filename);
  if (safePath && fs.existsSync(safePath)) {
    try {
      fs.unlinkSync(safePath);
    } catch (e) {
      console.warn('Could not delete backup file:', e);
    }
  }

  saveBackupManifest(manifest.filter((b) => b.id !== req.params.id));
  logActivity('Backup Deleted', 'Backup & Restore', `Removed backup archive ${entry.filename}`, (req as any).adminUser);
  res.json({ success: true });
});

// Sanitized Instant Backup Export (NEVER includes passwordHash or secrets)
app.get('/api/admin/backup/export', requireAdminAuth, (_req: Request, res: Response) => {
  const db = getDb();
  const sanitized = sanitizeDbForBackup(db);
  const exportPayload = {
    version: '2.0.0',
    exportedAt: new Date().toISOString(),
    system: 'HANZLA.DEV CMS',
    data: sanitized
  };
  res.setHeader('Content-Disposition', `attachment; filename=hanzla_dev_backup_${Date.now()}.json`);
  res.setHeader('Content-Type', 'application/json');
  res.send(JSON.stringify(exportPayload, null, 2));
});

// Upload & Restore Backup with Schema Validation + Pre-Restore Safety Backup
app.post('/api/admin/backup/restore', requireAdminAuth, (req: Request, res: Response) => {
  try {
    const payload = req.body;
    const restoreData = payload.data || payload;
    if (!restoreData || !restoreData.profile || !Array.isArray(restoreData.projects) || !restoreData.settings) {
      return res.status(400).json({ error: 'Invalid backup schema. Required portfolio fields are missing.' });
    }

    const safetyBackup = createDatabaseBackup('pre-restore', 'Automatic Pre-Restore safety snapshot before JSON import');

    const currentDb = getDb();
    restoreData.admin = {
      ...restoreData.admin,
      id: currentDb.admin.id,
      username: restoreData.admin?.username || currentDb.admin.username,
      email: restoreData.admin?.email || currentDb.admin.email,
      passwordHash: currentDb.admin.passwordHash,
      createdAt: currentDb.admin.createdAt,
      lastLogin: currentDb.admin.lastLogin,
    };

    saveDb(restoreData);
    logActivity('Database Restored', 'Backup & Restore', `Portfolio database restored from uploaded JSON (Pre-Restore safety: ${safetyBackup.filename})`, (req as any).adminUser);
    res.json({
      success: true,
      message: `Database restored successfully. Pre-Restore safety backup saved (${safetyBackup.filename}).`,
      safetyBackup
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Restore failed: ' + err.message });
  }
});

// Reset to Demo Data with Pre-Reset Safety Backup
app.post('/api/admin/backup/reset-demo', requireAdminAuth, (req: Request, res: Response) => {
  const safetyBackup = createDatabaseBackup('pre-reset', 'Automatic Pre-Reset safety snapshot before resetting to defaults');
  const currentDb = getDb();
  const nextData: PortfolioData = {
    ...JSON.parse(JSON.stringify(initialPortfolioData)),
    // Preserve active admin credentials so the admin is never unexpectedly locked out
    admin: { ...currentDb.admin },
  };
  saveDb(nextData);
  logActivity('Reset to Demo Data', 'Backup & Restore', `Portfolio reset to defaults (Pre-Reset safety: ${safetyBackup.filename})`, (req as any).adminUser);
  res.json({
    success: true,
    message: `Portfolio reset successfully. Pre-Reset safety backup saved (${safetyBackup.filename}).`,
    safetyBackup
  });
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

  startAutoBackupScheduler();

  app.listen(PORT, '127.0.0.1', () => {
  console.log(`🚀 HANZLA.DEV Portfolio & Advanced CMS running on http://localhost:${PORT}`);
});
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
