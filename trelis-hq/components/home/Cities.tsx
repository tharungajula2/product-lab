import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { HOME } from '@/content/site/home';
import { LAB, type LabEntry } from '@/content/site/lab';
import { CityPreview } from '@/components/lab/CityPreview';
import { cn } from '@/lib/utils';
import { Section, TextLink } from './Section';

const STATUS: Record<LabEntry['status'], { label: string; dot: string }> = {
  live: { label: 'Live', dot: 'bg-ok' },
  building: { label: 'In development', dot: 'bg-warn' },
  planned: { label: 'Coming soon', dot: 'bg-ink-faint' },
};

const ACCENT: Record<string, string> = {
  'credit-risk-city': 'group-hover:border-city-credit',
  'ai-city': 'group-hover:border-city-ai',
  'ml-city': 'group-hover:border-city-ml',
};

export function Cities() {
  const { cities } = HOME;
  return (
    <Section id="cities" eyebrow={cities.eyebrow} title={cities.title} intro={cities.intro}>
      <ul className="grid gap-5 md:grid-cols-3">
        {cities.items.map((city) => {
          const entry = LAB.find((l) => l.slug === city.slug);
          const status = STATUS[entry?.status ?? 'planned'];
          return (
            <li key={city.slug} data-reveal>
              <Link
                href={entry?.status === 'live' ? entry.href : '/lab'}
                className="group flex h-full flex-col overflow-hidden rounded-3xl border border-hairline bg-surface-raised shadow-soft transition-transform duration-200 hover:-translate-y-1"
              >
                <div className={cn('aspect-[4/3] overflow-hidden border-b border-hairline transition-colors', ACCENT[city.slug])}>
                  <CityPreview city={city.slug} className="size-full" />
                </div>
                <div className="flex flex-1 flex-col gap-2 p-5 sm:p-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-[12px] font-medium text-ink-muted">
                      <span aria-hidden className={cn('size-1.5 rounded-full', status.dot)} />
                      {status.label}
                    </span>
                    <ArrowUpRight aria-hidden className="size-4 text-ink-faint transition-colors group-hover:text-gold" />
                  </div>
                  <h3 className="font-display text-2xl font-medium tracking-[-0.01em] text-ink">{city.name}</h3>
                  <p className="text-[15px] leading-relaxed text-ink-muted">{city.tagline}</p>
                  <p className="mt-auto pt-2 text-[13px] text-ink-faint italic">{city.mood}</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-8">
        <TextLink href={cities.cta.href}>{cities.cta.label}</TextLink>
      </div>
    </Section>
  );
}
