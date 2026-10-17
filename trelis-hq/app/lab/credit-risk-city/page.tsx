import type { Metadata } from 'next';
import 'katex/dist/katex.min.css';
import { CreditRiskCity } from '@/features/cities/credit-risk/CreditRiskCity';
import { renderCreditRiskLessons } from '@/features/cities/credit-risk/lessons.server';
import { CREDIT_RISK_META } from '@/features/cities/credit-risk/meta';

export const metadata: Metadata = {
  title: CREDIT_RISK_META.name,
  description: 'Follow one loan through its whole life in a living 3D city: eighteen districts, eighteen short lessons, from the money a bank raises to the reports it files.',
  alternates: { canonical: '/lab/credit-risk-city' },
  openGraph: {
    title: `${CREDIT_RISK_META.name} · Tharun Gajula`,
    description: CREDIT_RISK_META.tagline,
    url: 'https://tharungajula.vercel.app/lab/credit-risk-city',
  },
};

export default async function CreditRiskCityPage() {
  const lessons = await renderCreditRiskLessons();
  return <CreditRiskCity lessons={lessons} />;
}
