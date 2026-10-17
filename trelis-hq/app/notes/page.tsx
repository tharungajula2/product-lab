import { Metadata } from 'next';
import { getSortedDocumentsData } from '@/lib/notes/markdown';
import { HomeViewContainer } from '@/components/notes/HomeViewContainer';

export const metadata: Metadata = {
  title: 'Notes',
  description: 'Learning out loud. AI first, plus finance, health and now and then, life. One subject at a time, explained badly until it isn\'t.',
  alternates: {
    canonical: '/notes',
  },
  openGraph: {
    type: 'website',
    url: '/notes',
    title: 'Notes — Tharun Gajula',
    description: 'Learning out loud. AI first, plus finance, health and now and then, life. One subject at a time, explained badly until it isn\'t.',
  },
};

export default function NotesPage() {
  const documents = getSortedDocumentsData();
  return <HomeViewContainer documents={documents} />;
}
