import React from 'react';
import { User, MapPin, Mail, Award, CheckCircle2, Github, Linkedin, Twitter, Globe, ArrowUpRight } from 'lucide-react';
import { Profile } from '../types/portfolio';

interface AboutSectionProps {
  profile: Profile;
}

export const AboutSection: React.FC<AboutSectionProps> = ({ profile }) => {
  return (
    <section id="about" className="py-24 relative border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mb-16">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-widest mb-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            01 // PROFILE & ASPIRATION
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Learning by Building. Aiming for the Skies.
          </h2>
          <p className="font-sans text-slate-400 mt-2 text-base max-w-2xl leading-relaxed">
            {profile.shortBio ||
              'Student and aspiring engineer from Pakistan with a passion for programming, artificial intelligence, and aerospace engineering.'}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Avatar and Visual Card */}
          <div className="lg:col-span-5 relative group">
            <div className="relative rounded-2xl overflow-hidden border border-white/10 bg-[#090d19] p-3 shadow-2xl">
              <div className="relative aspect-square rounded-xl overflow-hidden">
                <img
                  src={
                    profile.avatarUrl ||
                    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80'
                  }
                  alt={profile.fullName}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80';
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#030712] via-transparent to-transparent opacity-80" />

                {/* Badge Overlay */}
                <div className="absolute bottom-4 left-4 right-4 p-4 rounded-xl bg-[#090d19]/90 backdrop-blur-md border border-white/10">
                  <div className="font-display text-white font-bold text-lg">{profile.fullName}</div>
                  <div className="text-xs font-mono text-cyan-400">{profile.professionalTitle}</div>
                  <div className="flex items-center gap-1.5 text-xs font-sans text-slate-400 mt-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-500" />
                    <span>{profile.location}</span>
                  </div>
                </div>
              </div>

              {/* Social Links Bar */}
              <div className="mt-4 pt-3 border-t border-white/5 flex items-center justify-around text-slate-400">
                {profile.socials.github && (
                  <a
                    href={profile.socials.github}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 hover:text-cyan-400 transition-colors"
                    title="GitHub Profile"
                  >
                    <Github className="w-4 h-4" />
                  </a>
                )}
                {profile.socials.linkedin && (
                  <a
                    href={profile.socials.linkedin}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 hover:text-cyan-400 transition-colors"
                    title="LinkedIn Profile"
                  >
                    <Linkedin className="w-4 h-4" />
                  </a>
                )}
                {profile.socials.twitter && (
                  <a
                    href={profile.socials.twitter}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 hover:text-cyan-400 transition-colors"
                    title="Twitter / X"
                  >
                    <Twitter className="w-4 h-4" />
                  </a>
                )}
                {profile.socials.website && (
                  <a
                    href={profile.socials.website}
                    target="_blank"
                    rel="noreferrer"
                    className="p-2 hover:text-cyan-400 transition-colors"
                    title="Website"
                  >
                    <Globe className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Full Narrative & Pillars */}
          <div className="lg:col-span-7 space-y-6">
            <div className="p-6 sm:p-8 rounded-2xl bg-[#0a0f1d]/80 border border-white/10 space-y-4">
              <h3 className="font-display text-xl font-bold text-white flex items-center gap-2">
                <span>The Journey & Direction</span>
              </h3>
              <p className="font-sans text-slate-300 leading-relaxed text-sm sm:text-base whitespace-pre-line">
                {profile.fullBio ||
                  "I'm Hanzla, a student and aspiring engineer from Pakistan with a passion for programming, artificial intelligence, and engineering innovation.\n\nI enjoy learning through practical projects and exploring technologies that solve real-world problems.\n\nMy current journey focuses on Python development, web technologies, and AI automation, while my long-term ambition is to pursue Aerospace Engineering."}
              </p>
            </div>

            {/* Core Pillars */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-xl bg-[#090d19]/80 border border-white/5 hover:border-cyan-500/30 transition-all">
                <div className="w-8 h-8 rounded-lg bg-cyan-950/80 border border-cyan-800/60 flex items-center justify-center text-cyan-400 mb-3">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <h4 className="font-display font-bold text-white text-sm mb-1">Practical Project-Based Learning</h4>
                <p className="font-sans text-xs text-slate-400 leading-relaxed">
                  Deepening understanding of computer science by coding functional Python tools, web interfaces, and automation scripts.
                </p>
              </div>

              <div className="p-5 rounded-xl bg-[#090d19]/80 border border-white/5 hover:border-purple-500/30 transition-all">
                <div className="w-8 h-8 rounded-lg bg-purple-950/80 border border-purple-800/60 flex items-center justify-center text-purple-400 mb-3">
                  <Award className="w-4 h-4" />
                </div>
                <h4 className="font-display font-bold text-white text-sm mb-1">Aerospace Engineering Ambition</h4>
                <p className="font-sans text-xs text-slate-400 leading-relaxed">
                  Fascinated by aerodynamics, flight systems, and engineering physics — aiming for future academic specialization.
                </p>
              </div>
            </div>

            {/* Quick Contact Line */}
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-slate-800 flex items-center justify-center text-cyan-400">
                  <Mail className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[10px] uppercase font-mono text-slate-500">Direct Inquiries</div>
                  <div className="text-xs font-mono text-slate-200">{profile.email}</div>
                </div>
              </div>

              <a
                href="#contact"
                className="px-4 py-2 rounded-lg text-xs font-sans font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition-colors flex items-center gap-1.5"
              >
                <span>Initiate Contact</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
