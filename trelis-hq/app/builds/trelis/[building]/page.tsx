import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, Box, NotebookPen } from 'lucide-react';
import { cityData, loadCity } from '@/lib/cities/load';
import { trelisMetadata } from '@/lib/cities/metadata';
import { previewLine, readingTime } from '@/lib/cities/format';
import { TRELIS_BASE, buildingHref, floorHref, seeInCityHref } from '@/lib/cities/nav';

// /builds/trelis/<building>: the building's intro and its floors, with its cheatsheet on top.
export const dynamicParams = false;

export function generateStaticParams() {
  return cityData(loadCity()).districts.map((d) => ({ building: d.id }));
}

function find(id: string) {
  const city = cityData(loadCity());
  const i = city.districts.findIndex((d) => d.id === id);
  return i < 0 ? null : { city, d: city.districts[i], prev: city.districts[i - 1], next: city.districts[i + 1] };
}

export async function generateMetadata({ params }: { params: Promise<{ building: string }> }): Promise<Metadata> {
  const { building } = await params;
  const at = find(building);
  if (!at) return { title: 'Not found' };
  return trelisMetadata(at.city, { path: building, title: `${at.d.name} · ${at.city.name}`, description: at.d.summary });
}

export default async function BuildingPage({ params }: { params: Promise<{ building: string }> }) {
  const { building } = await params;
  const at = find(building);
  if (!at) notFound();
  const { city, d, prev, next } = at;
  const words = d.buildings.reduce((a, b) => a + b.words, 0);
  const sheet = d.cheatsheet;
  const card = 'group flex flex-col gap-1.5 rounded-2xl border border-hairline bg-surface-raised p-5 transition-colors hover:border-hairline-strong';
  return (
    <div className="v2-scope">
      <div className="mx-auto w-full max-w-3xl px-4 pb-20 sm:px-6">
        <header className="tg-fade-up border-b border-hairline pt-10 pb-8 sm:pt-16 sm:pb-10">
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-[13px] text-ink-muted">
            <Link href={TRELIS_BASE} className="hover:text-ink">{city.name}</Link>
            <span aria-hidden className="text-ink-faint">›</span>
            <Link href={`${TRELIS_BASE}?view=read&quarter=${d.quarter ?? ''}`} className="hover:text-ink">{d.quarterName}</Link>
            <span aria-hidden className="text-ink-faint">›</span>
            <span className="inline-flex items-center gap-1.5 text-ink" aria-current="page">
              <span aria-hidden className="size-1.5 rounded-full" style={{ background: d.colour }} />
              {d.name}
            </span>
          </nav>
          <h1 className="mt-5 font-display text-[clamp(1.875rem,1.35rem+2.2vw,3rem)] leading-[1.1] font-medium tracking-[-0.018em] text-balance text-ink">{d.name}</h1>
          <p className="mt-5 text-lede text-pretty text-ink-muted">{d.summary}</p>
          <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink-muted tabular">
            <span>
              <span className="font-medium text-ink">{d.buildings.length}</span> {d.buildings.length === 1 ? 'floor' : 'floors'}
            </span>
            <span>about {readingTime(words)} of reading</span>
            {d.isLandmark ? <span>Landmark of the {d.quarterName}</span> : null}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link href={seeInCityHref(d.id)} className="inline-flex items-center gap-2 rounded-xl border border-hairline-strong bg-surface-raised px-3.5 py-2 text-[14px] text-ink hover:bg-surface-sunken">
              <Box className="size-4" aria-hidden /> See in city
            </Link>
            {d.buildings[0] ? (
              <Link href={floorHref(d.buildings[0].key)} className="inline-flex items-center gap-2 rounded-xl bg-ink px-3.5 py-2 text-[14px] font-medium text-canvas hover:opacity-90">
                Start at floor 1 <ArrowRight className="size-4" aria-hidden />
              </Link>
            ) : null}
          </div>
        </header>

        {sheet ? (
          <Link href={floorHref(sheet.key)} className="mt-8 flex items-center gap-3 rounded-2xl border border-gold/40 bg-gold-soft px-4 py-3.5 transition-colors hover:border-gold">
            <NotebookPen className="size-5 shrink-0 text-gold" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-medium text-ink">Cheatsheet: {sheet.title}</span>
              <span className="block text-[13px] text-ink-muted">Short on time? Read the cheatsheet · {sheet.minutes} min</span>
            </span>
            <ArrowRight className="size-4 shrink-0 text-ink-muted" aria-hidden />
          </Link>
        ) : null}

        <h2 className="mt-12 font-display text-[1.5rem] font-medium text-ink">Floors</h2>
        <ol className="mt-4 divide-y divide-hairline-faint overflow-hidden rounded-2xl border border-hairline bg-surface-raised">
          {d.buildings.map((b, i) => (
            <li key={b.key}>
              <Link href={floorHref(b.key)} className="flex items-start gap-3 px-4 py-3.5 transition-colors hover:bg-surface-sunken">
                <span className="mt-0.5 w-14 shrink-0 font-mono text-[12px] text-ink-faint tabular">Floor {i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15.5px] font-medium text-ink">{b.title}</span>
                  {b.lede ? <span className="mt-0.5 line-clamp-2 block text-[13.5px] leading-snug text-ink-muted">{previewLine(b.lede)}</span> : null}
                </span>
                <span className="mt-0.5 shrink-0 text-[12.5px] text-ink-faint tabular">{b.minutes} min</span>
              </Link>
            </li>
          ))}
        </ol>

        <nav aria-label="More buildings" className="mt-16 grid gap-4 border-t border-hairline pt-10 sm:grid-cols-2">
          {prev ? (
            <Link href={buildingHref(prev.id)} className={card}>
              <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-faint">
                <ArrowLeft aria-hidden className="size-3.5" /> Previous building
              </span>
              <span className="font-display text-lg leading-snug text-ink">{prev.name}</span>
            </Link>
          ) : (
            <span className="hidden sm:block" />
          )}
          {next ? (
            <Link href={buildingHref(next.id)} className={`${card} sm:items-end sm:text-right`}>
              <span className="inline-flex items-center gap-1.5 text-[13px] text-ink-faint">
                Next building <ArrowRight aria-hidden className="size-3.5" />
              </span>
              <span className="font-display text-lg leading-snug text-ink">{next.name}</span>
            </Link>
          ) : null}
        </nav>
        <Link href={`${TRELIS_BASE}?view=read`} className="mt-8 inline-flex items-center gap-2 text-sm font-medium text-ink-muted hover:text-ink">
          <ArrowLeft aria-hidden className="size-4" /> The library
        </Link>
      </div>
    </div>
  );
}
