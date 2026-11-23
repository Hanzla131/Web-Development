import React from 'react';
import { Briefcase, Calendar, MapPin, CheckCircle2 } from 'lucide-react';
import { Experience } from '../types/portfolio';

interface ExperienceSectionProps {
  experience: Experience[];
}

export const ExperienceSection: React.FC<ExperienceSectionProps> = ({ experience }) => {
  return (
    <section id="experience" className="py-24 relative border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mb-16">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-widest mb-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            04 // CAREER TRAJECTORY
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Work Experience & Architectural Leadership
          </h2>
          <p className="font-sans text-slate-400 mt-2 text-base max-w-2xl leading-relaxed">
            A demonstrated track record of scaling distributed workloads, building high-performing teams, and driving technical excellence.
          </p>
        </div>

        {/* Timeline Layout */}
        <div className="relative border-l border-cyan-500/30 ml-4 sm:ml-8 space-y-12">
          {experience.map((item, index) => (
            <div key={item.id} className="relative pl-6 sm:pl-10 group">
              {/* Timeline Node */}
              <div className="absolute -left-[9px] top-1.5 w-4 h-4 rounded-full bg-[#030712] border-2 border-cyan-400 shadow-md shadow-cyan-500/50 group-hover:scale-125 transition-transform" />

              <div className="p-6 sm:p-8 rounded-2xl bg-[#090d19]/90 border border-white/10 hover:border-cyan-500/40 transition-all duration-300 space-y-4 shadow-xl">
                {/* Header row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xl font-bold text-white group-hover:text-cyan-300 transition-colors">
                      {item.position}
                    </h3>
                    <div className="text-sm font-sans font-semibold text-cyan-400 flex items-center gap-2 mt-0.5">
                      <span>{item.company}</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-400 text-xs font-normal">{item.employmentType}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
                    <div className="flex items-center gap-1 bg-slate-900 px-2.5 py-1 rounded-md border border-slate-800">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      <span>{item.startDate} – {item.isCurrent ? 'Present' : item.endDate}</span>
                    </div>
                    {item.location && (
                      <div className="flex items-center gap-1 bg-slate-900 px-2.5 py-1 rounded-md border border-slate-800">
                        <MapPin className="w-3.5 h-3.5 text-slate-500" />
                        <span>{item.location} ({item.locationType})</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Narrative description */}
                <p className="font-sans text-sm text-slate-300 leading-relaxed">
                  {item.description}
                </p>

                {/* Key Achievements Bullet Points */}
                {item.achievements && item.achievements.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider">
                      Key Engineering Outcomes:
                    </div>
                    <ul className="space-y-1.5">
                      {item.achievements.map((ach, i) => (
                        <li key={i} className="flex items-start gap-2 text-xs font-sans text-slate-300 leading-relaxed">
                          <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                          <span>{ach}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Tech Tags */}
                {item.technologies && item.technologies.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/5">
                    {item.technologies.map((tech, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded text-[10px] font-mono bg-slate-900 text-slate-300 border border-slate-800"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
