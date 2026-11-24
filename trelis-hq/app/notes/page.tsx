import type { Metadata } from 'next';
import { getLibraryDocumentsData } from '@/lib/notes/markdown';
import { Library } from '@/components/notes/Library';
import { SITE_NAME } from '@/lib/site';

const description = 'Writing on health, fitness, wellness and what I learn along the way.';

export const metadata: Metadata = {
  title: 'Writing',
  description,
  alternates: { canonical: '/notes' },
  openGraph: { type: 'website', url: '/notes', title: `Writing · ${SITE_NAME}`, description },
};

export default function NotesPage() {
  return <Library docs={getLibraryDocumentsData()} />;
}
