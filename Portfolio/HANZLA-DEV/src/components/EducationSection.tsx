import React from 'react';
import { GraduationCap, Calendar, MapPin, Award } from 'lucide-react';
import { Education } from '../types/portfolio';

interface EducationSectionProps {
  education: Education[];
}

export const EducationSection: React.FC<EducationSectionProps> = ({ education }) => {
  return (
    <section id="education" className="py-24 relative border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mb-16">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-widest mb-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            03 // ACADEMIC FOUNDATIONS
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Education & Academic Foundations
          </h2>
          <p className="font-sans text-slate-400 mt-2 text-base max-w-2xl leading-relaxed">
            Authentic secondary education under the Punjab Board, Pakistan, with strong performance in mathematics, science, and computer studies.
          </p>
        </div>

        {/* Education Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {education.map((edu) => (
            <div
              key={edu.id}
              className="p-6 sm:p-8 rounded-2xl bg-[#090d19]/90 border border-white/10 hover:border-cyan-500/40 transition-all duration-300 space-y-5 shadow-xl flex flex-col justify-between"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
                      {edu.institutionLogo ? (
                        <img
                          src={edu.institutionLogo}
                          alt={edu.institution}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=200&q=80';
                          }}
                        />
                      ) : (
                        <GraduationCap className="w-6 h-6 text-cyan-400" />
                      )}
                    </div>
                    <div>
                      <h3 className="font-display text-lg font-bold text-white">{edu.institution}</h3>
                      <div className="text-xs font-mono text-cyan-400 font-semibold">{edu.degree}</div>
                      <div className="text-xs font-sans text-slate-400">{edu.subject}</div>
                    </div>
                  </div>

                  <span className="text-[11px] font-mono px-2.5 py-1 rounded-md bg-slate-900 text-slate-300 border border-slate-800 shrink-0">
                    {edu.startYear} – {edu.currentlyStudying ? 'Present' : edu.endYear}
                  </span>
                </div>

                {edu.marksCgpa && (
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-950/60 border border-emerald-800/40 text-xs font-mono text-emerald-300">
                    <Award className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{edu.marksCgpa}</span>
                  </div>
                )}

                <p className="font-sans text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {edu.description}
                </p>
              </div>

              {edu.location && (
                <div className="pt-3 border-t border-white/5 flex items-center gap-1.5 text-xs text-slate-500 font-mono">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{edu.location}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
