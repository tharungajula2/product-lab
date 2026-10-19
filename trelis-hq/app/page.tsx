import type { Metadata } from 'next';
import { getPublicDocumentsData } from '@/lib/notes/markdown';
import { SITE_DESCRIPTION } from '@/lib/site';
import { Hero } from '@/components/home/Hero';
import { AboutSection, ContactSection, GarageSection, WhySection, WritingSection } from '@/components/home/HomeSections';

// One server-rendered page; the only motion is CSS (symbol grow-in, reveals).
export const metadata: Metadata = {
  description: SITE_DESCRIPTION,
  alternates: { canonical: '/' },
};

export default function HomePage() {
  const docs = getPublicDocumentsData();
  return (
    <div className="flex flex-col gap-24 pb-8 sm:gap-32">
      <Hero />
      <WhySection />
      <GarageSection />
      <AboutSection />
      {docs.length > 0 ? <WritingSection docs={docs} /> : null}
      <ContactSection />
    </div>
  );
}
