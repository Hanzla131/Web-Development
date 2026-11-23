import React, { useState } from 'react';
import {
  ExternalLink, Github, ArrowUpRight, Layers, X, ChevronRight,
  Eye, CheckCircle2, Clock, BookOpen, ShieldCheck, Globe, Code2, Info
} from 'lucide-react';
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

  const hasAnyExternalLinks = (proj: Project) =>
    Boolean(
      proj.liveDemoUrl ||
      proj.demoUrl ||
      proj.githubUrl ||
      proj.documentationUrl ||
      (proj.externalResources && proj.externalResources.length > 0)
    );

  return (
    <section id="projects" className="py-24 relative border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-widest mb-2">
              <span className="w-2 h-2 rounded-full bg-cyan-400" />
              04 · FEATURED PROJECTS
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Projects & Implementations
            </h2>
          </div>
          <p className="text-slate-400 text-sm max-w-md mt-3 md:mt-0 font-sans leading-relaxed">
            Authentic software, web interfaces, and Python automations built through hands-on experimentation.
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
                  src={project.thumbnailUrl || '/images/proj_hanzla_dev.jpg'}
                  alt={project.title}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  onError={(e) => {
                    const img = e.target as HTMLImageElement;
                    if (!img.dataset.fallbackApplied) {
                      img.dataset.fallbackApplied = 'true';
                      img.src = '/images/proj_hanzla_dev.jpg';
                    }
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090d19] via-[#090d19]/20 to-transparent" />

                {/* Status Indicator */}
                <div className="absolute top-4 left-4 flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-md text-[10px] font-mono font-bold uppercase tracking-wider bg-black/70 backdrop-blur-md text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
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
                    <span>Inspect Project Details</span>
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
                    className="font-display text-xl font-bold text-white hover:text-cyan-300 transition-colors cursor-pointer"
                  >
                    {project.title}
                  </h3>
                  <p className="font-sans text-slate-400 text-xs sm:text-sm line-clamp-2 leading-relaxed">
                    {project.shortDescription}
                  </p>

                  {project.openSourceCredit && (
                    <div className="pt-1 flex items-center gap-1.5 text-[11px] font-mono text-purple-300">
                      <ShieldCheck className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                      <span className="truncate">Adapted open-source foundation (credited)</span>
                    </div>
                  )}
                </div>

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
                    className="text-xs font-sans text-cyan-400 hover:text-cyan-300 font-semibold flex items-center gap-1 group/btn cursor-pointer whitespace-nowrap"
                  >
                    <span>Inspect Details</span>
                    <ChevronRight className="w-3.5 h-3.5 transition-transform group-hover/btn:translate-x-1" />
                  </button>

                  <div className="flex items-center gap-2">
                    {project.id === 'proj-hanzla-dev' && !project.liveDemoUrl && (
                      <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-800/40 px-2 py-0.5 rounded whitespace-nowrap">
                        Active Local Build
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
                        className="px-2.5 py-1.5 rounded-lg bg-cyan-950/80 text-cyan-300 hover:text-white border border-cyan-800/60 hover:border-cyan-500 transition-colors flex items-center gap-1.5 text-[11px] font-mono whitespace-nowrap"
                        title="Visit Live Website"
                      >
                        <span>Live Site</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Project Detail Modal */}
      {activeProjectModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 md:p-8 bg-black/85 backdrop-blur-md animate-fade-in"
          onClick={() => setActiveProjectModal(null)}
        >
          <div
            className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#090d19] border border-cyan-500/30 shadow-2xl p-6 sm:p-8 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between pb-4 border-b border-white/10">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-mono text-cyan-400">
                  <span>{activeProjectModal.category}</span>
                  <span>·</span>
                  <span className="text-emerald-400">{activeProjectModal.status}</span>
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
                  {activeProjectModal.title}
                </h3>
              </div>
              <button
                onClick={() => setActiveProjectModal(null)}
                className="p-2 rounded-lg bg-slate-900 text-slate-400 hover:text-white border border-slate-800 cursor-pointer"
                aria-label="Close project details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Gallery / Image view */}
            {activeProjectModal.gallery && activeProjectModal.gallery.length > 0 ? (
              <div className="space-y-3">
                <div className="relative aspect-[16/9] rounded-xl overflow-hidden bg-slate-950 border border-white/10">
                  <img
                    src={activeProjectModal.gallery[activeImageIndex] || activeProjectModal.thumbnailUrl || '/images/proj_hanzla_dev.jpg'}
                    alt={activeProjectModal.title}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/images/proj_hanzla_dev.jpg';
                    }}
                  />
                </div>
                {activeProjectModal.gallery.length > 1 && (
                  <div className="flex items-center gap-2 overflow-x-auto pb-1">
                    {activeProjectModal.gallery.map((imgUrl, i) => (
                      <button
                        key={i}
                        onClick={() => setActiveImageIndex(i)}
                        className={`relative w-20 h-14 rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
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
                  src={activeProjectModal.thumbnailUrl || '/images/proj_hanzla_dev.jpg'}
                  alt={activeProjectModal.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}

            {/* Open Source Attribution Notice (if applicable) */}
            {activeProjectModal.openSourceCredit && (
              <div className="p-4 rounded-xl bg-purple-950/30 border border-purple-500/30 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-purple-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-xs font-mono font-bold text-purple-300 uppercase tracking-wider">
                    Open-Source Attribution & Credit
                  </div>
                  <p className="font-sans text-xs sm:text-sm text-slate-300 leading-relaxed">
                    {activeProjectModal.openSourceCredit}
                  </p>
                </div>
              </div>
            )}

            {/* Project Overview */}
            <div className="space-y-3">
              <h4 className="text-xs font-mono text-cyan-400 uppercase tracking-wider flex items-center gap-2">
                <Layers className="w-4 h-4" />
                <span>Project Overview & Technical Notes</span>
              </h4>
              <p className="font-sans text-slate-300 text-sm sm:text-base leading-relaxed whitespace-pre-line">
                {activeProjectModal.fullDescription || activeProjectModal.shortDescription}
              </p>
            </div>

            {/* Completed vs Planned Features (e.g., Hanzla's AI) */}
            {((activeProjectModal.completedFeatures && activeProjectModal.completedFeatures.length > 0) ||
              (activeProjectModal.plannedFeatures && activeProjectModal.plannedFeatures.length > 0)) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeProjectModal.completedFeatures && activeProjectModal.completedFeatures.length > 0 && (
                  <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-800/40 space-y-2.5">
                    <div className="text-xs font-mono font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Completed Features</span>
                    </div>
                    <ul className="space-y-2">
                      {activeProjectModal.completedFeatures.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs font-sans text-slate-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {activeProjectModal.plannedFeatures && activeProjectModal.plannedFeatures.length > 0 && (
                  <div className="p-4 rounded-xl bg-amber-950/20 border border-amber-800/40 space-y-2.5">
                    <div className="text-xs font-mono font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Clock className="w-4 h-4" />
                      <span>Planned Roadmap</span>
                    </div>
                    <ul className="space-y-2">
                      {activeProjectModal.plannedFeatures.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs font-sans text-slate-300">
                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Stack Tags */}
            <div className="space-y-2">
              <h4 className="text-xs font-mono text-slate-400 uppercase">Technologies Used</h4>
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

            {/* External Resources (if configured) */}
            {activeProjectModal.externalResources && activeProjectModal.externalResources.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-mono text-slate-400 uppercase">External Resources</h4>
                <div className="flex flex-wrap gap-2">
                  {activeProjectModal.externalResources.map((res, idx) => (
                    <a
                      key={idx}
                      href={res.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg text-xs font-sans bg-slate-900 hover:bg-slate-800 text-slate-200 border border-white/10 inline-flex items-center gap-1.5"
                    >
                      <Globe className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{res.label}</span>
                      <ExternalLink className="w-3 h-3 text-slate-400" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Links CTA Bar */}
            <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                {activeProjectModal.liveDemoUrl && (
                  <a
                    href={activeProjectModal.liveDemoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-2.5 rounded-xl font-sans text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <span>Visit Live Website</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
                )}
                {activeProjectModal.demoUrl && (
                  <a
                    href={activeProjectModal.demoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-2.5 rounded-xl font-sans text-xs font-semibold bg-purple-600 hover:bg-purple-500 text-white flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Code2 className="w-4 h-4" />
                    <span>Interactive Demo</span>
                  </a>
                )}
                {activeProjectModal.githubUrl && (
                  <a
                    href={activeProjectModal.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-2.5 rounded-xl font-sans text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Github className="w-4 h-4" />
                    <span>GitHub Repository</span>
                  </a>
                )}
                {activeProjectModal.documentationUrl && (
                  <a
                    href={activeProjectModal.documentationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-5 py-2.5 rounded-xl font-sans text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <BookOpen className="w-4 h-4 text-cyan-400" />
                    <span>Documentation</span>
                  </a>
                )}

                {!hasAnyExternalLinks(activeProjectModal) && (
                  <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/90 border border-white/10 text-xs font-sans text-slate-400">
                    <Info className="w-4 h-4 text-cyan-400 shrink-0" />
                    <span>
                      {activeProjectModal.id === 'proj-hanzla-dev'
                        ? 'Currently running locally in active development — links can be attached anytime via Admin CMS.'
                        : 'Repository or live demo link can be added from the Admin CMS once published.'}
                    </span>
                  </div>
                )}
              </div>

              <button
                onClick={() => setActiveProjectModal(null)}
                className="text-xs font-sans font-medium text-slate-400 hover:text-slate-200 px-4 py-2 cursor-pointer whitespace-nowrap"
              >
                Close Details
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
