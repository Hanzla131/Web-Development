import React, { useState, useEffect } from 'react';
import { 
  Shield, LayoutDashboard, User, Home, BookOpen, Code, Briefcase, 
  GraduationCap, Award, Trophy, Layers, MessageSquare, Image as ImageIcon, 
  Palette, Sliders, HardDrive, Key, FileText, LogOut, Plus, Edit2, 
  Trash2, Copy, Eye, Save, Check, AlertCircle, 
  Upload, RefreshCw, Star, Download, ChevronUp, ChevronDown, CheckCircle2, 
  X, Lock, Mail, ArrowLeft, Loader2, ShieldCheck, FileArchive, FolderArchive, Clock
} from 'lucide-react';
import { 
  PortfolioData, ContactMessage, WebsiteSettings, Profile, BackupEntry, BackupConfig
} from '../types/portfolio';
import { api, setStoredToken } from '../api';
import { MediaPickerModal } from '../components/MediaPickerModal';

interface AdminDashboardProps {
  onClose: () => void;
  onRefreshPublicData: () => void;
}

type TabType = 
  | 'overview' 
  | 'profile' 
  | 'hero' 
  | 'projects' 
  | 'skills' 
  | 'experience' 
  | 'education' 
  | 'certifications' 
  | 'achievements' 
  | 'services' 
  | 'testimonials' 
  | 'messages' 
  | 'media' 
  | 'customization' 
  | 'sections' 
  | 'backup' 
  | 'security' 
  | 'logs';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onClose, onRefreshPublicData }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  
  // Login credentials state
  const [loginUsername, setLoginUsername] = useState('admin');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Active Tab
  const [activeTab, setActiveTab] = useState<TabType>('overview');

  // Full Admin Data
  const [data, setData] = useState<PortfolioData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Enterprise Backup State
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [backupConfig, setBackupConfig] = useState<BackupConfig>({
    autoBackupEnabled: true,
    intervalHours: 24,
    retentionCount: 15,
  });
  const [backupBusy, setBackupBusy] = useState<string | null>(null);

  // Media Picker Modal State
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [mediaPickerCallback, setMediaPickerCallback] = useState<((url: string) => void) | null>(null);
  const [mediaPickerCategory, setMediaPickerCategory] = useState<any>('general');

  // Item Edit Modal States
  const [editingItem, setEditingItem] = useState<{ module: string; item: any; isNew: boolean } | null>(null);

  // Message View Modal
  const [selectedMessage, setSelectedMessage] = useState<ContactMessage | null>(null);

  // Security Form States
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [accountForm, setAccountForm] = useState({ username: '', email: '', currentPassword: '' });
  const [securityMessage, setSecurityMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Check initial authentication
  useEffect(() => {
    checkCurrentAuth();
  }, []);

  const checkCurrentAuth = async () => {
    setAuthLoading(true);
    try {
      const res = await api.checkAuth();
      if (res.authenticated) {
        setIsAuthenticated(true);
        loadAdminData();
      } else {
        setIsAuthenticated(false);
      }
    } catch {
      setIsAuthenticated(false);
    } finally {
      setAuthLoading(false);
    }
  };

  const loadBackups = async () => {
    try {
      const res = await api.getBackups();
      setBackups(res.backups || []);
      if (res.config) setBackupConfig(res.config);
    } catch (err: any) {
      console.error('Error fetching backups:', err);
    }
  };

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const adminData = await api.getAdminPortfolio();
      setData(adminData);
      setAccountForm((prev) => ({
        ...prev,
        username: adminData.admin?.username || 'admin',
        email: adminData.admin?.email || '',
      }));
      await loadBackups();
    } catch (err: any) {
      console.error('Error fetching admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setAuthLoading(true);

    try {
      const res = await api.login({ username: loginUsername, password: loginPassword });
      setStoredToken(res.token);
      setIsAuthenticated(true);
      await loadAdminData();
      onRefreshPublicData();
    } catch (err: any) {
      setLoginError(err.message || 'Invalid admin credentials');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await api.logout();
    setStoredToken(null);
    setIsAuthenticated(false);
  };

  const showNotification = (msg: string) => {
    setErrorBanner(null);
    setSaveStatus(msg);
    setTimeout(() => setSaveStatus(null), 3500);
  };

  const showError = (msg: string) => {
    setSaveStatus(null);
    setErrorBanner(msg);
  };

  // Trigger media picker with callback
  const pickMedia = (onSelect: (url: string) => void, cat: any = 'general') => {
    setMediaPickerCallback(() => onSelect);
    setMediaPickerCategory(cat);
    setMediaPickerOpen(true);
  };

  // Generic Save for Top-level objects (Profile, Settings)
  const saveProfile = async (profileData: Partial<Profile>) => {
    if (!data) return;
    try {
      const res = await api.updateProfile(profileData);
      setData({ ...data, profile: res.profile });
      onRefreshPublicData();
      showNotification('Profile updated successfully!');
    } catch (err: any) {
      showError(err.message || 'Failed to update profile');
    }
  };

  const saveSettings = async (settingsData: Partial<WebsiteSettings>) => {
    if (!data) return;
    try {
      const res = await api.updateSettings(settingsData);
      setData({ ...data, settings: res.settings });
      onRefreshPublicData();
      showNotification('Website settings saved!');
    } catch (err: any) {
      showError(err.message || 'Failed to save website settings');
    }
  };

  // Section Ordering and Visibility
  const toggleSection = async (secId: string) => {
    if (!data) return;
    const updated = data.sections.map(s => s.id === secId ? { ...s, isEnabled: !s.isEnabled } : s);
    try {
      await api.updateSections(updated);
      setData({ ...data, sections: updated });
      onRefreshPublicData();
    } catch (err: any) {
      showError(err.message || 'Failed to toggle section');
    }
  };

  const moveSection = async (index: number, direction: 'up' | 'down') => {
    if (!data) return;
    const newIdx = direction === 'up' ? index - 1 : index + 1;
    if (newIdx < 0 || newIdx >= data.sections.length) return;

    const updated = [...data.sections];
    const [moved] = updated.splice(index, 1);
    updated.splice(newIdx, 0, moved);

    // Reassign displayOrder
    updated.forEach((s, i) => s.displayOrder = i + 1);

    try {
      await api.updateSections(updated);
      setData({ ...data, sections: updated });
      onRefreshPublicData();
    } catch (err: any) {
      showError(err.message || 'Failed to reorder sections');
    }
  };

  // Generic Item CRUD Handlers
  const handleSaveItem = async (module: string, itemData: any, isNew: boolean) => {
    try {
      if (isNew) {
        await api.createItem(module, itemData);
      } else {
        await api.updateItem(module, itemData.id, itemData);
      }
      setEditingItem(null);
      await loadAdminData();
      onRefreshPublicData();
      showNotification(`Saved ${module} successfully!`);
    } catch (err: any) {
      showError(err.message || `Failed to save ${module}`);
    }
  };

  const handleDeleteItem = async (module: string, id: string, name = 'item') => {
    if (confirm(`Are you sure you want to delete this ${name}?`)) {
      try {
        await api.deleteItem(module, id);
        await loadAdminData();
        onRefreshPublicData();
        showNotification(`Deleted ${name} successfully!`);
      } catch (err: any) {
        showError(err.message || `Failed to delete ${name}`);
      }
    }
  };

  const handleDuplicateProject = async (id: string) => {
    try {
      await api.duplicateProject(id);
      await loadAdminData();
      onRefreshPublicData();
      showNotification('Project duplicated successfully!');
    } catch (err: any) {
      showError(err.message || 'Failed to duplicate project');
    }
  };

  // Security Actions
  const handleUpdateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecurityMessage(null);
    if (!accountForm.currentPassword) {
      setSecurityMessage({ type: 'error', text: 'Current password is required to change username or email' });
      return;
    }
    try {
      const res = await api.updateAccount({
        currentPassword: accountForm.currentPassword,
        username: accountForm.username.trim(),
        email: accountForm.email.trim(),
      });
      if (data) {
        setData({
          ...data,
          admin: {
            ...data.admin,
            username: res.admin.username,
            email: res.admin.email,
          },
        });
      }
      setAccountForm((prev) => ({ ...prev, currentPassword: '' }));
      setSecurityMessage({ type: 'success', text: `Admin account updated! Active username: ${res.admin.username}` });
    } catch (err: any) {
      setSecurityMessage({ type: 'error', text: err.message || 'Failed to update admin account' });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSecurityMessage(null);
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setSecurityMessage({ type: 'error', text: 'New passwords do not match' });
      return;
    }
    try {
      await api.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword
      });
      if (data) {
        setData({ ...data, isDefaultPassword: false } as any);
      }
      setSecurityMessage({ type: 'success', text: 'Admin password changed successfully!' });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err: any) {
      setSecurityMessage({ type: 'error', text: err.message });
    }
  };

  // Enterprise Backup & Restore Handlers
  const handleDownloadBackup = async () => {
    setBackupBusy('instant-export');
    try {
      await api.downloadInstantBackup();
      showNotification('Sanitized JSON backup downloaded!');
    } catch (err: any) {
      showError(err.message || 'Failed to export backup');
    } finally {
      setBackupBusy(null);
    }
  };

  const handleCreateBackup = async (type: 'manual-db' | 'media-zip' | 'full-zip') => {
    setBackupBusy(type);
    try {
      const notesMap = {
        'manual-db': 'Manual database snapshot created from Admin CMS',
        'media-zip': 'Media archive including uploads and bespoke images',
        'full-zip': 'Complete project archive (code + config + sanitized DB + media)',
      };
      const res = await api.createBackup(type, notesMap[type]);
      await loadBackups();
      showNotification(`Created ${res.backup.filename} successfully!`);
    } catch (err: any) {
      showError(err.message || 'Failed to create backup');
    } finally {
      setBackupBusy(null);
    }
  };

  const handleVerifyBackup = async (id: string) => {
    setBackupBusy(`verify-${id}`);
    try {
      const res = await api.verifyBackup(id);
      await loadBackups();
      if (res.valid) {
        showNotification(`Verified ${res.backup.filename} — SHA-256 & structure intact.`);
      } else {
        showError(`Verification failed: ${res.reason || 'Corrupted backup'}`);
      }
    } catch (err: any) {
      showError(err.message || 'Verification failed');
    } finally {
      setBackupBusy(null);
    }
  };

  const handleDownloadBackupFile = async (id: string, filename: string) => {
    setBackupBusy(`dl-${id}`);
    try {
      await api.downloadBackupById(id, filename);
      showNotification(`Downloaded ${filename}`);
    } catch (err: any) {
      showError(err.message || 'Download failed');
    } finally {
      setBackupBusy(null);
    }
  };

  const handleRestoreFromHistory = async (id: string) => {
    if (!confirm('Restore database from this backup snapshot? An automatic pre-restore safety backup will be created first.')) {
      return;
    }
    setBackupBusy(`restore-${id}`);
    try {
      await api.restoreBackupById(id);
      await loadAdminData();
      onRefreshPublicData();
      showNotification('Database restored safely (pre-restore safety backup saved).');
    } catch (err: any) {
      showError(err.message || 'Restore failed');
    } finally {
      setBackupBusy(null);
    }
  };

  const handleDeleteBackup = async (id: string) => {
    if (!confirm('Delete this backup file from server disk?')) return;
    setBackupBusy(`del-${id}`);
    try {
      await api.deleteBackupById(id);
      await loadBackups();
      showNotification('Backup entry deleted.');
    } catch (err: any) {
      showError(err.message || 'Failed to delete backup');
    } finally {
      setBackupBusy(null);
    }
  };

  const handleSaveBackupConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBackupBusy('config');
    try {
      const res = await api.updateBackupConfig(backupConfig);
      setBackupConfig(res.config);
      showNotification('Auto-backup schedule & retention policy saved!');
    } catch (err: any) {
      showError(err.message || 'Failed to update backup schedule');
    } finally {
      setBackupBusy(null);
    }
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!confirm('Warning: Restoring this backup will replace current database content. An automatic pre-restore safety snapshot will be saved first. Proceed?')) {
      e.target.value = '';
      return;
    }

    try {
      const text = await file.text();
      const json = JSON.parse(text);
      await api.restoreBackup(json);
      await loadAdminData();
      onRefreshPublicData();
      showNotification('Backup restored successfully!');
    } catch (err: any) {
      showError('Failed to restore backup: ' + err.message);
    } finally {
      e.target.value = '';
    }
  };

  const handleResetDemo = async () => {
    if (confirm('Are you sure you want to reset the portfolio to original pristine data? A pre-reset safety backup will be saved first.')) {
      try {
        await api.resetDemoData();
        await loadAdminData();
        onRefreshPublicData();
        showNotification('Reset to pristine portfolio data successfully!');
      } catch (err: any) {
        showError(err.message || 'Failed to reset portfolio data');
      }
    }
  };

  // ----------------------------------------------------
  // RENDER: LOGIN SCREEN IF NOT AUTHENTICATED
  // ----------------------------------------------------
  if (!isAuthenticated) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#030712] font-mono text-xs">
        <div className="relative w-full max-w-md rounded-2xl bg-[#090d19] border border-cyan-500/30 p-8 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-cyan-500 to-purple-600 p-[1px] mx-auto shadow-lg shadow-cyan-500/30">
              <div className="w-full h-full bg-[#070b14] rounded-xl flex items-center justify-center">
                <Shield className="w-6 h-6 text-cyan-400" />
              </div>
            </div>
            <h2 className="text-xl font-bold text-white tracking-wide">HANZLA.DEV CMS</h2>
            <p className="text-slate-400 text-[11px]">
              Elite Portfolio Management & Central Control Plane
            </p>
          </div>

          {/* Quick Demo Credentials Reminder */}
          <div className="p-3 rounded-xl bg-cyan-950/40 border border-cyan-800/40 text-cyan-300 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5" />
              <span>Default Credentials:</span>
            </div>
            <div className="text-[11px] text-slate-300">
              Username: <span className="text-cyan-400 font-bold">admin</span> · Password: <span className="text-cyan-400 font-bold">admin1234</span>
            </div>
          </div>

          {loginError && (
            <div className="p-3 rounded-xl bg-rose-950/80 border border-rose-800 text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
              <span>{loginError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-slate-400">Admin Username</label>
              <input
                type="text"
                required
                value={loginUsername}
                onChange={(e) => setLoginUsername(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#030712] border border-white/10 text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between">
                <label className="text-slate-400">Password</label>
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="text-slate-500 hover:text-cyan-400"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-[#030712] border border-white/10 text-white focus:outline-none focus:border-cyan-400"
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-teal-400 hover:from-cyan-400 text-slate-950 font-bold uppercase tracking-wider shadow-lg shadow-cyan-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {authLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>Authenticate to Dashboard</span>
            </button>
          </form>

          <div className="pt-2 text-center">
            <button
              onClick={onClose}
              className="text-slate-500 hover:text-slate-300 flex items-center justify-center gap-1.5 mx-auto"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Public Portfolio</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#030712] text-cyan-400 font-mono text-sm space-y-3">
        <div className="text-center space-y-3">
          <Loader2 className="w-8 h-8 mx-auto animate-spin" />
          <p>Connecting to HANZLA.DEV CMS Database...</p>
        </div>
      </div>
    );
  }

  // Count unread messages
  const unreadCount = (data.contactMessages || []).filter(m => m.status === 'unread').length;

  return (
    <div className="fixed inset-0 z-50 flex bg-[#030712] text-slate-300 font-mono text-xs overflow-hidden">
      {/* ---------------------------------------------------- */}
      {/* SIDEBAR NAVIGATION */}
      {/* ---------------------------------------------------- */}
      <aside className="w-64 bg-[#070b14] border-r border-white/10 flex flex-col justify-between shrink-0 select-none">
        {/* Brand Header */}
        <div className="p-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-cyan-500 to-purple-600 p-[1px]">
              <div className="w-full h-full bg-[#070b14] rounded-lg flex items-center justify-center text-cyan-400">
                <Shield className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="font-bold text-white tracking-wide">HANZLA.DEV</div>
              <div className="text-[10px] text-cyan-400">ADMIN CONTROL</div>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-slate-900 text-slate-400 hover:text-white border border-slate-800"
            title="View Live Site"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Navigation Menu */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <div className="px-2 py-1 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
            Dashboard
          </div>
          <button
            onClick={() => setActiveTab('overview')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'overview' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>Overview & Stats</span>
          </button>

          <div className="px-2 pt-3 py-1 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
            Portfolio Content
          </div>
          <button
            onClick={() => setActiveTab('profile')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'profile' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <User className="w-4 h-4" />
            <span>Profile & Bio</span>
          </button>

          <button
            onClick={() => setActiveTab('hero')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'hero' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <Home className="w-4 h-4" />
            <span>Hero Section</span>
          </button>

          <button
            onClick={() => setActiveTab('projects')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'projects' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <BookOpen className="w-4 h-4" />
              <span>Projects CMS</span>
            </div>
            <span className="text-[10px] text-slate-500">{(data.projects || []).length}</span>
          </button>

          <button
            onClick={() => setActiveTab('skills')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'skills' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <Code className="w-4 h-4" />
              <span>Skills CMS</span>
            </div>
            <span className="text-[10px] text-slate-500">{(data.skills || []).length}</span>
          </button>

          <button
            onClick={() => setActiveTab('experience')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'experience' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <Briefcase className="w-4 h-4" />
            <span>Experience CMS</span>
          </button>

          <button
            onClick={() => setActiveTab('education')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'education' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>Education CMS</span>
          </button>

          <button
            onClick={() => setActiveTab('certifications')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'certifications' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>Certifications</span>
          </button>

          <button
            onClick={() => setActiveTab('achievements')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'achievements' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span>Achievements</span>
          </button>

          <button
            onClick={() => setActiveTab('services')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'services' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Services CMS</span>
          </button>

          <button
            onClick={() => setActiveTab('testimonials')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'testimonials' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <Star className="w-4 h-4" />
            <span>Testimonials</span>
          </button>

          <div className="px-2 pt-3 py-1 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
            Communication & Media
          </div>
          <button
            onClick={() => setActiveTab('messages')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'messages' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <MessageSquare className="w-4 h-4" />
              <span>Contact Messages</span>
            </div>
            {unreadCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-cyan-500 text-slate-950 font-bold text-[9px]">
                {unreadCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('media')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'media' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>Media Library</span>
          </button>

          <div className="px-2 pt-3 py-1 text-[10px] uppercase font-bold text-slate-500 tracking-wider">
            Site Engineering
          </div>
          <button
            onClick={() => setActiveTab('customization')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'customization' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>Theme & Colors</span>
          </button>

          <button
            onClick={() => setActiveTab('sections')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'sections' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Section Builder</span>
          </button>

          <button
            onClick={() => setActiveTab('backup')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'backup' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <HardDrive className="w-4 h-4" />
            <span>Backup & Restore</span>
          </button>

          <button
            onClick={() => setActiveTab('security')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'security' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <Key className="w-4 h-4" />
            <span>Admin Security</span>
          </button>

          <button
            onClick={() => setActiveTab('logs')}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'logs' ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40' : 'hover:bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Activity Logs</span>
          </button>
        </div>

        {/* User Footer with Logout */}
        <div className="p-3 border-t border-white/10 bg-[#050810] flex items-center justify-between">
          <div className="flex items-center gap-2 truncate">
            <div className="w-7 h-7 rounded-full bg-slate-800 flex items-center justify-center text-cyan-400 font-bold text-[10px]">
              {data.admin.username.charAt(0).toUpperCase()}
            </div>
            <div className="truncate">
              <div className="text-white font-bold truncate">{data.admin.username}</div>
              <div className="text-[10px] text-emerald-400">Online</div>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950 text-slate-400 hover:text-rose-300 border border-slate-800 transition-colors"
            title="Log out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* ---------------------------------------------------- */}
      {/* MAIN CONTENT AREA */}
      {/* ---------------------------------------------------- */}
      <main className="flex-1 flex flex-col overflow-hidden bg-[#030712]">
        {/* Top Action Bar */}
        <header className="h-14 px-6 bg-[#070b14]/90 border-b border-white/10 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-white font-bold text-sm uppercase tracking-wider">
              {activeTab}
            </span>
            {saveStatus && (
              <span className="px-2.5 py-1 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 text-[11px] animate-fade-in flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                <span>{saveStatus}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>View Public Portfolio</span>
            </button>
          </div>
        </header>

        {/* Dismissible Inline Error Banner */}
        {errorBanner && (
          <div className="bg-rose-950/90 border-b border-rose-700/60 px-6 py-2.5 flex items-center justify-between gap-4 text-xs font-mono text-rose-200 shrink-0">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorBanner}</span>
            </div>
            <button
              onClick={() => setErrorBanner(null)}
              className="p-1 rounded hover:bg-rose-900 text-rose-300 cursor-pointer"
              title="Dismiss Error"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Production Security Alert if using initial default password */}
        {(data as any).isDefaultPassword && (
          <div className="bg-amber-950/80 border-b border-amber-600/50 px-6 py-2.5 flex items-center justify-between gap-4 text-xs font-mono text-amber-200 shrink-0">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong>Security Advisory:</strong> Default setup password (<code className="bg-black/50 px-1.5 py-0.5 rounded text-amber-300">admin1234</code>) is active. Please update your password in Admin Security before public production deployment.
              </span>
            </div>
            <button
              onClick={() => setActiveTab('security')}
              className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold shrink-0 transition-colors cursor-pointer"
            >
              Update Password
            </button>
          </div>
        )}

        {/* Scrollable View Content */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8">
          {/* ==================================================== */}
          {/* TAB 1: OVERVIEW */}
          {/* ==================================================== */}
          {activeTab === 'overview' && (
            <div className="space-y-8 max-w-6xl">
              <div>
                <h2 className="text-2xl font-bold text-white tracking-tight">System Status & Metrics</h2>
                <p className="text-slate-400 mt-1">
                  Active production metrics, database health, and visitor communications.
                </p>
              </div>

              {/* Stats Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-5 rounded-2xl bg-[#090d19] border border-white/10 space-y-1">
                  <div className="text-[10px] uppercase text-slate-500">Live Projects</div>
                  <div className="text-3xl font-extrabold text-white">{(data.projects || []).length}</div>
                  <div className="text-[10px] text-cyan-400">
                    {(data.projects || []).filter(p => p.isFeatured).length} featured
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-[#090d19] border border-white/10 space-y-1">
                  <div className="text-[10px] uppercase text-slate-500">Skills Catalog</div>
                  <div className="text-3xl font-extrabold text-purple-400">{(data.skills || []).length}</div>
                  <div className="text-[10px] text-slate-400">across {(data.skillCategories || []).length} domains</div>
                </div>

                <div className="p-5 rounded-2xl bg-[#090d19] border border-white/10 space-y-1">
                  <div className="text-[10px] uppercase text-slate-500">Contact Inquiries</div>
                  <div className="text-3xl font-extrabold text-teal-400">{(data.contactMessages || []).length}</div>
                  <div className="text-[10px] text-emerald-400">{unreadCount} unread messages</div>
                </div>

                <div className="p-5 rounded-2xl bg-[#090d19] border border-white/10 space-y-1">
                  <div className="text-[10px] uppercase text-slate-500">Media Assets</div>
                  <div className="text-3xl font-extrabold text-amber-400">{(data.media || []).length}</div>
                  <div className="text-[10px] text-slate-400">Persistent disk storage</div>
                </div>
              </div>

              {/* Quick Actions Bar */}
              <div className="p-6 rounded-2xl bg-[#090d19] border border-white/10 space-y-4">
                <h3 className="font-bold text-white text-sm">Quick Architectural Actions</h3>
                <div className="flex flex-wrap gap-3">
                  <button
                    onClick={() => {
                      setEditingItem({
                        module: 'projects',
                        isNew: true,
                        item: {
                          title: '',
                          slug: `proj-${Date.now()}`,
                          shortDescription: '',
                          fullDescription: '',
                          thumbnailUrl: '/images/proj_hanzla_dev.jpg',
                          gallery: [],
                          technologies: ['Python', 'TypeScript'],
                          category: 'Python & AI',
                          githubUrl: '',
                          liveDemoUrl: '',
                          demoUrl: '',
                          documentationUrl: '',
                          externalResources: [],
                          openSourceCredit: '',
                          completedFeatures: [],
                          plannedFeatures: [],
                          completionDate: '2026-01',
                          status: 'Active',
                          isFeatured: false,
                          isPublished: true,
                          displayOrder: (data.projects || []).length + 1
                        }
                      });
                    }}
                    className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add New Project</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('media')}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-cyan-400" />
                    <span>Upload Laptop Image</span>
                  </button>

                  <button
                    onClick={handleDownloadBackup}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-purple-400" />
                    <span>Download JSON Backup</span>
                  </button>
                </div>
              </div>

              {/* Recent Activity Log Preview */}
              <div className="p-6 rounded-2xl bg-[#090d19] border border-white/10 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-white text-sm">Recent Audit Trail</h3>
                  <button onClick={() => setActiveTab('logs')} className="text-cyan-400 hover:underline">
                    View All Logs ({data.activityLogs?.length || 0})
                  </button>
                </div>

                <div className="space-y-2">
                  {(data.activityLogs || []).slice(0, 5).map((log) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl bg-[#030712] border border-white/5 flex items-center justify-between text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="text-white font-bold flex items-center gap-2">
                          <span className="text-cyan-400">{log.action}</span>
                          <span className="text-slate-500">[{log.category}]</span>
                        </div>
                        <div className="text-slate-400 text-[11px]">{log.details}</div>
                      </div>
                      <span className="text-[10px] text-slate-500">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 2: PROFILE & BIO */}
          {/* ==================================================== */}
          {activeTab === 'profile' && (
            <div className="max-w-4xl space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-white tracking-tight">Profile & Identity</h2>
                <p className="text-slate-400 mt-1">
                  Edit all personal details, narrative, contact emails, avatar, and social links.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#090d19] border border-white/10 space-y-6">
                {/* Visual Assets (Avatar & Cover) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pb-6 border-b border-white/10">
                  <div className="space-y-2">
                    <label className="text-slate-400 font-bold">Profile Portrait Image</label>
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-xl bg-slate-950 overflow-hidden border border-white/10 shrink-0">
                        <img
                          src={data.profile.avatarUrl || '/images/hanzla_avatar.jpg'}
                          alt="Avatar"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = '/images/hanzla_avatar.jpg';
                          }}
                        />
                      </div>
                      <div className="space-y-1.5 flex-1">
                        <input
                          type="text"
                          value={data.profile.avatarUrl}
                          onChange={(e) => setData({ ...data, profile: { ...data.profile, avatarUrl: e.target.value } })}
                          className="w-full px-3 py-1.5 rounded-lg bg-[#030712] border border-white/10 text-white text-[11px]"
                          placeholder="/images/hanzla_avatar.jpg"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => pickMedia((url) => setData({ ...data, profile: { ...data.profile, avatarUrl: url } }), 'profile')}
                            className="px-3 py-1 rounded bg-cyan-950 text-cyan-300 border border-cyan-800 text-[10px] hover:bg-cyan-900 cursor-pointer"
                          >
                            Pick / Upload Portrait
                          </button>
                          <button
                            type="button"
                            onClick={() => setData({ ...data, profile: { ...data.profile, avatarUrl: '/images/hanzla_avatar.jpg' } })}
                            className="px-3 py-1 rounded bg-slate-900 text-slate-300 border border-slate-700 text-[10px] hover:bg-slate-800 cursor-pointer"
                          >
                            Reset Default
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-slate-400 font-bold">Resume / CV Link (Optional)</label>
                    <input
                      type="text"
                      value={data.profile.resumeUrl}
                      onChange={(e) => setData({ ...data, profile: { ...data.profile, resumeUrl: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      placeholder="/uploads/resume.pdf or leave blank"
                    />
                    <div className="text-[10px] text-slate-500">
                      Upload your PDF to Media Library and paste the URL here when ready.
                    </div>
                  </div>
                </div>

                {/* Identity fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-slate-400">Full Name</label>
                    <input
                      type="text"
                      value={data.profile.fullName}
                      onChange={(e) => setData({ ...data, profile: { ...data.profile, fullName: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Identity Subtitle</label>
                    <input
                      type="text"
                      value={data.profile.professionalTitle}
                      onChange={(e) => setData({ ...data, profile: { ...data.profile, professionalTitle: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Personal Tagline</label>
                    <input
                      type="text"
                      value={data.profile.tagline}
                      onChange={(e) => setData({ ...data, profile: { ...data.profile, tagline: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Current Focus / Availability</label>
                    <select
                      value={data.profile.availability}
                      onChange={(e) => setData({ ...data, profile: { ...data.profile, availability: e.target.value as any } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    >
                      <option value="Open to Learning & Projects">Open to Learning & Projects</option>
                      <option value="Available for Collaborations">Available for Collaborations</option>
                      <option value="Focused on Studies">Focused on Studies</option>
                      <option value="Available for Hire">Available for Hire</option>
                      <option value="Open to Contract">Open to Contract</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Direct Email</label>
                    <input
                      type="email"
                      value={data.profile.email}
                      onChange={(e) => setData({ ...data, profile: { ...data.profile, email: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Location</label>
                    <input
                      type="text"
                      value={data.profile.location}
                      onChange={(e) => setData({ ...data, profile: { ...data.profile, location: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Current Class / Board</label>
                    <input
                      type="text"
                      value={data.profile.currentClass || ''}
                      onChange={(e) => setData({ ...data, profile: { ...data.profile, currentClass: e.target.value } })}
                      placeholder="e.g. Class 10 (Punjab Board)"
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Academic Performance (Percentage Only)</label>
                    <input
                      type="text"
                      value={data.profile.academicPerformance || ''}
                      onChange={(e) => setData({ ...data, profile: { ...data.profile, academicPerformance: e.target.value } })}
                      placeholder="e.g. 96% (Class 9)"
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-slate-400">Long-Term Ambition</label>
                    <input
                      type="text"
                      value={data.profile.ambition || ''}
                      onChange={(e) => setData({ ...data, profile: { ...data.profile, ambition: e.target.value } })}
                      placeholder="e.g. Aerospace Engineering"
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>
                </div>

                {/* Narrative Bios */}
                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-slate-400">Short Bio (Headline summary)</label>
                    <textarea
                      rows={2}
                      value={data.profile.shortBio}
                      onChange={(e) => setData({ ...data, profile: { ...data.profile, shortBio: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white resize-y"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Full Architectural Narrative</label>
                    <textarea
                      rows={5}
                      value={data.profile.fullBio}
                      onChange={(e) => setData({ ...data, profile: { ...data.profile, fullBio: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white resize-y"
                    />
                  </div>
                </div>

                {/* Social Handles */}
                <div className="space-y-3 pt-4 border-t border-white/10">
                  <div className="text-white font-bold">Social & Code Ecosystem Links</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="space-y-1">
                      <label className="text-slate-500">GitHub Profile</label>
                      <input
                        type="url"
                        value={data.profile.socials.github}
                        onChange={(e) => setData({ ...data, profile: { ...data.profile, socials: { ...data.profile.socials, github: e.target.value } } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-500">LinkedIn Profile</label>
                      <input
                        type="url"
                        value={data.profile.socials.linkedin}
                        onChange={(e) => setData({ ...data, profile: { ...data.profile, socials: { ...data.profile.socials, linkedin: e.target.value } } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-500">Twitter / X</label>
                      <input
                        type="url"
                        value={data.profile.socials.twitter || ''}
                        onChange={(e) => setData({ ...data, profile: { ...data.profile, socials: { ...data.profile.socials, twitter: e.target.value } } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Save button */}
                <div className="pt-4 flex justify-end">
                  <button
                    onClick={() => saveProfile(data.profile)}
                    className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20"
                  >
                    <Save className="w-4 h-4" />
                    <span>Save Profile Changes</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 3: HERO SECTION MANAGER */}
          {/* ==================================================== */}
          {activeTab === 'hero' && (
            <div className="max-w-4xl space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-white tracking-tight">Hero Section Manager</h2>
                <p className="text-slate-400 mt-1">
                  Configure headline, animated keywords, subheadline, and call-to-action buttons.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#090d19] border border-white/10 space-y-5">
                <div className="space-y-1">
                  <label className="text-slate-400">Primary Headline</label>
                  <input
                    type="text"
                    value={data.settings.heroHeadline}
                    onChange={(e) => setData({ ...data, settings: { ...data.settings, heroHeadline: e.target.value } })}
                    className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400">
                    Animated Specialty Words (Comma separated, rotated continuously)
                  </label>
                  <input
                    type="text"
                    value={data.settings.heroAnimatedWords.join(', ')}
                    onChange={(e) =>
                      setData({
                        ...data,
                        settings: {
                          ...data.settings,
                          heroAnimatedWords: e.target.value.split(',').map(s => s.trim()).filter(Boolean),
                        },
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400">Hero Subheadline</label>
                  <textarea
                    rows={3}
                    value={data.settings.heroSubheadline}
                    onChange={(e) => setData({ ...data, settings: { ...data.settings, heroSubheadline: e.target.value } })}
                    className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white resize-y"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-slate-400">Primary Button Label</label>
                    <input
                      type="text"
                      value={data.settings.primaryCtaText}
                      onChange={(e) => setData({ ...data, settings: { ...data.settings, primaryCtaText: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Primary Button Link</label>
                    <input
                      type="text"
                      value={data.settings.primaryCtaLink}
                      onChange={(e) => setData({ ...data, settings: { ...data.settings, primaryCtaLink: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Secondary Button Label</label>
                    <input
                      type="text"
                      value={data.settings.secondaryCtaText}
                      onChange={(e) => setData({ ...data, settings: { ...data.settings, secondaryCtaText: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Secondary Button Link</label>
                    <input
                      type="text"
                      value={data.settings.secondaryCtaLink}
                      onChange={(e) => setData({ ...data, settings: { ...data.settings, secondaryCtaLink: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    onClick={() => saveSettings(data.settings)}
                    className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-2 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>Save Hero Settings</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 4: PROJECTS CMS */}
          {/* ==================================================== */}
          {activeTab === 'projects' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">Projects Management</h2>
                  <p className="text-slate-400 mt-1">
                    Manage published portfolio projects ({(data.projects || []).filter(p => p.isPublished).length} published / {(data.projects || []).length} total), links, features, and visibility.
                  </p>
                </div>

                <button
                  onClick={() => {
                    setEditingItem({
                      module: 'projects',
                      isNew: true,
                      item: {
                        title: '',
                        slug: `project-${Date.now()}`,
                        shortDescription: '',
                        fullDescription: '',
                        thumbnailUrl: '/images/proj_hanzla_dev.jpg',
                        gallery: [],
                        technologies: ['Python', 'TypeScript'],
                        category: 'Python & AI',
                        githubUrl: '',
                        liveDemoUrl: '',
                        demoUrl: '',
                        documentationUrl: '',
                        externalResources: [],
                        openSourceCredit: '',
                        completedFeatures: [],
                        plannedFeatures: [],
                        completionDate: '2026-01',
                        status: 'Active',
                        isFeatured: false,
                        isPublished: true,
                        displayOrder: (data.projects || []).length + 1
                      }
                    });
                  }}
                  className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-2 cursor-pointer self-start"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Project</span>
                </button>
              </div>

              {/* Projects Table */}
              <div className="rounded-2xl bg-[#090d19] border border-white/10 overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0c1222] border-b border-white/10 text-slate-400 uppercase text-[10px]">
                    <tr>
                      <th className="p-4">Thumbnail</th>
                      <th className="p-4">Project Title</th>
                      <th className="p-4">Category</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Featured</th>
                      <th className="p-4">Published</th>
                      <th className="p-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {(data.projects || []).map((proj) => (
                      <tr key={proj.id} className="hover:bg-white/[0.02]">
                        <td className="p-4 w-20">
                          <div className="w-16 h-10 rounded-lg overflow-hidden bg-slate-950 border border-white/10">
                            <img src={proj.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="font-bold text-white text-sm">{proj.title}</div>
                          <div className="text-[10px] text-slate-500 truncate max-w-xs">{proj.slug}</div>
                        </td>
                        <td className="p-4 text-cyan-400">{proj.category}</td>
                        <td className="p-4">
                          <span className="px-2 py-0.5 rounded text-[10px] bg-slate-900 border border-slate-800 text-slate-300">
                            {proj.status}
                          </span>
                        </td>
                        <td className="p-4">
                          <input
                            type="checkbox"
                            checked={proj.isFeatured}
                            onChange={(e) => handleSaveItem('projects', { ...proj, isFeatured: e.target.checked }, false)}
                            className="cursor-pointer"
                          />
                        </td>
                        <td className="p-4">
                          <input
                            type="checkbox"
                            checked={proj.isPublished}
                            onChange={(e) => handleSaveItem('projects', { ...proj, isPublished: e.target.checked }, false)}
                            className="cursor-pointer"
                          />
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleDuplicateProject(proj.id)}
                              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white"
                              title="Duplicate Project"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setEditingItem({ module: 'projects', isNew: false, item: { ...proj } })}
                              className="p-1.5 rounded-lg bg-cyan-950/80 hover:bg-cyan-900 text-cyan-400"
                              title="Edit Project"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteItem('projects', proj.id, proj.title)}
                              className="p-1.5 rounded-lg bg-rose-950/80 hover:bg-rose-900 text-rose-400"
                              title="Delete Project"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 5: SKILLS CMS */}
          {/* ==================================================== */}
          {activeTab === 'skills' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">Skills & Tech Stack</h2>
                  <p className="text-slate-400 mt-1">
                    Manage technology skills, learning stage badges, icons, and categories.
                  </p>
                </div>

                <button
                  onClick={() => {
                    setEditingItem({
                      module: 'skills',
                      isNew: true,
                      item: {
                        name: '',
                        category: (data.skillCategories[0]?.name) || 'Programming & Scripting',
                        badge: 'Applied Learning',
                        iconName: 'Code',
                        description: '',
                        displayOrder: (data.skills || []).length + 1,
                        isVisible: true
                      }
                    });
                  }}
                  className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-2 cursor-pointer self-start"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Skill</span>
                </button>
              </div>

              {/* Skills Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(data.skills || []).map((skill) => (
                  <div
                    key={skill.id}
                    className="p-4 rounded-xl bg-[#090d19] border border-white/10 space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold text-white text-sm">{skill.name}</div>
                          <div className="text-[10px] text-cyan-400">{skill.category}</div>
                        </div>
                        <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-cyan-950/60 border border-cyan-800/40 text-cyan-300 whitespace-nowrap">
                          {skill.badge || 'Applied Learning'}
                        </span>
                      </div>
                      {skill.description && (
                        <p className="text-[11px] text-slate-400">{skill.description}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-white/5">
                      <span className="text-[10px] text-slate-500">Icon: {skill.iconName || 'Code'}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setEditingItem({ module: 'skills', isNew: false, item: { ...skill } })}
                          className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-cyan-400 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteItem('skills', skill.id, skill.name)}
                          className="p-1 rounded bg-slate-900 hover:bg-rose-900 text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 6: EXPERIENCE CMS */}
          {/* ==================================================== */}
          {activeTab === 'experience' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">Work Experience</h2>
                  <p className="text-slate-400 mt-1">Manage positions, companies, dates, and achievements.</p>
                </div>

                <button
                  onClick={() => {
                    setEditingItem({
                      module: 'experience',
                      isNew: true,
                      item: {
                        company: '',
                        position: '',
                        employmentType: 'Full-time',
                        location: 'Remote',
                        locationType: 'Remote',
                        startDate: '2025-01',
                        endDate: '',
                        isCurrent: true,
                        description: '',
                        achievements: ['Delivered key production milestones with high availability.'],
                        technologies: ['TypeScript', 'Node.js'],
                        displayOrder: (data.experience || []).length + 1,
                        isPublished: true
                      }
                    });
                  }}
                  className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-2 cursor-pointer self-start"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Experience</span>
                </button>
              </div>

              <div className="space-y-4">
                {(data.experience || []).map((exp) => (
                  <div key={exp.id} className="p-5 rounded-2xl bg-[#090d19] border border-white/10 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="font-bold text-white text-base">{exp.position}</h3>
                        <div className="text-xs text-cyan-400 font-semibold">{exp.company} · {exp.employmentType}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {exp.startDate} – {exp.isCurrent ? 'Present' : exp.endDate} | {exp.location}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setEditingItem({ module: 'experience', isNew: false, item: { ...exp } })}
                          className="p-1.5 rounded-lg bg-cyan-950 text-cyan-400"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteItem('experience', exp.id, exp.position)}
                          className="p-1.5 rounded-lg bg-rose-950 text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">{exp.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 7: EDUCATION CMS */}
          {/* ==================================================== */}
          {activeTab === 'education' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">Education CMS</h2>
                  <p className="text-slate-400 mt-1">Manage authentic school education records and percentage academic performance.</p>
                </div>

                <button
                  onClick={() => {
                    setEditingItem({
                      module: 'education',
                      isNew: true,
                      item: {
                        institution: 'Punjab Board, Pakistan',
                        degree: 'Class 10 (Matriculation)',
                        subject: 'Science & Computer Studies',
                        startYear: '2025',
                        endYear: 'Present',
                        currentlyStudying: true,
                        marksCgpa: 'Class 9 Academic Performance: 96%',
                        description: '',
                        institutionLogo: '',
                        location: 'Punjab, Pakistan',
                        displayOrder: (data.education || []).length + 1,
                        isPublished: true
                      }
                    });
                  }}
                  className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-2 cursor-pointer self-start"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Education</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(data.education || []).map((edu) => (
                  <div key={edu.id} className="p-5 rounded-2xl bg-[#090d19] border border-white/10 space-y-3 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-bold text-white text-base">{edu.institution}</h3>
                          <div className="text-xs text-cyan-400">{edu.degree} — {edu.subject}</div>
                          <div className="text-[10px] text-slate-500">{edu.startYear} – {edu.currentlyStudying ? 'Present' : edu.endYear}</div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setEditingItem({ module: 'education', isNew: false, item: { ...edu } })}
                            className="p-1.5 rounded-lg bg-cyan-950 text-cyan-400 cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteItem('education', edu.id, edu.institution)}
                            className="p-1.5 rounded-lg bg-rose-950 text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {edu.marksCgpa && (
                        <div className="mt-2 text-[11px] font-bold text-emerald-400">Academic Result: {edu.marksCgpa}</div>
                      )}

                      <p className="text-xs text-slate-300 mt-2 leading-relaxed">{edu.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 8: CERTIFICATIONS CMS */}
          {/* ==================================================== */}
          {activeTab === 'certifications' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">Certifications CMS</h2>
                  <p className="text-slate-400 mt-1">Manage verified credentials and issuer accreditations.</p>
                </div>

                <button
                  onClick={() => {
                    setEditingItem({
                      module: 'certifications',
                      isNew: true,
                      item: {
                        title: '',
                        issuer: '',
                        issueDate: '2025-01',
                        expiryDate: '',
                        credentialId: '',
                        credentialUrl: '',
                        badgeUrl: '',
                        displayOrder: (data.certifications || []).length + 1,
                        isPublished: true
                      }
                    });
                  }}
                  className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-2 cursor-pointer self-start"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Certification</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(data.certifications || []).map((cert) => (
                  <div key={cert.id} className="p-4 rounded-xl bg-[#090d19] border border-white/10 space-y-2 flex flex-col justify-between">
                    <div>
                      <div className="font-bold text-white text-sm">{cert.title}</div>
                      <div className="text-xs text-cyan-400">{cert.issuer}</div>
                      <div className="text-[10px] text-slate-500 mt-1">Date: {cert.issueDate}</div>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-white/5">
                      <button
                        onClick={() => setEditingItem({ module: 'certifications', isNew: false, item: { ...cert } })}
                        className="p-1 rounded bg-slate-900 text-cyan-400"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteItem('certifications', cert.id, cert.title)}
                        className="p-1 rounded bg-slate-900 text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 9: ACHIEVEMENTS CMS */}
          {/* ==================================================== */}
          {activeTab === 'achievements' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">Achievements CMS</h2>
                  <p className="text-slate-400 mt-1">Manage competitions, hackathons, and awards.</p>
                </div>

                <button
                  onClick={() => {
                    setEditingItem({
                      module: 'achievements',
                      isNew: true,
                      item: {
                        title: '',
                        organization: '',
                        year: '2025',
                        description: '',
                        awardType: 'Award',
                        displayOrder: (data.achievements || []).length + 1,
                        isPublished: true
                      }
                    });
                  }}
                  className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-2 cursor-pointer self-start"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Achievement</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(data.achievements || []).map((ach) => (
                  <div key={ach.id} className="p-4 rounded-xl bg-[#090d19] border border-white/10 space-y-2 flex flex-col justify-between">
                    <div>
                      <div className="font-bold text-white text-sm">{ach.title}</div>
                      <div className="text-xs text-purple-400">{ach.organization} · {ach.year}</div>
                      <p className="text-[11px] text-slate-300 mt-1 line-clamp-3">{ach.description}</p>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-white/5">
                      <button
                        onClick={() => setEditingItem({ module: 'achievements', isNew: false, item: { ...ach } })}
                        className="p-1 rounded bg-slate-900 text-cyan-400"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteItem('achievements', ach.id, ach.title)}
                        className="p-1 rounded bg-slate-900 text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 10: SERVICES CMS */}
          {/* ==================================================== */}
          {activeTab === 'services' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">Services & Offerings</h2>
                  <p className="text-slate-400 mt-1">Manage consulting, fullstack development, and AI engineering services.</p>
                </div>

                <button
                  onClick={() => {
                    setEditingItem({
                      module: 'services',
                      isNew: true,
                      item: {
                        title: '',
                        slug: `service-${Date.now()}`,
                        tagline: '',
                        description: '',
                        features: ['Deliverable 1', 'Deliverable 2'],
                        iconName: 'Layout',
                        startingPrice: 'Custom Scope',
                        displayOrder: (data.services || []).length + 1,
                        isActive: true
                      }
                    });
                  }}
                  className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-2 cursor-pointer self-start"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Service</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(data.services || []).map((srv) => (
                  <div key={srv.id} className="p-5 rounded-2xl bg-[#090d19] border border-white/10 space-y-3 flex flex-col justify-between">
                    <div>
                      <h3 className="font-bold text-white text-base">{srv.title}</h3>
                      <div className="text-xs text-cyan-400 font-semibold">{srv.tagline}</div>
                      <p className="text-xs text-slate-300 mt-2 leading-relaxed">{srv.description}</p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-white/5">
                      <span className="text-[10px] text-slate-400">{srv.startingPrice}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setEditingItem({ module: 'services', isNew: false, item: { ...srv } })}
                          className="p-1 rounded bg-slate-900 text-cyan-400"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteItem('services', srv.id, srv.title)}
                          className="p-1 rounded bg-slate-900 text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 11: TESTIMONIALS CMS */}
          {/* ==================================================== */}
          {activeTab === 'testimonials' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">Testimonials CMS</h2>
                  <p className="text-slate-400 mt-1">Manage endorsements from clients and engineering leaders.</p>
                </div>

                <button
                  onClick={() => {
                    setEditingItem({
                      module: 'testimonials',
                      isNew: true,
                      item: {
                        name: '',
                        role: 'CTO',
                        company: '',
                        avatarUrl: '',
                        content: '',
                        rating: 5,
                        date: '2026-01',
                        isApproved: true,
                        displayOrder: (data.testimonials || []).length + 1
                      }
                    });
                  }}
                  className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-2 cursor-pointer self-start"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Testimonial</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(data.testimonials || []).map((t) => (
                  <div key={t.id} className="p-5 rounded-2xl bg-[#090d19] border border-white/10 space-y-3 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="font-bold text-white">{t.name}</div>
                        <span className="text-amber-400">★ {t.rating}</span>
                      </div>
                      <div className="text-xs text-cyan-400">{t.role} @ {t.company}</div>
                      <p className="text-xs text-slate-300 mt-2 italic">"{t.content}"</p>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-white/5">
                      <button
                        onClick={() => setEditingItem({ module: 'testimonials', isNew: false, item: { ...t } })}
                        className="p-1 rounded bg-slate-900 text-cyan-400"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteItem('testimonials', t.id, t.name)}
                        className="p-1 rounded bg-slate-900 text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 12: CONTACT MESSAGES INBOX */}
          {/* ==================================================== */}
          {activeTab === 'messages' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-white tracking-tight">Contact Messages Inbox</h2>
                <p className="text-slate-400 mt-1">
                  Submissions received through the public portfolio contact form.
                </p>
              </div>

              {(data.contactMessages || []).length === 0 ? (
                <div className="p-12 text-center text-slate-500 rounded-2xl bg-[#090d19] border border-white/10">
                  <MessageSquare className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                  <p>No messages received yet.</p>
                </div>
              ) : (
                <div className="rounded-2xl bg-[#090d19] border border-white/10 overflow-hidden divide-y divide-white/5">
                  {(data.contactMessages || []).map((msg) => (
                    <div
                      key={msg.id}
                      onClick={() => {
                        setSelectedMessage(msg);
                        if (msg.status === 'unread') {
                          api.updateMessageStatus(msg.id, 'read');
                          setData({
                            ...data,
                            contactMessages: data.contactMessages.map(m => m.id === msg.id ? { ...m, status: 'read' } : m)
                          });
                        }
                      }}
                      className={`p-4 sm:p-5 flex items-start justify-between gap-4 cursor-pointer hover:bg-white/[0.02] transition-colors ${
                        msg.status === 'unread' ? 'bg-cyan-950/20' : ''
                      }`}
                    >
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`w-2 h-2 rounded-full ${msg.status === 'unread' ? 'bg-cyan-400 animate-pulse' : 'bg-slate-700'}`} />
                          <span className="font-bold text-white text-sm">{msg.name}</span>
                          <span className="text-slate-500">·</span>
                          <span className="text-slate-400 text-[11px]">{msg.email}</span>
                        </div>
                        <div className="font-bold text-slate-200">{msg.subject}</div>
                        <p className="text-slate-400 line-clamp-1 text-xs">{msg.message}</p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-[10px] text-slate-500">
                          {new Date(msg.receivedAt).toLocaleDateString()}
                        </span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            api.deleteMessage(msg.id).then(() => {
                              setData({ ...data, contactMessages: data.contactMessages.filter(m => m.id !== msg.id) });
                            });
                          }}
                          className="p-1 rounded text-slate-500 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 13: MEDIA LIBRARY */}
          {/* ==================================================== */}
          {activeTab === 'media' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">Advanced Media Library</h2>
                  <p className="text-slate-400 mt-1">
                    Upload images from your laptop, import online URLs, and manage assets.
                  </p>
                </div>

                <button
                  onClick={() => {
                    setMediaPickerCallback(() => () => {});
                    setMediaPickerOpen(true);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-2 cursor-pointer self-start"
                >
                  <Upload className="w-4 h-4" />
                  <span>Upload / Import Image</span>
                </button>
              </div>

              {/* Media Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                {(data.media || []).map((m) => (
                  <div
                    key={m.id}
                    className="group relative aspect-square rounded-2xl bg-[#090d19] border border-white/10 overflow-hidden shadow-lg flex flex-col justify-between"
                  >
                    <img
                      src={m.url}
                      alt={m.originalName}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-3 flex flex-col justify-between">
                      <div className="flex justify-end">
                        <button
                          onClick={async () => {
                            if (confirm('Permanently delete this media asset?')) {
                              try {
                                await api.deleteMedia(m.id);
                                setData({ ...data, media: data.media.filter(item => item.id !== m.id) });
                                showNotification('Asset deleted successfully');
                              } catch (err: any) {
                                if (err.message && err.message.includes('currently in active use')) {
                                  if (confirm(`${err.message}\n\nForce delete this media item anyway?`)) {
                                    try {
                                      await api.deleteMedia(m.id, true);
                                      setData({ ...data, media: data.media.filter(item => item.id !== m.id) });
                                      showNotification('Asset force deleted');
                                    } catch (forceErr: any) {
                                      showError(forceErr.message || 'Failed to force delete media');
                                    }
                                  }
                                } else {
                                  showError(err.message || 'Failed to delete media');
                                }
                              }
                            }
                          }}
                          className="p-1 rounded bg-rose-950 text-rose-300 hover:bg-rose-800 cursor-pointer"
                          title="Delete Media Asset"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="space-y-1">
                        <div className="text-[10px] font-bold text-white truncate">{m.originalName || m.filename}</div>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(m.url);
                            showNotification('Copied asset URL to clipboard!');
                          }}
                          className="text-[9px] text-cyan-400 hover:underline flex items-center gap-1"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy URL</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 14: THEME & CUSTOMIZATION */}
          {/* ==================================================== */}
          {activeTab === 'customization' && (
            <div className="max-w-4xl space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-white tracking-tight">Theme & Website Customization</h2>
                <p className="text-slate-400 mt-1">
                  Change color accents, typography, site brand title, and custom CSS styles.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-[#090d19] border border-white/10 space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-slate-400">Site Brand Name</label>
                    <input
                      type="text"
                      value={data.settings.siteName}
                      onChange={(e) => setData({ ...data, settings: { ...data.settings, siteName: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Logo Text</label>
                    <input
                      type="text"
                      value={data.settings.logoText}
                      onChange={(e) => setData({ ...data, settings: { ...data.settings, logoText: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Primary Cyan Accent (Hex)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={data.settings.primaryAccent}
                        onChange={(e) => setData({ ...data, settings: { ...data.settings, primaryAccent: e.target.value } })}
                        className="w-10 h-10 rounded-lg cursor-pointer bg-transparent border border-white/10"
                      />
                      <input
                        type="text"
                        value={data.settings.primaryAccent}
                        onChange={(e) => setData({ ...data, settings: { ...data.settings, primaryAccent: e.target.value } })}
                        className="flex-1 px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Secondary Purple Accent (Hex)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={data.settings.secondaryAccent}
                        onChange={(e) => setData({ ...data, settings: { ...data.settings, secondaryAccent: e.target.value } })}
                        className="w-10 h-10 rounded-lg cursor-pointer bg-transparent border border-white/10"
                      />
                      <input
                        type="text"
                        value={data.settings.secondaryAccent}
                        onChange={(e) => setData({ ...data, settings: { ...data.settings, secondaryAccent: e.target.value } })}
                        className="flex-1 px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400">Copyright Text</label>
                  <input
                    type="text"
                    value={data.settings.copyrightText}
                    onChange={(e) => setData({ ...data, settings: { ...data.settings, copyrightText: e.target.value } })}
                    className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-slate-400">Custom CSS Overrides</label>
                  <textarea
                    rows={4}
                    value={data.settings.customCss || ''}
                    onChange={(e) => setData({ ...data, settings: { ...data.settings, customCss: e.target.value } })}
                    placeholder="/* Custom CSS variables or rules */"
                    className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-cyan-300 font-mono text-[11px] resize-y"
                  />
                </div>

                <div className="pt-4 flex justify-end">
                  <button
                    onClick={() => saveSettings(data.settings)}
                    className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-2 cursor-pointer shadow-lg shadow-cyan-500/20"
                  >
                    <Save className="w-4 h-4" />
                    <span>Apply Customization</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 15: SECTION BUILDER */}
          {/* ==================================================== */}
          {activeTab === 'sections' && (
            <div className="max-w-4xl space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-white tracking-tight">Section Builder & Ordering</h2>
                <p className="text-slate-400 mt-1">
                  Toggle visibility and reorder website sections vertically on the homepage.
                </p>
              </div>

              <div className="space-y-3">
                {(data.sections || []).map((sec, idx) => (
                  <div
                    key={sec.id}
                    className="p-4 rounded-xl bg-[#090d19] border border-white/10 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex flex-col gap-1">
                        <button
                          disabled={idx === 0}
                          onClick={() => moveSection(idx, 'up')}
                          className="p-1 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-30"
                        >
                          <ChevronUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          disabled={idx === data.sections.length - 1}
                          onClick={() => moveSection(idx, 'down')}
                          className="p-1 rounded bg-slate-900 hover:bg-slate-800 disabled:opacity-30"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div>
                        <div className="font-bold text-white text-sm flex items-center gap-2">
                          <span>{sec.name}</span>
                          <span className="text-[10px] text-slate-500">[{sec.key}]</span>
                        </div>
                        <div className="text-xs text-slate-400">{sec.title}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-2 cursor-pointer text-xs">
                        <input
                          type="checkbox"
                          checked={sec.isEnabled}
                          onChange={() => toggleSection(sec.id)}
                          className="cursor-pointer"
                        />
                        <span className={sec.isEnabled ? 'text-emerald-400' : 'text-slate-500'}>
                          {sec.isEnabled ? 'Visible' : 'Hidden'}
                        </span>
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 16: BACKUP & RESTORE */}
          {/* ==================================================== */}
          {activeTab === 'backup' && (
            <div className="max-w-6xl space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">Enterprise Backup & Disaster Recovery</h2>
                  <p className="text-slate-400 mt-1">
                    Create sanitized DB snapshots, Media ZIPs, or Complete Project ZIPs with SHA-256 verification and automatic pre-restore protection.
                  </p>
                </div>
                <button
                  onClick={loadBackups}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-1.5 cursor-pointer self-start"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Refresh History</span>
                </button>
              </div>

              {/* Primary Snapshot & Archive Actions */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="p-5 rounded-2xl bg-[#090d19] border border-cyan-500/20 space-y-3 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-cyan-400 font-bold text-sm">
                      <HardDrive className="w-5 h-5" />
                      <span>Manual DB Backup (JSON)</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Saves a verified, credential-free JSON database snapshot to <code className="text-cyan-300">data/backups/</code> with SHA-256 checksum.
                    </p>
                  </div>
                  <button
                    disabled={backupBusy !== null}
                    onClick={() => handleCreateBackup('manual-db')}
                    className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {backupBusy === 'manual-db' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>Create DB Snapshot</span>
                  </button>
                </div>

                <div className="p-5 rounded-2xl bg-[#090d19] border border-purple-500/20 space-y-3 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-purple-400 font-bold text-sm">
                      <FileArchive className="w-5 h-5" />
                      <span>Media Assets Archive (ZIP)</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Compresses all uploaded assets (<code className="text-purple-300">public/uploads</code>), local images, and <code className="text-purple-300">media-manifest.json</code>.
                    </p>
                  </div>
                  <button
                    disabled={backupBusy !== null}
                    onClick={() => handleCreateBackup('media-zip')}
                    className="w-full py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {backupBusy === 'media-zip' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileArchive className="w-4 h-4" />}
                    <span>Create Media ZIP</span>
                  </button>
                </div>

                <div className="p-5 rounded-2xl bg-[#090d19] border border-emerald-500/20 space-y-3 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                      <FolderArchive className="w-5 h-5" />
                      <span>Complete Project Archive (ZIP)</span>
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Full portable codebase + sanitized DB + media (excludes <code className="text-emerald-300">node_modules</code>, <code className="text-emerald-300">dist</code>, and <code className="text-emerald-300">.env</code>).
                    </p>
                  </div>
                  <button
                    disabled={backupBusy !== null}
                    onClick={() => handleCreateBackup('full-zip')}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {backupBusy === 'full-zip' ? <Loader2 className="w-4 h-4 animate-spin" /> : <FolderArchive className="w-4 h-4" />}
                    <span>Create Complete ZIP</span>
                  </button>
                </div>
              </div>

              {/* Instant Export, Upload Restore, Reset & Auto-Backup Schedule */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-6 p-5 rounded-2xl bg-[#090d19] border border-white/10 space-y-4">
                  <h3 className="font-bold text-white text-sm flex items-center gap-2">
                    <Clock className="w-4 h-4 text-cyan-400" />
                    <span>Auto-Backup Schedule & Retention Policy</span>
                  </h3>
                  <form onSubmit={handleSaveBackupConfig} className="space-y-4">
                    <label className="flex items-center gap-2.5 cursor-pointer text-xs text-slate-200">
                      <input
                        type="checkbox"
                        checked={backupConfig.autoBackupEnabled}
                        onChange={(e) => setBackupConfig({ ...backupConfig, autoBackupEnabled: e.target.checked })}
                        className="cursor-pointer"
                      />
                      <span>Enable automatic background database backups</span>
                    </label>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-slate-400 text-[11px]">Interval (Hours, 1–168)</label>
                        <input
                          type="number"
                          min={1}
                          max={168}
                          value={backupConfig.intervalHours}
                          onChange={(e) => setBackupConfig({ ...backupConfig, intervalHours: parseInt(e.target.value, 10) || 24 })}
                          className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-slate-400 text-[11px]">Retention Limit (2–50)</label>
                        <input
                          type="number"
                          min={2}
                          max={50}
                          value={backupConfig.retentionCount}
                          onChange={(e) => setBackupConfig({ ...backupConfig, retentionCount: parseInt(e.target.value, 10) || 15 })}
                          className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[10px] text-slate-500">
                        Last Auto-Backup: {backupConfig.lastAutoBackupAt ? new Date(backupConfig.lastAutoBackupAt).toLocaleString() : 'Pending first interval'}
                      </span>
                      <button
                        type="submit"
                        disabled={backupBusy === 'config'}
                        className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-50"
                      >
                        Save Policy
                      </button>
                    </div>
                  </form>
                </div>

                <div className="lg:col-span-6 p-5 rounded-2xl bg-[#090d19] border border-white/10 space-y-4 flex flex-col justify-between">
                  <div className="space-y-2">
                    <h3 className="font-bold text-white text-sm">Instant Tools & Recovery</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Download an immediate sanitized JSON snapshot, restore from an uploaded file, or reset to defaults. Restores & resets automatically save a safety backup first and keep your admin login intact.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button
                      disabled={backupBusy !== null}
                      onClick={handleDownloadBackup}
                      className="py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export JSON</span>
                    </button>

                    <label className="py-2.5 px-3 rounded-xl bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/40 text-purple-300 font-bold flex items-center justify-center gap-1.5 cursor-pointer text-center">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Restore JSON</span>
                      <input
                        type="file"
                        accept=".json"
                        onChange={handleRestoreBackup}
                        className="hidden"
                      />
                    </label>

                    <button
                      onClick={handleResetDemo}
                      className="py-2.5 px-3 rounded-xl bg-rose-950/60 hover:bg-rose-900/60 border border-rose-800 text-rose-300 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Reset Data</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Backup History & Integrity Table */}
              <div className="rounded-2xl bg-[#090d19] border border-white/10 overflow-hidden">
                <div className="px-5 py-4 bg-[#0c1222] border-b border-white/10 flex items-center justify-between">
                  <div className="font-bold text-white text-sm flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>Stored Backups & Integrity Ledger ({backups.length})</span>
                  </div>
                  <span className="text-[10px] text-slate-400">Credentials & tokens automatically stripped</span>
                </div>

                {backups.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 text-xs">
                    No backup snapshots created yet. Click <strong>Create DB Snapshot</strong> or <strong>Create Complete ZIP</strong> above.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#070b14] border-b border-white/10 text-slate-400 uppercase text-[10px]">
                        <tr>
                          <th className="p-3.5">Filename / Notes</th>
                          <th className="p-3.5">Type</th>
                          <th className="p-3.5">Size</th>
                          <th className="p-3.5">SHA-256</th>
                          <th className="p-3.5">Created</th>
                          <th className="p-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5">
                        {backups.map((b) => (
                          <tr key={b.id} className="hover:bg-white/[0.02]">
                            <td className="p-3.5">
                              <div className="font-bold text-white flex items-center gap-2">
                                <span>{b.filename}</span>
                                {b.verified && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800/50 text-[9px] flex items-center gap-1">
                                    <CheckCircle2 className="w-2.5 h-2.5" />
                                    Verified
                                  </span>
                                )}
                              </div>
                              {b.notes && <div className="text-[10px] text-slate-500 mt-0.5">{b.notes}</div>}
                            </td>
                            <td className="p-3.5">
                              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300 text-[10px]">
                                {b.type}
                              </span>
                            </td>
                            <td className="p-3.5 text-slate-300 whitespace-nowrap">
                              {b.sizeBytes > 1024 * 1024
                                ? `${(b.sizeBytes / (1024 * 1024)).toFixed(2)} MB`
                                : `${Math.max(1, Math.round(b.sizeBytes / 1024))} KB`}
                            </td>
                            <td className="p-3.5 font-mono text-[10px] text-slate-400" title={b.sha256}>
                              {b.sha256.slice(0, 12)}…
                            </td>
                            <td className="p-3.5 text-[10px] text-slate-400 whitespace-nowrap">
                              {new Date(b.createdAt).toLocaleString()}
                            </td>
                            <td className="p-3.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => handleVerifyBackup(b.id)}
                                  disabled={backupBusy !== null}
                                  className="px-2 py-1 rounded bg-emerald-950/70 hover:bg-emerald-900 text-emerald-300 border border-emerald-800/50 text-[10px] cursor-pointer"
                                  title="Verify SHA-256 & File Integrity"
                                >
                                  Verify
                                </button>
                                <button
                                  onClick={() => handleDownloadBackupFile(b.id, b.filename)}
                                  disabled={backupBusy !== null}
                                  className="p-1.5 rounded bg-slate-900 hover:bg-slate-800 text-cyan-400 cursor-pointer"
                                  title="Download Archive"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                </button>
                                {b.filename.endsWith('.json') && (
                                  <button
                                    onClick={() => handleRestoreFromHistory(b.id)}
                                    disabled={backupBusy !== null}
                                    className="px-2 py-1 rounded bg-purple-950/70 hover:bg-purple-900 text-purple-300 border border-purple-800/50 text-[10px] cursor-pointer"
                                    title="Restore Database Snapshot"
                                  >
                                    Restore
                                  </button>
                                )}
                                <button
                                  onClick={() => handleDeleteBackup(b.id)}
                                  disabled={backupBusy !== null}
                                  className="p-1.5 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-400 cursor-pointer"
                                  title="Delete Backup"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 17: ADMIN SECURITY */}
          {/* ==================================================== */}
          {activeTab === 'security' && (
            <div className="max-w-3xl space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-white tracking-tight">Admin Security & Credentials</h2>
                <p className="text-slate-400 mt-1">
                  Update administrator username, notification email, and password. All identity changes require current password verification.
                </p>
              </div>

              {securityMessage && (
                <div
                  className={`p-4 rounded-xl text-xs flex items-start gap-2 ${
                    securityMessage.type === 'success'
                      ? 'bg-emerald-950 border border-emerald-800 text-emerald-300'
                      : 'bg-rose-950 border border-rose-800 text-rose-300'
                  }`}
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{securityMessage.text}</span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Update Username & Email */}
                <form onSubmit={handleUpdateAccount} className="p-6 rounded-2xl bg-[#090d19] border border-white/10 space-y-4">
                  <h3 className="font-bold text-white text-sm flex items-center gap-2">
                    <User className="w-4 h-4 text-cyan-400" />
                    <span>Change Admin Username & Email</span>
                  </h3>

                  <div className="space-y-1">
                    <label className="text-slate-400">Admin Username (3–30 chars)</label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={30}
                      value={accountForm.username}
                      onChange={(e) => setAccountForm({ ...accountForm, username: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Admin Email</label>
                    <input
                      type="email"
                      required
                      value={accountForm.email}
                      onChange={(e) => setAccountForm({ ...accountForm, email: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Current Password (Required) *</label>
                    <input
                      type="password"
                      required
                      value={accountForm.currentPassword}
                      onChange={(e) => setAccountForm({ ...accountForm, currentPassword: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-cyan-500/30 text-cyan-300 font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Save Account Identity</span>
                  </button>
                </form>

                {/* Change Password */}
                <form onSubmit={handleChangePassword} className="p-6 rounded-2xl bg-[#090d19] border border-white/10 space-y-4">
                  <h3 className="font-bold text-white text-sm flex items-center gap-2">
                    <Key className="w-4 h-4 text-cyan-400" />
                    <span>Change Admin Password</span>
                  </h3>

                  <div className="space-y-1">
                    <label className="text-slate-400">Current Password *</label>
                    <input
                      type="password"
                      required
                      value={passwordForm.currentPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">New Password (min 6 characters) *</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={passwordForm.newPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Confirm New Password *</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Key className="w-4 h-4" />
                    <span>Update Password</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* ==================================================== */}
          {/* TAB 18: ACTIVITY LOGS */}
          {/* ==================================================== */}
          {activeTab === 'logs' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-white tracking-tight">Audit Trail & Activity Logs</h2>
                <p className="text-slate-400 mt-1">
                  Complete historical log of system actions, edits, and security events.
                </p>
              </div>

              <div className="rounded-2xl bg-[#090d19] border border-white/10 overflow-hidden divide-y divide-white/5">
                {(data.activityLogs || []).map((log) => (
                  <div key={log.id} className="p-4 flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-white font-bold flex items-center gap-2">
                        <span className="text-cyan-400">{log.action}</span>
                        <span className="text-slate-500 text-[10px]">[{log.category}]</span>
                      </div>
                      <div className="text-slate-400 text-xs">{log.details}</div>
                      <div className="text-[10px] text-slate-500">Initiator: {log.username}</div>
                    </div>
                    <span className="text-[10px] text-slate-500 shrink-0 font-mono">
                      {new Date(log.timestamp).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ==================================================== */}
      {/* GENERIC ITEM EDIT MODAL (Projects, Skills, etc.) */}
      {/* ==================================================== */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in font-mono text-xs">
          <div className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#090d19] border border-cyan-500/30 p-6 sm:p-8 space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-base font-bold text-white uppercase tracking-wider">
                {editingItem.isNew ? 'Create New' : 'Edit'} {editingItem.module}
              </h3>
              <button
                onClick={() => setEditingItem(null)}
                className="p-1.5 rounded-lg bg-slate-900 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Form Fields Based on Module */}
            <div className="space-y-4">
              {/* PROJECTS FORM */}
              {editingItem.module === 'projects' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-slate-400">Project Title *</label>
                      <input
                        type="text"
                        required
                        value={editingItem.item.title}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, title: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-400">Slug *</label>
                      <input
                        type="text"
                        required
                        value={editingItem.item.slug}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, slug: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Thumbnail Image URL *</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={editingItem.item.thumbnailUrl}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, thumbnailUrl: e.target.value } })}
                        className="flex-1 px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                      <button
                        type="button"
                        onClick={() => pickMedia((url) => setEditingItem({ ...editingItem, item: { ...editingItem.item, thumbnailUrl: url } }), 'projects')}
                        className="px-3 py-2 rounded-xl bg-cyan-950 text-cyan-300 border border-cyan-800 cursor-pointer"
                      >
                        Pick / Upload
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingItem({ ...editingItem, item: { ...editingItem.item, thumbnailUrl: '/images/proj_hanzla_dev.jpg' } })}
                        className="px-3 py-2 rounded-xl bg-slate-900 text-slate-300 border border-slate-700 cursor-pointer"
                      >
                        Reset
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Short Summary Description *</label>
                    <textarea
                      rows={2}
                      required
                      value={editingItem.item.shortDescription}
                      onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, shortDescription: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Full Project Overview *</label>
                    <textarea
                      rows={4}
                      required
                      value={editingItem.item.fullDescription}
                      onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, fullDescription: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-1">
                      <label className="text-slate-400">Category</label>
                      <input
                        type="text"
                        value={editingItem.item.category}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, category: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-400">Project Status</label>
                      <select
                        value={editingItem.item.status || 'Active'}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, status: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      >
                        <option value="Active">Active</option>
                        <option value="Completed">Completed</option>
                        <option value="In Development">In Development</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Beta">Beta</option>
                        <option value="Concept">Concept</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-400">Display Order</label>
                      <input
                        type="number"
                        value={editingItem.item.displayOrder ?? 1}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, displayOrder: parseInt(e.target.value, 10) || 1 } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Technologies (Comma separated)</label>
                    <input
                      type="text"
                      value={Array.isArray(editingItem.item.technologies) ? editingItem.item.technologies.join(', ') : ''}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          item: {
                            ...editingItem.item,
                            technologies: e.target.value.split(',').map((t: string) => t.trim()).filter(Boolean),
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  {/* External Links */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/10">
                    <div className="space-y-1">
                      <label className="text-slate-400">Live Website URL (https://...)</label>
                      <input
                        type="url"
                        placeholder="https://hanzlaproject9th.netlify.app"
                        value={editingItem.item.liveDemoUrl || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, liveDemoUrl: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-400">Interactive Demo / Video URL</label>
                      <input
                        type="url"
                        value={editingItem.item.demoUrl || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, demoUrl: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-400">GitHub Repository URL</label>
                      <input
                        type="url"
                        value={editingItem.item.githubUrl || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, githubUrl: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-400">Documentation / Architecture Notes URL</label>
                      <input
                        type="url"
                        value={editingItem.item.documentationUrl || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, documentationUrl: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                  </div>

                  {/* Open-Source Credit & Features */}
                  <div className="space-y-1">
                    <label className="text-slate-400">Open-Source Attribution / Inspiration Credit (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. Built upon open-source assistant architecture, customized by Hanzla"
                      value={editingItem.item.openSourceCredit || ''}
                      onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, openSourceCredit: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-slate-400">Completed Features (One per line)</label>
                      <textarea
                        rows={3}
                        value={Array.isArray(editingItem.item.completedFeatures) ? editingItem.item.completedFeatures.join('\n') : ''}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            item: {
                              ...editingItem.item,
                              completedFeatures: e.target.value.split('\n').map((l: string) => l.trim()).filter(Boolean),
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-400">Planned Features (One per line)</label>
                      <textarea
                        rows={3}
                        value={Array.isArray(editingItem.item.plannedFeatures) ? editingItem.item.plannedFeatures.join('\n') : ''}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            item: {
                              ...editingItem.item,
                              plannedFeatures: e.target.value.split('\n').map((l: string) => l.trim()).filter(Boolean),
                            },
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">External Resources (Format: Label | https://url — one per line)</label>
                    <textarea
                      rows={2}
                      placeholder="Netlify Showcase | https://hanzlaproject9th.netlify.app"
                      value={
                        Array.isArray(editingItem.item.externalResources)
                          ? editingItem.item.externalResources.map((r: any) => `${r.label} | ${r.url}`).join('\n')
                          : ''
                      }
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          item: {
                            ...editingItem.item,
                            externalResources: e.target.value
                              .split('\n')
                              .map((line: string) => {
                                const [label, url] = line.split('|').map((s) => s.trim());
                                return label && url ? { label, url } : null;
                              })
                              .filter(Boolean),
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="flex flex-wrap gap-6 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                      <input
                        type="checkbox"
                        checked={Boolean(editingItem.item.isPublished)}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, isPublished: e.target.checked } })}
                      />
                      <span>Published (Visible on Public Portfolio)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                      <input
                        type="checkbox"
                        checked={Boolean(editingItem.item.isFeatured)}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, isFeatured: e.target.checked } })}
                      />
                      <span>Featured Highlight</span>
                    </label>
                  </div>
                </>
              )}

              {/* SKILLS FORM */}
              {editingItem.module === 'skills' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-slate-400">Skill Name *</label>
                      <input
                        type="text"
                        required
                        value={editingItem.item.name}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, name: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-400">Category *</label>
                      <input
                        type="text"
                        required
                        value={editingItem.item.category}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, category: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-slate-400">Stage / Badge Label</label>
                      <input
                        type="text"
                        placeholder="e.g. Core Focus, Applied Learning, Active Study"
                        value={editingItem.item.badge || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, badge: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-400">Icon Name</label>
                      <select
                        value={editingItem.item.iconName || 'Code'}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, iconName: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      >
                        <option value="Code">Code</option>
                        <option value="Terminal">Terminal</option>
                        <option value="Bot">Bot</option>
                        <option value="Cpu">Cpu</option>
                        <option value="Server">Server</option>
                        <option value="Layers">Layers</option>
                        <option value="Palette">Palette</option>
                        <option value="Workflow">Workflow</option>
                        <option value="Database">Database</option>
                        <option value="Zap">Zap</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Description</label>
                    <textarea
                      rows={2}
                      value={editingItem.item.description || ''}
                      onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, description: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>
                </>
              )}

              {/* EXPERIENCE FORM */}
              {editingItem.module === 'experience' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-slate-400">Company / Initiative *</label>
                      <input
                        type="text"
                        required
                        value={editingItem.item.company}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, company: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-400">Position / Role Title *</label>
                      <input
                        type="text"
                        required
                        value={editingItem.item.position}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, position: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-slate-400">Start Date (e.g. 2024-01) *</label>
                      <input
                        type="text"
                        required
                        value={editingItem.item.startDate}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, startDate: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-400">End Date (blank if current)</label>
                      <input
                        type="text"
                        value={editingItem.item.endDate || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, endDate: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Narrative Description</label>
                    <textarea
                      rows={3}
                      value={editingItem.item.description || ''}
                      onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, description: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>
                </>
              )}

              {/* EDUCATION FORM */}
              {editingItem.module === 'education' && (
                <>
                  <div className="space-y-1">
                    <label className="text-slate-400">Board / Institution *</label>
                    <input
                      type="text"
                      required
                      value={editingItem.item.institution}
                      onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, institution: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-slate-400">Class / Program</label>
                      <input
                        type="text"
                        value={editingItem.item.degree}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, degree: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-400">Subject / Focus</label>
                      <input
                        type="text"
                        value={editingItem.item.subject}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, subject: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-slate-400">Academic Performance (Percentage Only)</label>
                      <input
                        type="text"
                        placeholder="e.g. Class 9 Academic Performance: 96%"
                        value={editingItem.item.marksCgpa || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, marksCgpa: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-400">Location</label>
                      <input
                        type="text"
                        value={editingItem.item.location || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, location: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-slate-400">Start Year</label>
                      <input
                        type="text"
                        value={editingItem.item.startYear || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, startYear: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-slate-400">End Year</label>
                      <input
                        type="text"
                        value={editingItem.item.endYear || ''}
                        onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, endYear: e.target.value } })}
                        className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                      />
                    </div>
                  </div>

                  <label className="flex items-center gap-2 cursor-pointer text-slate-200">
                    <input
                      type="checkbox"
                      checked={Boolean(editingItem.item.currentlyStudying)}
                      onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, currentlyStudying: e.target.checked } })}
                    />
                    <span>Currently Studying</span>
                  </label>

                  <div className="space-y-1">
                    <label className="text-slate-400">Description</label>
                    <textarea
                      rows={3}
                      value={editingItem.item.description || ''}
                      onChange={(e) => setEditingItem({ ...editingItem, item: { ...editingItem.item, description: e.target.value } })}
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>
                </>
              )}

              {/* Fallback general form for certs/achievements/services/testimonials */}
              {!['projects', 'skills', 'experience', 'education'].includes(editingItem.module) && (
                <>
                  <div className="space-y-1">
                    <label className="text-slate-400">Title / Name *</label>
                    <input
                      type="text"
                      required
                      value={editingItem.item.title || editingItem.item.name || ''}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          item: {
                            ...editingItem.item,
                            title: e.target.value,
                            name: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-slate-400">Description / Content</label>
                    <textarea
                      rows={3}
                      value={editingItem.item.description || editingItem.item.content || ''}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          item: {
                            ...editingItem.item,
                            description: e.target.value,
                            content: e.target.value,
                          },
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-[#030712] border border-white/10 text-white"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="pt-4 border-t border-white/10 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="px-4 py-2 rounded-xl text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => handleSaveItem(editingItem.module, editingItem.item, editingItem.isNew)}
                className="px-6 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold"
              >
                Save {editingItem.module}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MESSAGE VIEW MODAL */}
      {/* ==================================================== */}
      {selectedMessage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in font-mono text-xs">
          <div className="relative w-full max-w-xl rounded-2xl bg-[#090d19] border border-cyan-500/30 p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between pb-3 border-b border-white/10">
              <div>
                <div className="text-base font-bold text-white">{selectedMessage.subject}</div>
                <div className="text-xs text-cyan-400 mt-0.5">
                  From: {selectedMessage.name} ({selectedMessage.email})
                </div>
              </div>
              <button
                onClick={() => setSelectedMessage(null)}
                className="p-1.5 rounded-lg bg-slate-900 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 rounded-xl bg-[#030712] border border-white/5 text-slate-200 text-xs leading-relaxed whitespace-pre-line">
              {selectedMessage.message}
            </div>

            <div className="pt-2 flex items-center justify-between">
              <span className="text-[10px] text-slate-500">
                Received: {new Date(selectedMessage.receivedAt).toLocaleString()}
              </span>
              <a
                href={`mailto:${selectedMessage.email}?subject=Re: ${encodeURIComponent(selectedMessage.subject)}`}
                className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-1.5"
              >
                <Mail className="w-4 h-4" />
                <span>Reply Via Email</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Media Picker Modal */}
      <MediaPickerModal
        isOpen={mediaPickerOpen}
        onClose={() => setMediaPickerOpen(false)}
        onSelectImage={(url) => {
          mediaPickerCallback?.(url);
          setMediaPickerOpen(false);
        }}
        mediaList={data.media || []}
        onRefreshMedia={loadAdminData}
        categoryHint={mediaPickerCategory}
      />
    </div>
  );
};
