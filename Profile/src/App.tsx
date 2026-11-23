import React, { useState, useEffect } from 'react';
import { api, getStoredToken } from './api';
import { PublicPortfolio } from './pages/PublicPortfolio';
import { AdminDashboard } from './pages/AdminDashboard';
import { PortfolioData } from './types/portfolio';
import { Loader2, Terminal, Shield } from 'lucide-react';

export default function App() {
  const [data, setData] = useState<Omit<PortfolioData, 'admin' | 'contactMessages' | 'media' | 'activityLogs'> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'public' | 'admin'>('public');
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);

  useEffect(() => {
    // Support both the clean /admin URL and the older #admin URL.
    const syncRoute = () => {
      const isAdminRoute = window.location.pathname.replace(/\/$/, '') === '/admin'
        || window.location.hash === '#admin';
      setViewMode(isAdminRoute ? 'admin' : 'public');
    };

    syncRoute();
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await api.getPublicPortfolio();
      setData(res);
      setError(null);
    } catch (err: any) {
      console.error('Failed to load portfolio:', err);
      setError(err.message || 'Unable to connect to portfolio server');
    } finally {
      setLoading(false);
    }
  };

  const checkAdminStatus = async () => {
    try {
      const token = getStoredToken();
      if (!token) {
        setIsAdminLoggedIn(false);
        return;
      }
      const res = await api.checkAuth();
      setIsAdminLoggedIn(res.authenticated);
    } catch {
      setIsAdminLoggedIn(false);
    }
  };

  useEffect(() => {
    loadData();
    checkAdminStatus();
  }, []);

  const handleOpenAdmin = () => {
    if (window.location.pathname !== '/admin') {
      window.history.pushState({}, '', '/admin');
    }
    if (window.location.hash) window.history.replaceState({}, '', '/admin');
    setViewMode('admin');
  };

  const handleCloseAdmin = () => {
    window.history.pushState({}, '', '/');
    setViewMode('public');
    checkAdminStatus();
    loadData();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#030712] flex items-center justify-center p-4 font-mono text-xs text-cyan-400">
        <div className="text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-slate-900 border border-cyan-500/30 flex items-center justify-center mx-auto shadow-lg shadow-cyan-500/20">
            <Terminal className="w-6 h-6 text-cyan-400 animate-pulse" />
          </div>
          <div className="space-y-1">
            <p className="font-display font-bold text-white text-sm">HANZLA.DEV</p>
            <p className="font-sans text-slate-400">Initializing High-Throughput Portfolio Matrix...</p>
          </div>
          <Loader2 className="w-5 h-5 mx-auto animate-spin text-cyan-400" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#030712] flex items-center justify-center p-4 font-mono text-xs text-slate-300">
        <div className="max-w-md p-8 rounded-2xl bg-[#090d19] border border-rose-900/50 text-center space-y-4 shadow-2xl">
          <Shield className="w-10 h-10 mx-auto text-rose-400" />
          <h2 className="font-display text-lg font-bold text-white">Connection Error</h2>
          <p className="font-sans text-rose-300 text-xs">{error || 'Could not load portfolio data.'}</p>
          <button
            onClick={loadData}
            className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-sans font-semibold transition-colors cursor-pointer"
          >
            Retry Connection
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <PublicPortfolio
        data={data}
        onOpenAdmin={handleOpenAdmin}
        isAdminLoggedIn={isAdminLoggedIn}
      />

      {viewMode === 'admin' && (
        <AdminDashboard
          onClose={handleCloseAdmin}
          onRefreshPublicData={loadData}
        />
      )}
    </>
  );
}
