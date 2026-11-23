import { PortfolioData, ContactMessage, MediaItem, Project, Skill, Experience, Education, Certification, Achievement, Service, Testimonial, SectionConfig, WebsiteSettings, Profile, BackupEntry, BackupConfig } from './types/portfolio';

const API_BASE = '/api';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem('hanzla_admin_token');
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem('hanzla_admin_token', token);
    } else {
      localStorage.removeItem('hanzla_admin_token');
    }
  } catch (e) {
    console.error('Storage error:', e);
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});

  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let errorMsg = 'Request failed';
    try {
      const errorData = await response.json();
      errorMsg = errorData.error || errorMsg;
    } catch {
      errorMsg = `HTTP Error ${response.status}: ${response.statusText}`;
    }
    throw new Error(errorMsg);
  }

  return response.json();
}

async function downloadAuthenticatedBlob(url: string, fallbackFilename: string): Promise<void> {
  const token = getStoredToken();
  const response = await fetch(`${API_BASE}${url}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!response.ok) {
    let errorMsg = `Download failed (HTTP ${response.status})`;
    try {
      const errJson = await response.json();
      errorMsg = errJson.error || errorMsg;
    } catch {
      // ignore parse failure
    }
    throw new Error(errorMsg);
  }

  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match ? match[1] : fallbackFilename;

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}

export const api = {
  // Public
  getPublicPortfolio: () => request<Omit<PortfolioData, 'admin' | 'contactMessages' | 'media' | 'activityLogs'>>('/portfolio'),

  submitContact: (data: { name: string; email: string; subject: string; message: string; honeypot?: string }) =>
    request<{ success: boolean; message: string }>('/contact', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  // Auth
  login: (credentials: { username: string; password: string }) =>
    request<{ success: boolean; token: string; isDefaultPassword?: boolean; user: { id: string; username: string; email: string } }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    }),

  checkAuth: () => request<{ authenticated: boolean; isDefaultPassword?: boolean; user?: any }>('/auth/me'),

  logout: () => request<{ success: boolean }>('/auth/logout', { method: 'POST' }),

  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    request<{ success: boolean; message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateAccount: (data: { currentPassword: string; username?: string; email?: string }) =>
    request<{ success: boolean; admin: { username: string; email: string } }>('/auth/update-account', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  // Admin Data
  getAdminPortfolio: () => request<PortfolioData>('/admin/portfolio'),

  updateProfile: (profile: Partial<Profile>) =>
    request<{ success: boolean; profile: Profile }>('/admin/profile', {
      method: 'PUT',
      body: JSON.stringify(profile),
    }),

  updateSettings: (settings: Partial<WebsiteSettings>) =>
    request<{ success: boolean; settings: WebsiteSettings }>('/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),

  updateSections: (sections: SectionConfig[]) =>
    request<{ success: boolean; sections: SectionConfig[] }>('/admin/sections', {
      method: 'PUT',
      body: JSON.stringify({ sections }),
    }),

  // Generic CRUD
  createItem: <T>(moduleKey: string, item: any) =>
    request<{ success: boolean; item: T }>(`/admin/${moduleKey}`, {
      method: 'POST',
      body: JSON.stringify(item),
    }),

  updateItem: <T>(moduleKey: string, id: string, item: any) =>
    request<{ success: boolean; item: T }>(`/admin/${moduleKey}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(item),
    }),

  deleteItem: (moduleKey: string, id: string) =>
    request<{ success: boolean }>(`/admin/${moduleKey}/${id}`, {
      method: 'DELETE',
    }),

  duplicateProject: (id: string) =>
    request<{ success: boolean; item: Project }>(`/admin/projects/${id}/duplicate`, {
      method: 'POST',
    }),

  // Messages
  updateMessageStatus: (id: string, status?: string, isStarred?: boolean) =>
    request<{ success: boolean; item: ContactMessage }>(`/admin/messages/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status, isStarred }),
    }),

  deleteMessage: (id: string) =>
    request<{ success: boolean }>(`/admin/messages/${id}`, {
      method: 'DELETE',
    }),

  // Media
  uploadMedia: (data: { filename: string; base64Data: string; category?: string; tags?: string[] }) =>
    request<{ success: boolean; item: MediaItem }>('/admin/media/upload', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  importMediaUrl: (data: { url: string; originalName?: string; category?: string; tags?: string[] }) =>
    request<{ success: boolean; item: MediaItem }>('/admin/media/import-url', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  deleteMedia: (id: string, force = false) =>
    request<{ success: boolean; inUse?: boolean; references?: string[] }>(`/admin/media/${id}${force ? '?force=true' : ''}`, {
      method: 'DELETE',
    }),

  // Enterprise Backup & Recovery
  downloadInstantBackup: () =>
    downloadAuthenticatedBlob('/admin/backup/export', `hanzla_dev_backup_${Date.now()}.json`),

  getBackups: () =>
    request<{ backups: BackupEntry[]; config: BackupConfig }>('/admin/backups'),

  updateBackupConfig: (config: Partial<BackupConfig>) =>
    request<{ success: boolean; config: BackupConfig }>('/admin/backups/config', {
      method: 'PUT',
      body: JSON.stringify(config),
    }),

  createBackup: (type: 'manual-db' | 'media-zip' | 'full-zip', notes?: string) =>
    request<{ success: boolean; backup: BackupEntry }>('/admin/backups/create', {
      method: 'POST',
      body: JSON.stringify({ type, notes }),
    }),

  verifyBackup: (id: string) =>
    request<{ success: boolean; valid: boolean; checksumMatch: boolean; structureValid: boolean; reason?: string; backup: BackupEntry }>(
      `/admin/backups/${id}/verify`,
      { method: 'POST' }
    ),

  downloadBackupById: (id: string, filename: string) =>
    downloadAuthenticatedBlob(`/admin/backups/${id}/download`, filename),

  restoreBackupById: (id: string) =>
    request<{ success: boolean; message: string; safetyBackup: BackupEntry }>(
      `/admin/backups/${id}/restore`,
      { method: 'POST' }
    ),

  deleteBackupById: (id: string) =>
    request<{ success: boolean }>(`/admin/backups/${id}`, {
      method: 'DELETE',
    }),

  restoreBackup: (payload: any) =>
    request<{ success: boolean; message: string; safetyBackup?: BackupEntry }>('/admin/backup/restore', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resetDemoData: () =>
    request<{ success: boolean; message: string; safetyBackup?: BackupEntry }>('/admin/backup/reset-demo', {
      method: 'POST',
    }),
};
