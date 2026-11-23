import React from 'react';
import { Layout, Sparkles, CloudLightning, ArrowUpRight, CheckCircle2, Workflow, Terminal, Server, Bot } from 'lucide-react';
import { Service } from '../types/portfolio';

interface ServicesSectionProps {
  services: Service[];
  onSelectService?: (serviceTitle: string) => void;
}

export const ServicesSection: React.FC<ServicesSectionProps> = ({ services, onSelectService }) => {
  const getIcon = (iconName: string) => {
    switch (iconName.toLowerCase()) {
      case 'sparkles': return <Sparkles className="w-6 h-6 text-purple-400" />;
      case 'cloudlightning': return <CloudLightning className="w-6 h-6 text-teal-400" />;
      case 'workflow': return <Workflow className="w-6 h-6 text-cyan-400" />;
      case 'terminal': return <Terminal className="w-6 h-6 text-emerald-400" />;
      case 'server': return <Server className="w-6 h-6 text-blue-400" />;
      case 'bot': return <Bot className="w-6 h-6 text-purple-400" />;
      default: return <Layout className="w-6 h-6 text-cyan-400" />;
    }
  };

  return (
    <section id="services" className="py-24 relative border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mb-16">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-widest mb-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            06 · PRACTICAL CAPABILITIES
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Capabilities & What I Can Build
          </h2>
          <p className="font-sans text-slate-400 mt-2 text-base max-w-2xl leading-relaxed">
            Practical Python scripting, clean frontend web development, lightweight Flask applications, and AI automation experiments.
          </p>
        </div>

        {/* Services Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {services.map((service) => (
            <div
              key={service.id}
              className="p-8 rounded-2xl bg-[#090d19]/90 border border-white/10 hover:border-cyan-500/40 transition-all duration-300 space-y-6 shadow-xl flex flex-col justify-between group"
            >
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center group-hover:scale-105 transition-transform">
                  {getIcon(service.iconName)}
                </div>

                <div>
                  <h3 className="font-display text-xl font-bold text-white group-hover:text-cyan-300 transition-colors">
                    {service.title}
                  </h3>
                  <p className="text-xs font-mono text-cyan-400 mt-1">{service.tagline}</p>
                </div>

                <p className="font-sans text-xs sm:text-sm text-slate-300 leading-relaxed">
                  {service.description}
                </p>

                {/* Features Checklist */}
                {service.features && service.features.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-white/5">
                    {service.features.map((feat, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-xs font-sans text-slate-300">
                        <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Action Button */}
              <div className="pt-4 border-t border-white/5 flex items-center justify-between">
                <span className="text-xs font-mono text-slate-400">{service.startingPrice || 'Custom Scope'}</span>
                <a
                  href="#contact"
                  onClick={() => onSelectService?.(service.title)}
                  className="px-4 py-2 rounded-xl text-xs font-sans font-semibold bg-slate-900 hover:bg-cyan-500 text-slate-200 hover:text-slate-950 border border-slate-800 hover:border-cyan-400 transition-all flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span>Discuss Idea</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
