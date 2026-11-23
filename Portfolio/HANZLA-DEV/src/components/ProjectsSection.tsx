import React, { useState } from 'react';
import { ExternalLink, Github, ArrowUpRight, Sparkles, Layers, X, ChevronRight, Activity, Calendar, Eye, CheckCircle2, Clock, BookOpen } from 'lucide-react';
import { Project } from '../types/portfolio';

interface ProjectsSectionProps {
  projects: Project[];
}

export const ProjectsSection: React.FC<ProjectsSectionProps> = ({ projects }) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeProjectModal, setActiveProjectModal] = useState<Project | null>(null);
  const [activeImageIndex, setActiveImageIndex] = useState<number>(0);

  const categories = ['All', ...new Set(projects.map(p => p.category))];

  const filteredProjects = selectedCategory === 'All'
    ? projects
    : projects.filter(p => p.category === selectedCategory);

  const openModal = (proj: Project) => {
    setActiveProjectModal(proj);
    setActiveImageIndex(0);
  };

  return (
    <section id="projects" className="py-24 relative border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-widest mb-2">
              <span className="w-2 h-2 rounded-full bg-cyan-400" />
              05 // FEATURED PROJECTS
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Projects & Implementations
            </h2>
          </div>
          <p className="text-slate-400 text-sm max-w-md mt-3 md:mt-0 font-sans leading-relaxed">
            Authentic software, web interfaces, and Python automations built from practical experience.
          </p>
        </div>

        {/* Categories Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-10 no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-sans transition-all whitespace-nowrap cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/40 shadow-lg shadow-cyan-950/50 font-semibold'
                  : 'bg-slate-900/80 text-slate-400 hover:text-slate-200 border border-white/5 hover:border-white/10 font-normal'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Projects Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {filteredProjects.map((project) => (
            <div
              key={project.id}
              className="rounded-2xl bg-[#090d19]/90 border border-white/10 overflow-hidden hover:border-cyan-500/40 transition-all duration-300 flex flex-col group shadow-xl hover:shadow-cyan-950/20"
            >
              {/* Thumbnail Container */}
              <div
                className="relative aspect-[16/9] w-full overflow-hidden cursor-pointer bg-slate-950"
                onClick={() => openModal(project)}
              >
                <img
                  src={project.thumbnailUrl}
                  alt={project.title}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src =
                      'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1000&q=80';
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090d19] via-[#090d19]/20 to-transparent" />

                {/* Status Indicator */}
                <div className="absolute top-4 left-4 flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider bg-black/70 backdrop-blur-md text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    {project.status}
                  </span>
                  {project.isFeatured && (
                    <span className="px-2.5 py-1 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider bg-purple-950/80 backdrop-blur-md text-purple-300 border border-purple-500/30">
                      Featured
                    </span>
                  )}
                </div>

                {/* Hover overlay hint */}
                <div className="absolute inset-0 bg-cyan-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-xs">
                  <div className="px-4 py-2 rounded-xl bg-slate-900/90 text-cyan-300 text-xs font-mono font-bold flex items-center gap-2 border border-cyan-500/40 shadow-2xl">
                    <Eye className="w-4 h-4" />
                    <span>Inspect Case Study</span>
                  </div>
                </div>
              </div>

              {/* Content Body */}
              <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-5">
                <div className="space-y-2.5">
                  <div className="text-[11px] font-mono text-cyan-400 uppercase tracking-widest">
                    {project.category}
                  </div>
                  <h3
                    onClick={() => openModal(project)}
                    className="text-xl font-bold text-white hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    {project.title}
                  </h3>
                  <p className="text-slate-400 text-xs sm:text-sm line-clamp-2 leading-relaxed">
                    {project.shortDescription}
                  </p>
                </div>

                {/* Architectural Metrics if available */}
                {project.metrics && project.metrics.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 py-3 px-3 rounded-xl bg-slate-950/70 border border-white/5">
                    {project.metrics.map((m, idx) => (
                      <div key={idx} className="text-center">
                        <div className="text-[9px] uppercase font-mono text-slate-500">{m.label}</div>
                        <div className="text-xs font-mono font-bold text-cyan-300">{m.value}</div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Tech Tags */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {project.technologies.slice(0, 5).map((tech, idx) => (
                    <span
                      key={idx}
                      className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-900 text-slate-300 border border-slate-800"
                    >
                      {tech}
                    </span>
                  ))}
                  {project.technologies.length > 5 && (
                    <span className="text-[10px] font-mono text-slate-500">
                      +{project.technologies.length - 5} more
                    </span>
                  )}
                </div>

                {/* Card Action Footer */}
                <div className="pt-4 border-t border-white/5 flex items-center justify-between">
                  <button
                    onClick={() => openModal(project)}
                    className="text-xs font-sans text-cyan-400 hover:text-cyan-300 font-semibold flex items-center gap-1 group/btn cursor-pointer"
                  >
                    <span>Inspect Details</span>
                    <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover/btn:translate-x-1" />
                  </button>

                  <div className="flex items-center gap-2">
                    {project.id === 'proj-hanzla-dev' && !project.liveDemoUrl && (
                      <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-800/40 px-2 py-0.5 rounded">
                        Active Dev
                      </span>
                    )}
                    {project.githubUrl && (
                      <a
                        href={project.githubUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg bg-slate-900 text-slate-300 hover:text-white border border-slate-800 hover:border-slate-700 transition-colors"
                        title="GitHub Repository"
                      >
                        <Github className="w-4 h-4" />
                      </a>
                    )}
                    {project.liveDemoUrl && (
                      <a
                        href={project.liveDemoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg bg-cyan-950/80 text-cyan-300 hover:text-white border border-cyan-800/60 hover:border-cyan-500 transition-colors"
                        title="Live Demo"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Project Detail Modal / Drawer */}
      {activeProjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 md:p-8 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#090d19] border border-cyan-500/30 shadow-2xl p-6 sm:p-8 space-y-6">
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-white/10">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
                  <span>{activeProjectModal.category}</span>
                  <span>·</span>
                  <span className="text-emerald-400">{activeProjectModal.status}</span>
                </div>
                <h3 className="text-2xl sm:text-3xl font-extrabold text-white">
                  {activeProjectModal.title}
                </h3>
              </div>
              <button
                onClick={() => setActiveProjectModal(null)}
                className="p-2 rounded-lg bg-slate-900 text-slate-400 hover:text-white border border-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Gallery / Image view */}
            {activeProjectModal.gallery && activeProjectModal.gallery.length > 0 ? (
              <div className="space-y-3">
                <div className="relative aspect-[16/9] rounded-xl overflow-hidden bg-slate-950 border border-white/10">
                  <img
                    src={activeProjectModal.gallery[activeImageIndex] || activeProjectModal.thumbnailUrl}
                    alt={activeProjectModal.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                {activeProjectModal.gallery.length > 1 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {activeProjectModal.gallery.map((imgUrl, i) => (
                      <button
                        key={i}
                        onClick={() => setActiveImageIndex(i)}
                        className={`relative w-20 h-14 rounded-lg overflow-hidden border-2 transition-all ${
                          activeImageIndex === i ? 'border-cyan-400 scale-105' : 'border-transparent opacity-60'
                        }`}
                      >
                        <img src={imgUrl} alt="Thumbnail" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="relative aspect-[16/9] rounded-xl overflow-hidden bg-slate-950 border border-white/10">
                <img
                  src={activeProjectModal.thumbnailUrl}
                  alt={activeProjectModal.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* Metrics Callout */}
            {activeProjectModal.metrics && activeProjectModal.metrics.length > 0 && (
              <div className="grid grid-cols-3 gap-3 p-4 rounded-xl bg-slate-950 border border-white/10 font-mono">
                {activeProjectModal.metrics.map((m, idx) => (
                  <div key={idx} className="text-center">
                    <div className="text-[10px] uppercase text-slate-500">{m.label}</div>
                    <div className="text-sm sm:text-base font-bold text-cyan-300">{m.value}</div>
                  </div>
                ))}
              </div>
            )}

            {/* Full Architectural Narrative */}
            <div className="space-y-3">
              <h4 className="text-sm font-mono text-cyan-400 uppercase tracking-wider">
                // System Architecture & Execution
              </h4>
              <p className="text-slate-300 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                {activeProjectModal.fullDescription || activeProjectModal.shortDescription}
              </p>
            </div>

            {/* Stack Tags */}
            <div className="space-y-2">
              <h4 className="text-xs font-mono text-slate-400 uppercase">Technological Matrix</h4>
              <div className="flex flex-wrap gap-2">
                {activeProjectModal.technologies.map((t, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1 rounded-lg text-xs font-mono bg-slate-900 text-cyan-300 border border-cyan-800/40"
                  >
                    {t}
                  </span>
                ))}
              </div>
            </div>

            {/* Links CTA */}
            <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {activeProjectModal.liveDemoUrl && (
                  <a
                    href={activeProjectModal.liveDemoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-5 py-2.5 rounded-xl font-sans text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center gap-2 transition-colors"
                  >
                    <span>Launch Live Platform</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
                )}
                {activeProjectModal.githubUrl && (
                  <a
                    href={activeProjectModal.githubUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-5 py-2.5 rounded-xl font-sans text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 flex items-center gap-2 transition-colors"
                  >
                    <Github className="w-4 h-4" />
                    <span>View Repository</span>
                  </a>
                )}
              </div>

              <button
                onClick={() => setActiveProjectModal(null)}
                className="text-xs font-sans font-medium text-slate-400 hover:text-slate-200 px-4 py-2 cursor-pointer"
              >
                Close Deep-Dive
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
