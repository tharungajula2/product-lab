import type { Metadata } from 'next';
import 'katex/dist/katex.min.css';
import { MlCity } from '@/features/cities/ml/MlCity';
import { renderMlLessons } from '@/features/cities/ml/lessons.server';
import { ML_META } from '@/features/cities/ml/meta';

export const metadata: Metadata = {
  title: ML_META.name,
  description: 'Follow one dataset from raw rows to a model in production in a living river valley at golden hour: twelve districts, twelve short lessons on machine learning, built on a real credit-risk project.',
  alternates: { canonical: '/lab/ml-city' },
  openGraph: {
    title: `${ML_META.name} · Tharun Gajula`,
    description: ML_META.tagline,
    url: 'https://tharungajula.vercel.app/lab/ml-city',
  },
};

export default async function MlCityPage() {
  const lessons = await renderMlLessons();
  return <MlCity lessons={lessons} />;
}
