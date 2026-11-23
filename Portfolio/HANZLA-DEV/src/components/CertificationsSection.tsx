import React from 'react';
import { ShieldCheck, ExternalLink, Calendar, Award } from 'lucide-react';
import { Certification } from '../types/portfolio';

interface CertificationsSectionProps {
  certifications: Certification[];
}

export const CertificationsSection: React.FC<CertificationsSectionProps> = ({ certifications }) => {
  return (
    <section id="certifications" className="py-24 relative border-t border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="mb-16">
          <div className="inline-flex items-center gap-2 text-xs font-mono text-cyan-400 uppercase tracking-widest mb-2">
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            06 // INDUSTRY ACCREDITATION
          </div>
          <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Verified Professional Certifications
          </h2>
          <p className="font-sans text-slate-400 mt-2 text-base max-w-2xl leading-relaxed">
            Cloud, architecture, and security credentials issued by AWS, Google Cloud, and CNCF.
          </p>
        </div>

        {/* Certifications Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {certifications.map((cert) => (
            <div
              key={cert.id}
              className="p-6 rounded-2xl bg-[#090d19]/90 border border-white/10 hover:border-cyan-500/40 transition-all duration-300 space-y-4 shadow-xl flex flex-col justify-between group"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between">
                  <div className="w-12 h-12 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center overflow-hidden">
                    {cert.badgeUrl ? (
                      <img src={cert.badgeUrl} alt={cert.issuer} className="w-full h-full object-cover" />
                    ) : (
                      <ShieldCheck className="w-6 h-6 text-cyan-400" />
                    )}
                  </div>

                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-400 border border-cyan-800/40">
                    Verified
                  </span>
                </div>

                <div>
                  <h3 className="font-display font-bold text-white text-base group-hover:text-cyan-300 transition-colors">
                    {cert.title}
                  </h3>
                  <div className="text-xs font-mono text-slate-400 mt-1">{cert.issuer}</div>
                </div>

                <div className="text-xs font-mono text-slate-500 space-y-1">
                  <div>Issued: {cert.issueDate} {cert.expiryDate ? `· Exp: ${cert.expiryDate}` : ''}</div>
                  {cert.credentialId && (
                    <div className="text-[11px] text-slate-400 truncate">ID: {cert.credentialId}</div>
                  )}
                </div>
              </div>

              {cert.credentialUrl && (
                <div className="pt-3 border-t border-white/5">
                  <a
                    href={cert.credentialUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-sans font-medium text-cyan-400 hover:text-cyan-300 transition-colors"
                  >
                    <span>Verify Credential</span>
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
