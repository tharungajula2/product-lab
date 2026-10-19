import type { Metadata } from 'next';
import { getPublicDocumentsData } from '@/lib/notes/markdown';
import { SITE_DESCRIPTION } from '@/lib/site';
import { Hero } from '@/components/home/Hero';
import { Cities } from '@/components/home/Cities';
import { AboutSection, ContactSection, NotesSection, NowSection } from '@/components/home/HomeSections';

// Server-rendered, no three.js; the only motion is CSS (mark draw-in, city previews, reveals).
export const metadata: Metadata = {
  description: SITE_DESCRIPTION,
  alternates: { canonical: '/' },
};

export default function HomePage() {
  return (
    <div className="flex flex-col gap-24 pb-8 sm:gap-32">
      <Hero />
      <Cities />
      <NotesSection docs={getPublicDocumentsData()} />
      <NowSection />
      <AboutSection />
      <ContactSection />
    </div>
  );
}
