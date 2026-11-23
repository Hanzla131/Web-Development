import React from 'react';
import { Star, Quote } from 'lucide-react';
import { Testimonial } from '../types/portfolio';

interface TestimonialsSectionProps {
  testimonials: Testimonial[];
}

export const TestimonialsSection: React.FC<TestimonialsSectionProps> = ({ testimonials }) => {
  if (!testimonials || testimonials.length === 0) {
    return null;
  }

  return (
    <section id="testimonials" className="py-24 relative border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mb-16">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-widest mb-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            09 // PEER & CLIENT ENDORSEMENTS
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            What Leaders Say About Engineering With Me
          </h2>
          <p className="font-sans text-slate-400 mt-2 text-base max-w-2xl leading-relaxed">
            Unfiltered feedback from CTOs, Founders, and Engineering VPs who have worked alongside me.
          </p>
        </div>

        {/* Testimonials Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {testimonials.map((t) => (
            <div
              key={t.id}
              className="p-8 rounded-2xl bg-[#090d19]/90 border border-white/10 hover:border-cyan-500/40 transition-all duration-300 space-y-6 shadow-xl flex flex-col justify-between relative group"
            >
              <div className="space-y-4">
                {/* Stars and Quote mark */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-amber-400">
                    {[...Array(t.rating || 5)].map((_, i) => (
                      <Star key={i} className="w-4 h-4 fill-amber-400" />
                    ))}
                  </div>
                  <Quote className="w-6 h-6 text-slate-700 group-hover:text-cyan-500/40 transition-colors" />
                </div>

                <p className="font-sans text-slate-300 text-sm leading-relaxed italic">
                  "{t.content}"
                </p>
              </div>

              {/* Author Info */}
              <div className="flex items-center gap-3 pt-4 border-t border-white/5">
                <div className="w-11 h-11 rounded-full bg-slate-800 overflow-hidden border border-white/10 shrink-0">
                  <img
                    src={
                      t.avatarUrl ||
                      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80'
                    }
                    alt={t.name}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80';
                    }}
                  />
                </div>
                <div>
                  <h4 className="font-display font-bold text-white text-sm">{t.name}</h4>
                  <p className="font-sans text-xs text-slate-400">
                    {t.role} <span className="text-cyan-400">@ {t.company}</span>
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
