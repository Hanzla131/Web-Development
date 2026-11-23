import React, { useState, useEffect } from 'react';
import { Terminal, Shield, Menu, X, ArrowUpRight, Sparkles, User, ExternalLink } from 'lucide-react';
import { WebsiteSettings, Profile, SectionConfig } from '../types/portfolio';

interface NavbarProps {
  settings: WebsiteSettings;
  profile: Profile;
  sections: SectionConfig[];
  onOpenAdmin: () => void;
  isAdminLoggedIn: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  settings,
  profile,
  sections,
  onOpenAdmin,
  isAdminLoggedIn,
}) => {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { label: 'About', href: '#about', key: 'about' },
    { label: 'Education', href: '#education', key: 'education' },
    { label: 'Skills', href: '#skills', key: 'skills' },
    { label: 'Projects', href: '#projects', key: 'projects' },
    { label: 'Achievements', href: '#achievements', key: 'achievements' },
    { label: 'Services', href: '#services', key: 'services' },
    { label: 'Experience', href: '#experience', key: 'experience' },
    { label: 'Testimonials', href: '#testimonials', key: 'testimonials' },
    { label: 'Contact', href: '#contact', key: 'contact' },
  ].filter(link => {
    const sec = sections.find(s => s.key === link.key);
    return !sec || sec.isEnabled;
  });

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-[#030712]/90 backdrop-blur-md border-b border-white/10 shadow-2xl shadow-cyan-950/20 py-3.5'
          : 'bg-transparent py-5'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4">
          {/* Brand Logo */}
          <a href="#" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-purple-600 p-[1px] shadow-lg shadow-cyan-500/20 transition-transform duration-300 group-hover:scale-105">
              <div className="w-full h-full bg-[#070b14] rounded-xl flex items-center justify-center">
                <Terminal className="w-5 h-5 text-cyan-400 transition-colors group-hover:text-purple-400" />
              </div>
            </div>
            <div className="flex flex-col">
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-white flex items-center gap-1 whitespace-nowrap">
                {settings.logoText || 'HANZLA'}
                <span className="text-cyan-400 font-extrabold">.DEV</span>
              </span>
              <span className="text-[10px] text-slate-400 font-mono tracking-widest uppercase whitespace-nowrap">
                Student · Python Dev
              </span>
            </div>
          </a>

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex flex-1 min-w-0 items-center justify-center gap-4 overflow-hidden">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-sm font-medium tracking-normal font-sans text-slate-300 hover:text-cyan-400 transition-colors relative py-1 whitespace-nowrap"
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Action CTAs */}
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            {/* Availability Status */}
            <div className="hidden 2xl:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900/80 border border-emerald-500/30 text-xs font-mono text-emerald-300 shadow-inner whitespace-nowrap">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <span>{profile.availability || 'Open to Learning & Collaborations'}</span>
            </div>

            {/* Admin CMS Portal Trigger */}
            <button
              onClick={onOpenAdmin}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-sans font-semibold transition-all whitespace-nowrap cursor-pointer ${
                isAdminLoggedIn
                  ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/25 border border-purple-400/30'
                  : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 hover:text-white border border-slate-700/60'
              }`}
              title="Open Admin CMS Dashboard"
            >
              <Shield className={`w-3.5 h-3.5 ${isAdminLoggedIn ? 'text-amber-300' : 'text-cyan-400'}`} />
              <span>{isAdminLoggedIn ? 'Admin Active' : 'CMS Portal'}</span>
            </button>

            {/* Resume CTA */}
            {profile.resumeUrl && profile.resumeUrl !== '#' ? (
              <a
                href={profile.resumeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-1.5 rounded-lg text-xs font-sans font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-md shadow-cyan-500/20 transition-all flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>CV</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            ) : null}
          </div>

          {/* Mobile Menu Button */}
          <div className="flex sm:hidden items-center gap-2">
            <button
              onClick={onOpenAdmin}
              className="p-2 rounded-lg bg-slate-900 text-cyan-400 border border-slate-700"
              title="Admin CMS"
            >
              <Shield className="w-4 h-4" />
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg bg-slate-900 text-slate-300 hover:text-white border border-slate-800"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#0a0f1d]/95 backdrop-blur-xl border-b border-white/10 px-6 py-6 mt-3 space-y-4 shadow-2xl">
          <div className="flex items-center justify-between pb-3 border-b border-white/10">
            <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{profile.availability}</span>
            </div>
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAdmin();
              }}
              className="text-xs font-mono text-cyan-400 flex items-center gap-1 bg-cyan-950/60 px-2.5 py-1 rounded border border-cyan-800"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>CMS Login</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="text-sm font-sans font-medium text-slate-300 hover:text-cyan-400 py-2 px-3 rounded-lg hover:bg-white/5 transition-colors"
              >
                {link.label}
              </a>
            ))}
          </div>

          <div className="pt-2">
            <a
              href="#contact"
              onClick={() => setMobileMenuOpen(false)}
              className="block w-full text-center py-2.5 rounded-lg text-sm font-sans font-bold bg-cyan-500 text-slate-950 hover:bg-cyan-400 transition-colors"
            >
              Initiate Contact
            </a>
          </div>
        </div>
      )}
    </header>
  );
};
