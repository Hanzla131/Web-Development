import React from 'react';
import { Trophy, Award, BookOpen, ExternalLink, Milestone, Sparkles } from 'lucide-react';
import { Achievement } from '../types/portfolio';

interface AchievementsSectionProps {
  achievements: Achievement[];
}

export const AchievementsSection: React.FC<AchievementsSectionProps> = ({ achievements }) => {
  const getBadgeIcon = (type: string) => {
    switch (type.toLowerCase()) {
      case 'hackathon': return <Trophy className="w-5 h-5 text-amber-400" />;
      case 'publication': return <BookOpen className="w-5 h-5 text-cyan-400" />;
      case 'milestone': return <Milestone className="w-5 h-5 text-purple-400" />;
      default: return <Award className="w-5 h-5 text-emerald-400" />;
    }
  };

  return (
    <section id="achievements" className="py-24 relative border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mb-16">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-widest mb-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            07 // HONORS & RECOGNITION
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Key Achievements & Hackathon Victories
          </h2>
          <p className="font-sans text-slate-400 mt-2 text-base max-w-2xl leading-relaxed">
            Selected awards from international software hackathons, open-source communities, and scientific publications.
          </p>
        </div>

        {/* Achievements Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {achievements.map((item) => (
            <div
              key={item.id}
              className="p-6 rounded-2xl bg-[#090d19]/90 border border-white/10 hover:border-purple-500/40 transition-all duration-300 space-y-4 shadow-xl flex flex-col justify-between group"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-10 h-10 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center">
                    {getBadgeIcon(item.awardType)}
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-400 bg-slate-900 px-2.5 py-1 rounded-md border border-slate-800">
                    {item.year}
                  </span>
                </div>

                <h3 className="font-display font-bold text-white text-base group-hover:text-purple-300 transition-colors">
                  {item.title}
                </h3>

                <div className="text-xs font-mono text-cyan-400">{item.organization}</div>

                <p className="font-sans text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {item.description}
                </p>
              </div>

              {item.proofUrl && (
                <div className="pt-3 border-t border-white/5">
                  <a
                    href={item.proofUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-sans font-medium text-purple-400 hover:text-purple-300 transition-colors"
                  >
                    <span>Verification & Details</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
