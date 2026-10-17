import type { Metadata } from 'next';
import { getSortedDocumentsData } from '@/lib/notes/markdown';
import { Library } from '@/components/notes/Library';

const description = 'Cheatsheets, learned the hard way. AI first, then finance, health and life, each taught from zero.';

export const metadata: Metadata = {
  title: 'Notes',
  description,
  alternates: { canonical: '/notes' },
  openGraph: { type: 'website', url: '/notes', title: 'Notes · Tharun Gajula', description },
};

export default function NotesPage() {
  return <Library docs={getSortedDocumentsData()} />;
}
