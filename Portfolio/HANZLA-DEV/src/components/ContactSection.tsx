import React, { useState } from 'react';
import { Mail, MapPin, Send, CheckCircle2, AlertCircle, Sparkles, MessageSquare, Clock } from 'lucide-react';
import { Profile } from '../types/portfolio';
import { api } from '../api';

interface ContactSectionProps {
  profile: Profile;
  defaultSubject?: string;
}

export const ContactSection: React.FC<ContactSectionProps> = ({ profile, defaultSubject = '' }) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: defaultSubject || '',
    message: '',
    honeypot: '', // anti-spam
  });

  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);

    try {
      const res = await api.submitContact(formData);
      setStatus({ type: 'success', message: res.message });
      setFormData({ name: '', email: '', subject: '', message: '', honeypot: '' });
    } catch (err: any) {
      setStatus({ type: 'error', message: err.message || 'Failed to deliver message. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <section id="contact" className="py-24 relative border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Column: Direct Info */}
          <div className="lg:col-span-5 space-y-8">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-widest mb-2">
                <span className="w-2 h-2 rounded-full bg-cyan-400" />
                10 // INITIATE TRANSMISSION
              </div>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
                Let’s Build Something Remarkable
              </h2>
              <p className="font-sans text-slate-400 mt-2 text-sm sm:text-base leading-relaxed">
                Whether you need a high-scale distributed system, an autonomous AI pipeline, or architectural consultation, I am ready to collaborate.
              </p>
            </div>

            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-[#090d19] border border-white/5 flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-cyan-950/80 border border-cyan-800/60 flex items-center justify-center text-cyan-400">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[10px] font-mono uppercase text-slate-500">Direct Email</div>
                  <a href={`mailto:${profile.email}`} className="text-sm font-mono text-white hover:text-cyan-400 transition-colors">
                    {profile.email}
                  </a>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#090d19] border border-white/5 flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-purple-950/80 border border-purple-800/60 flex items-center justify-center text-purple-400">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[10px] font-mono uppercase text-slate-500">Location & Timezone</div>
                  <div className="text-sm font-sans text-white">{profile.location} (Worldwide Remote)</div>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-[#090d19] border border-white/5 flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-emerald-950/80 border border-emerald-800/60 flex items-center justify-center text-emerald-400">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-[10px] font-mono uppercase text-slate-500">Current Status</div>
                  <div className="text-sm font-sans text-emerald-300 font-semibold flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>{profile.availability}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Working Contact Form */}
          <div className="lg:col-span-7">
            <div className="p-8 sm:p-10 rounded-2xl bg-[#090d19]/90 border border-white/10 shadow-2xl relative">
              <h3 className="font-display text-xl font-bold text-white mb-6 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-cyan-400" />
                <span>Send Direct Inquiry</span>
              </h3>

              {status && (
                <div
                  className={`mb-6 p-4 rounded-xl text-xs font-sans flex items-start gap-3 ${
                    status.type === 'success'
                      ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-800'
                      : 'bg-rose-950/80 text-rose-300 border border-rose-800'
                  }`}
                >
                  {status.type === 'success' ? (
                    <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
                  ) : (
                    <AlertCircle className="w-5 h-5 shrink-0 text-rose-400" />
                  )}
                  <span>{status.message}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4 font-sans text-xs sm:text-sm">
                {/* Anti-spam honeypot */}
                <input
                  type="text"
                  name="honeypot"
                  value={formData.honeypot}
                  onChange={(e) => setFormData({ ...formData, honeypot: e.target.value })}
                  className="hidden"
                  tabIndex={-1}
                  autoComplete="off"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-slate-400 font-semibold">Your Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Sarah Connor"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl bg-[#030712] border border-white/10 text-white placeholder-slate-600 focus:outline-none focus:border-cyan-400 transition-colors"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-slate-400 font-semibold">Email Address *</label>
                    <input
                      type="email"
                      required
                      placeholder="e.g. sarah@enterprise.io"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl bg-[#030712] border border-white/10 text-white placeholder-slate-600 focus:outline-none focus:border-cyan-400 transition-colors"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-slate-400 font-semibold">Project Scope or Subject</label>
                  <input
                    type="text"
                    placeholder="e.g. Distributed Cloud Architecture Consultation"
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-[#030712] border border-white/10 text-white placeholder-slate-600 focus:outline-none focus:border-cyan-400 transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-slate-400 font-semibold">Project Details & Objectives *</label>
                  <textarea
                    required
                    rows={5}
                    placeholder="Tell me about your tech requirements, target timeline, and challenges..."
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-[#030712] border border-white/10 text-white placeholder-slate-600 focus:outline-none focus:border-cyan-400 transition-colors resize-y"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 rounded-xl font-sans text-xs sm:text-sm uppercase tracking-wider font-semibold bg-gradient-to-r from-cyan-500 to-teal-400 hover:from-cyan-400 hover:to-teal-300 text-slate-950 shadow-xl shadow-cyan-500/25 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {loading ? (
                    <span>Transmitting Payload...</span>
                  ) : (
                    <>
                      <span>Transmit Message</span>
                      <Send className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
