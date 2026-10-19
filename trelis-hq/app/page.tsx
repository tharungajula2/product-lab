import type { Metadata } from 'next';
import { getPublicDocumentsData } from '@/lib/notes/markdown';
import { SITE_DESCRIPTION } from '@/lib/site';
import { Hero } from '@/components/home/Hero';
import { ContactSection, GarageSection, NotesSection } from '@/components/home/HomeSections';

// Server-rendered; the only motion is CSS (mark draw-in, reveals).
export const metadata: Metadata = {
  description: SITE_DESCRIPTION,
  alternates: { canonical: '/' },
};

export default function HomePage() {
  const docs = getPublicDocumentsData();
  return (
    <div className="flex flex-col gap-24 pb-8 sm:gap-32">
      <Hero />
      <GarageSection />
      {docs.length > 0 ? <NotesSection docs={docs} /> : null}
      <ContactSection />
    </div>
  );
}
