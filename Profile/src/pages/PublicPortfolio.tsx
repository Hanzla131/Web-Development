import React, { useState, useEffect } from 'react';
import { Navbar } from '../components/Navbar';
import { HeroSection } from '../components/HeroSection';
import { AboutSection } from '../components/AboutSection';
import { SkillsSection } from '../components/SkillsSection';
import { ProjectsSection } from '../components/ProjectsSection';
import { ExperienceSection } from '../components/ExperienceSection';
import { EducationSection } from '../components/EducationSection';
import { CertificationsSection } from '../components/CertificationsSection';
import { AchievementsSection } from '../components/AchievementsSection';
import { ServicesSection } from '../components/ServicesSection';
import { TestimonialsSection } from '../components/TestimonialsSection';
import { ContactSection } from '../components/ContactSection';
import { Footer } from '../components/Footer';
import { PortfolioData } from '../types/portfolio';

interface PublicPortfolioProps {
  data: Omit<PortfolioData, 'admin' | 'contactMessages' | 'media' | 'activityLogs'>;
  onOpenAdmin: () => void;
  isAdminLoggedIn: boolean;
}

export const PublicPortfolio: React.FC<PublicPortfolioProps> = ({
  data,
  onOpenAdmin,
  isAdminLoggedIn,
}) => {
  const [selectedServiceSubject, setSelectedServiceSubject] = useState<string>('');

  const {
    profile,
    education,
    projects,
    skills,
    skillCategories,
    experience,
    certifications,
    achievements,
    services,
    testimonials,
    sections,
    settings,
  } = data;

  useEffect(() => {
    if (settings.seoTitle) {
      document.title = settings.seoTitle;
    }
    if (settings.seoDescription) {
      const metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) {
        metaDesc.setAttribute('content', settings.seoDescription);
      }
    }
  }, [settings.seoTitle, settings.seoDescription]);

  const handleSelectService = (serviceTitle: string) => {
    setSelectedServiceSubject(`Inquiry regarding: ${serviceTitle}`);
  };

  // Render individual section dynamically based on key
  const renderSection = (key: string) => {
    switch (key) {
      case 'hero':
        return <HeroSection key="hero" settings={settings} profile={profile} />;
      case 'about':
        return <AboutSection key="about" profile={profile} />;
      case 'skills':
        return <SkillsSection key="skills" skills={skills} categories={skillCategories} />;
      case 'projects':
        return <ProjectsSection key="projects" projects={projects} />;
      case 'experience':
        return <ExperienceSection key="experience" experience={experience} />;
      case 'education':
        return <EducationSection key="education" education={education} />;
      case 'certifications':
        return <CertificationsSection key="certifications" certifications={certifications} />;
      case 'achievements':
        return <AchievementsSection key="achievements" achievements={achievements} />;
      case 'services':
        return (
          <ServicesSection
            key="services"
            services={services}
            onSelectService={handleSelectService}
          />
        );
      case 'testimonials':
        return <TestimonialsSection key="testimonials" testimonials={testimonials} />;
      case 'contact':
        return (
          <ContactSection
            key="contact"
            profile={profile}
            defaultSubject={selectedServiceSubject}
          />
        );
      default:
        return null;
    }
  };

  // Sort sections by displayOrder and filter only enabled
  const orderedSections = [...sections]
    .filter((s) => s.isEnabled)
    .sort((a, b) => a.displayOrder - b.displayOrder);

  return (
    <div className="min-h-screen bg-[#030712] text-slate-100 flex flex-col selection:bg-cyan-500 selection:text-slate-950">
      {/* Dynamic Custom CSS from settings if provided */}
      {settings.customCss && (
        <style dangerouslySetInnerHTML={{ __html: settings.customCss }} />
      )}

      {/* Top Fixed Navigation */}
      <Navbar
        settings={settings}
        profile={profile}
        sections={sections}
        onOpenAdmin={onOpenAdmin}
        isAdminLoggedIn={isAdminLoggedIn}
      />

      {/* Dynamic Sections Stream */}
      <main className="flex-1">
        {orderedSections.map((sec) => renderSection(sec.key))}
      </main>

      {/* Footer */}
      <Footer settings={settings} profile={profile} onOpenAdmin={onOpenAdmin} />
    </div>
  );
};
