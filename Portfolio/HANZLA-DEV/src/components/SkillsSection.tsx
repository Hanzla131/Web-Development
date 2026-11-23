import React, { useState } from 'react';
import { 
  Code, Atom, Palette, Server, Terminal, Cpu, Layers, Cloud, 
  Workflow, Bot, Database, Zap, Sparkles, Shield, Compass, Binary
} from 'lucide-react';
import { Skill, SkillCategory } from '../types/portfolio';

interface SkillsSectionProps {
  skills: Skill[];
  categories: SkillCategory[];
}

export const SkillsSection: React.FC<SkillsSectionProps> = ({ skills, categories }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Helper icon mapper
  const getIcon = (iconName?: string) => {
    switch (iconName?.toLowerCase()) {
      case 'atom': return <Atom className="w-5 h-5 text-cyan-400" />;
      case 'palette': return <Palette className="w-5 h-5 text-purple-400" />;
      case 'server': return <Server className="w-5 h-5 text-emerald-400" />;
      case 'terminal': return <Terminal className="w-5 h-5 text-amber-400" />;
      case 'cpu': return <Cpu className="w-5 h-5 text-teal-400" />;
      case 'layers': return <Layers className="w-5 h-5 text-blue-400" />;
      case 'cloud': return <Cloud className="w-5 h-5 text-sky-400" />;
      case 'workflow': return <Workflow className="w-5 h-5 text-rose-400" />;
      case 'bot': return <Bot className="w-5 h-5 text-fuchsia-400" />;
      case 'database':
      case 'databasezap': return <Database className="w-5 h-5 text-cyan-300" />;
      case 'zap': return <Zap className="w-5 h-5 text-amber-300" />;
      default: return <Code className="w-5 h-5 text-cyan-400" />;
    }
  };

  const filteredSkills = selectedCategory === 'All'
    ? skills
    : skills.filter(s => s.category === selectedCategory);

  const categoryNames = ['All', ...new Set(skills.map(s => s.category))];

  return (
    <section id="skills" className="py-24 relative border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-widest mb-2">
              <span className="w-2 h-2 rounded-full bg-cyan-400" />
              04 // PRACTICAL SKILLS
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Technical Skills & Practical Experience
            </h2>
          </div>
          <p className="text-slate-400 text-sm max-w-md mt-3 md:mt-0 font-sans leading-relaxed">
            Technologies learned and applied through practical coursework, real projects, and hands-on coding.
          </p>
        </div>

        {/* Interactive Segmented Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-4 mb-8 no-scrollbar">
          {categoryNames.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-sans font-medium transition-all whitespace-nowrap cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-950/50 font-bold'
                  : 'bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-white/5 hover:border-white/10'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Skills Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSkills.map((skill) => (
            <div
              key={skill.id}
              className="p-5 rounded-xl bg-[#090d19]/80 border border-white/5 hover:border-cyan-500/40 transition-all duration-300 group hover:shadow-xl hover:shadow-cyan-950/30 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-slate-900 border border-white/10 flex items-center justify-center group-hover:scale-105 transition-transform">
                      {skill.logoUrl ? (
                        <img src={skill.logoUrl} alt={skill.name} className="w-5 h-5 object-contain" />
                      ) : (
                        getIcon(skill.iconName)
                      )}
                    </div>
                    <div>
                      <h3 className="font-display font-bold text-white text-base group-hover:text-cyan-300 transition-colors">
                        {skill.name}
                      </h3>
                      <span className="text-[11px] font-sans text-slate-500">{skill.category}</span>
                    </div>
                  </div>

                  <span className="font-mono text-[10px] text-cyan-300 bg-cyan-950/60 px-2 py-0.5 rounded border border-cyan-800/40 whitespace-nowrap">
                    {skill.badge || 'Hands-On Learning'}
                  </span>
                </div>

                {skill.description && (
                  <p className="font-sans text-xs text-slate-400 leading-relaxed">
                    {skill.description}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
