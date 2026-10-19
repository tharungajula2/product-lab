import type { Metadata } from 'next';
import { getPublicDocumentsData } from '@/lib/notes/markdown';
import { Library } from '@/components/notes/Library';
import { SITE_NAME } from '@/lib/site';

const description = 'Cheatsheets, learned the hard way. AI first, then finance, health and life, each taught from zero.';

export const metadata: Metadata = {
  title: 'Notes',
  description,
  alternates: { canonical: '/notes' },
  openGraph: { type: 'website', url: '/notes', title: `Notes · ${SITE_NAME}`, description },
};

export default function NotesPage() {
  return <Library docs={getPublicDocumentsData()} />;
}
