import React, { useState, useEffect } from 'react';
import { ArrowRight, Terminal, Copy, Check, Sparkles, Cpu, Activity, ShieldCheck, Database, Layers } from 'lucide-react';
import { WebsiteSettings, Profile } from '../types/portfolio';

interface HeroSectionProps {
  settings: WebsiteSettings;
  profile: Profile;
}

export const HeroSection: React.FC<HeroSectionProps> = ({ settings, profile }) => {
  const words = settings.heroAnimatedWords && settings.heroAnimatedWords.length > 0
    ? settings.heroAnimatedWords
    : ['Distributed Systems', 'Generative AI Pipelines', 'High-Throughput Backends', 'Pixel-Perfect Interfaces', 'Cloud Infrastructure'];

  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [activeTab, setActiveTab] = useState<'sys' | 'arch' | 'bio'>('sys');

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentWordIndex((prev) => (prev + 1) % words.length);
    }, 2800);
    return () => clearInterval(interval);
  }, [words.length]);

  const copyCommand = () => {
    navigator.clipboard.writeText('npx hanzla.dev');
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 2000);
  };

  return (
    <section id="hero" className="relative min-h-[92vh] pt-32 pb-20 flex flex-col justify-center overflow-hidden">
      {/* Ambient glowing radial orbs */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[500px] bg-cyan-600/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute top-1/3 right-10 w-[500px] h-[400px] bg-purple-600/10 rounded-full blur-[130px] pointer-events-none" />
      <div className="absolute inset-0 cyber-grid opacity-30 pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 w-full">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Left Column: Headlines & Call to Actions */}
          <div className="lg:col-span-7 space-y-6 text-left">
            {/* Availability & Kicker */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900/90 border border-cyan-500/30 text-xs font-mono text-cyan-300 shadow-lg shadow-cyan-950/40">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                <span className="font-semibold">{profile.professionalTitle || 'Student | Python Developer | Aspiring Engineer'}</span>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900/90 border border-white/10 text-xs font-mono text-slate-300">
                <span>📍 Pakistan</span>
              </div>
            </div>

            {/* Main Headline with Animated Rotating Specialty */}
            <div className="space-y-3">
              <h1 className="font-display text-4xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight text-white leading-[1.08]">
                {settings.heroHeadline || 'Engineering Ideas.'}
                <br />
                <span className="bg-gradient-to-r from-cyan-400 via-teal-300 to-purple-400 bg-clip-text text-transparent">
                  Building the Future.
                </span>
              </h1>
              <div className="h-10 sm:h-12 flex items-center text-lg sm:text-2xl text-slate-300 font-medium">
                <span className="text-cyan-400 mr-2.5 font-bold font-mono">{'>'}</span>
                <span className="font-sans text-slate-400">Focus:</span>
                <span className="ml-2 font-display text-cyan-300 font-bold tracking-tight transition-all duration-500 underline decoration-purple-500/60 decoration-2 underline-offset-4">
                  {words[currentWordIndex]}
                </span>
                <span className="animate-pulse ml-1 text-cyan-400 font-mono">_</span>
              </div>
            </div>

            {/* Subheadline description */}
            <p className="font-sans text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed font-normal">
              {settings.heroSubheadline ||
                "I'm Hanzla, a student and aspiring engineer from Pakistan with a passion for programming, artificial intelligence, and aerospace engineering."}
            </p>

            {/* CTAs and CLI Quick Copy */}
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <a
                href={settings.primaryCtaLink || '#projects'}
                className="px-6 py-3.5 rounded-xl font-sans text-sm font-semibold tracking-normal bg-gradient-to-r from-cyan-500 to-teal-400 hover:from-cyan-400 hover:to-teal-300 text-slate-950 shadow-xl shadow-cyan-500/25 hover:shadow-cyan-400/40 transition-all transform hover:-translate-y-0.5 flex items-center gap-2 cursor-pointer"
              >
                <span>{settings.primaryCtaText || 'Explore Projects'}</span>
                <ArrowRight className="w-4 h-4" />
              </a>

              <a
                href={settings.secondaryCtaLink || '#contact'}
                className="px-6 py-3.5 rounded-xl font-sans text-sm font-semibold tracking-normal bg-slate-900/90 hover:bg-slate-800 text-slate-200 hover:text-white border border-slate-700/80 hover:border-slate-500 shadow-md transition-all flex items-center gap-2 cursor-pointer"
              >
                <span>{settings.secondaryCtaText || 'Contact Me'}</span>
              </a>

              {/* Quick CLI command */}
              <button
                onClick={copyCommand}
                className="group flex items-center gap-2 px-3.5 py-3 rounded-xl bg-[#070b14] border border-cyan-500/20 hover:border-cyan-400/50 text-xs font-mono text-slate-300 hover:text-cyan-300 transition-all shadow-inner cursor-pointer"
                title="Copy developer command"
              >
                <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                <span className="text-slate-400 group-hover:text-slate-200">npx hanzla.dev</span>
                {copiedCmd ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400" />
                )}
              </button>
            </div>

            {/* Tech Stack Pills in Hero */}
            <div className="pt-4 flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
              <span className="text-slate-500">Key Interests:</span>
              {(profile.skillsSummary || ['Python', 'AI Automation', 'Web Development', 'Aerospace Engineering']).map(
                (tag, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-1 rounded-md bg-slate-900/70 border border-slate-800 text-slate-300 text-[11px]"
                  >
                    {tag}
                  </span>
                )
              )}
            </div>
          </div>

          {/* Right Column: Interactive Developer Terminal & Telemetry Card */}
          <div className="lg:col-span-5">
            <div className="relative rounded-2xl bg-[#090d19]/90 border border-white/10 shadow-2xl shadow-cyan-950/40 overflow-hidden backdrop-blur-xl">
              {/* Terminal Title Bar */}
              <div className="px-4 py-3 bg-[#0c1222] border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-rose-500/80" />
                  <div className="w-3 h-3 rounded-full bg-amber-500/80" />
                  <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
                  <span className="ml-2 font-mono text-xs text-slate-400 flex items-center gap-1.5">
                    <Terminal className="w-3 h-3 text-cyan-400" />
                    hanzla@dev:~/profile
                  </span>
                </div>

                {/* Sub tabs */}
                <div className="flex items-center gap-1 bg-slate-900/80 p-0.5 rounded-lg border border-slate-800 text-[10px] font-mono">
                  <button
                    onClick={() => setActiveTab('sys')}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      activeTab === 'sys' ? 'bg-cyan-950 text-cyan-300 font-bold border border-cyan-800/60' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    STATUS
                  </button>
                  <button
                    onClick={() => setActiveTab('arch')}
                    className={`px-2 py-0.5 rounded cursor-pointer ${
                      activeTab === 'arch' ? 'bg-cyan-950 text-cyan-300 font-bold border border-cyan-800/60' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    STACK
                  </button>
                </div>
              </div>

              {/* Terminal Content Body */}
              <div className="p-5 font-mono text-xs space-y-4">
                {activeTab === 'sys' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                      <span className="text-slate-400 flex items-center gap-1.5">
                        <Activity className="w-3.5 h-3.5 text-cyan-400" />
                        Developer State
                      </span>
                      <span className="text-emerald-400 font-semibold flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                        ACTIVE LEARNER & BUILDER
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-[11px]">
                      <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80">
                        <div className="text-slate-500">ACADEMICS</div>
                        <div className="text-sm font-bold text-cyan-300">Class 10</div>
                        <div className="text-[9px] text-emerald-400 mt-0.5">Punjab Board (96% in Class 9)</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80">
                        <div className="text-slate-500">AMBITION</div>
                        <div className="text-sm font-bold text-purple-300">Aerospace Eng.</div>
                        <div className="text-[9px] text-slate-400 mt-0.5">Aircraft & Flight Technology</div>
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1 text-[11px] text-slate-300">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Developer:</span>
                        <span className="text-slate-200 font-semibold">{profile.fullName}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Location:</span>
                        <span className="text-slate-200">{profile.location}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Core Language:</span>
                        <span className="text-cyan-400">Python 3 (Automation & AI)</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Web Foundation:</span>
                        <span className="text-emerald-400">HTML5 · CSS3 · JavaScript · Flask</span>
                      </div>
                    </div>

                    {/* Console Output Line */}
                    <div className="mt-3 p-2.5 rounded-lg bg-black/60 border border-cyan-500/20 text-cyan-400/90 text-[11px] space-y-1">
                      <p className="text-slate-500">// Personal Motto</p>
                      <p className="text-emerald-300">$ python hanzla.py --ambition=aerospace</p>
                      <p className="text-slate-400">{"[✓]"} "Engineering Ideas. Building the Future."</p>
                    </div>
                  </div>
                )}

                {activeTab === 'arch' && (
                  <div className="space-y-3">
                    <p className="text-slate-400 text-[11px]">
                      // Technologies explored and applied in real projects:
                    </p>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 p-2 rounded bg-slate-950/50 border border-slate-800">
                        <Cpu className="w-4 h-4 text-cyan-400" />
                        <div>
                          <div className="text-slate-200 font-bold">Python Programming</div>
                          <div className="text-[10px] text-slate-400">Python 3, Requests, NewsAPI, Desktop Automation</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 p-2 rounded bg-slate-950/50 border border-slate-800">
                        <Layers className="w-4 h-4 text-purple-400" />
                        <div>
                          <div className="text-slate-200 font-bold">Web Frontend</div>
                          <div className="text-[10px] text-slate-400">HTML5, CSS3, JavaScript, Tailwind CSS</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 p-2 rounded bg-slate-950/50 border border-slate-800">
                        <Database className="w-4 h-4 text-teal-400" />
                        <div>
                          <div className="text-slate-200 font-bold">Backend & Databases</div>
                          <div className="text-[10px] text-slate-400">Flask, SQLite, Git & GitHub</div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Authentic Highlight Bar */}
        <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-4 p-6 rounded-2xl bg-[#090d19]/80 border border-white/5 backdrop-blur-md">
          <div className="text-center md:text-left border-r border-white/5 last:border-r-0 pr-4">
            <div className="text-2xl sm:text-3xl font-extrabold font-display text-white tracking-tight flex items-center justify-center md:justify-start gap-1">
              <span>Class 10</span>
            </div>
            <div className="text-[11px] uppercase font-mono tracking-wider text-slate-400 mt-1">
              Current Education (Punjab Board)
            </div>
          </div>

          <div className="text-center md:text-left border-r border-white/5 last:border-r-0 pr-4">
            <div className="text-2xl sm:text-3xl font-extrabold font-display text-cyan-300 tracking-tight flex items-center justify-center md:justify-start gap-1">
              <span>96%</span>
            </div>
            <div className="text-[11px] uppercase font-mono tracking-wider text-slate-400 mt-1">
              Class 9 Academic Performance
            </div>
          </div>

          <div className="text-center md:text-left border-r border-white/5 last:border-r-0 pr-4">
            <div className="text-2xl sm:text-3xl font-extrabold font-display text-purple-300 tracking-tight flex items-center justify-center md:justify-start gap-1">
              <span>5</span>
            </div>
            <div className="text-[11px] uppercase font-mono tracking-wider text-slate-400 mt-1">
              Selected Showcase Projects
            </div>
          </div>

          <div className="text-center md:text-left">
            <div className="text-2xl sm:text-3xl font-extrabold font-display text-teal-300 tracking-tight flex items-center justify-center md:justify-start gap-1">
              <span>Aerospace</span>
            </div>
            <div className="text-[11px] uppercase font-mono tracking-wider text-slate-400 mt-1">
              Long-Term Engineering Ambition
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
