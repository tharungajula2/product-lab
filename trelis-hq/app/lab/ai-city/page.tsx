import type { Metadata } from 'next';
import 'katex/dist/katex.min.css';
import { AiCity } from '@/features/cities/ai/AiCity';
import { renderAiLessons } from '@/features/cities/ai/lessons.server';
import { AI_META } from '@/features/cities/ai/meta';

export const metadata: Metadata = {
  title: AI_META.name,
  description: 'Watch an idea become a shipped product in a living harbour-foundry by the sea: twelve districts, twelve short lessons on building AI-native, from the model to the six-step loop.',
  alternates: { canonical: '/lab/ai-city' },
  openGraph: {
    title: `${AI_META.name} · Tharun Gajula`,
    description: AI_META.tagline,
    url: 'https://tharungajula.vercel.app/lab/ai-city',
  },
};

export default async function AiCityPage() {
  const lessons = await renderAiLessons();
  return <AiCity lessons={lessons} />;
}
