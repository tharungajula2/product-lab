import type { Metadata } from 'next';
import { getLibraryDocumentsData } from '@/lib/notes/markdown';
import { SITE_DESCRIPTION } from '@/lib/site';
import { Hero } from '@/components/home/Hero';
import { AboutSection, ContactSection, FocusSection, GarageSection, ProductSection, WhySection, WritingSection } from '@/components/home/HomeSections';

// One server-rendered page; the only motion is CSS (symbol grow-in, reveals).
export const metadata: Metadata = {
  description: SITE_DESCRIPTION,
  alternates: { canonical: '/' },
};

export default function HomePage() {
  const docs = getLibraryDocumentsData();
  return (
    <div className="flex flex-col gap-16 pb-8 md:gap-24">
      <Hero />
      <FocusSection />
      <WhySection />
      <ProductSection />
      <GarageSection />
      <AboutSection />
      {docs.length > 0 ? <WritingSection docs={docs} /> : null}
      <ContactSection />
    </div>
  );
}
