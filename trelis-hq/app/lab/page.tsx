import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, Hammer } from 'lucide-react';
import { BUILDS, LAB, LAB_PAGE, type BuildStatus, type LabEntry } from '@/content/site/lab';
import { CityPreview, type CitySlug } from '@/components/lab/CityPreview';
import { WorldProgress } from '@/components/lab/WorldProgress';
import { cn } from '@/lib/utils';

// The Lab: a bench of specimens. Worlds lead with their 2D isometric previews (SVG, no three.js
// on this page); other builds follow as labelled lab entries.

const description = 'Builds by Tharun Gajula, run like a lab: three learning worlds and the projects behind them.';

export const metadata: Metadata = {
  title: 'The Lab',
  description,
  alternates: { canonical: '/lab' },
  openGraph: { type: 'website', url: '/lab', title: 'The Lab · Tharun Gajula', description },
};

const ACCENT: Record<string, string> = {
  'credit-risk-city': '[--accent-city:var(--city-credit)]',
  'ai-city': '[--accent-city:var(--city-ai)]',
  'ml-city': '[--accent-city:var(--city-ml)]',
};

const BUILD_STATUS: Record<BuildStatus, { label: string; dot: string }> = {
  live: { label: 'Live', dot: 'bg-ok' },
  development: { label: 'In development', dot: 'bg-warn' },
  experiment: { label: 'Experiment', dot: 'bg-data-5' },
  archived: { label: 'Archived', dot: 'bg-ink-faint' },
};

function WorldCard({ world, index, lead }: { world: LabEntry; index: number; lead?: boolean }) {
  const live = world.status === 'live';
  const body = (
    <>
      <div className={cn('relative overflow-hidden border-b border-hairline bg-surface-sunken', lead ? 'aspect-[16/10] lg:aspect-auto lg:h-full lg:border-r lg:border-b-0' : 'aspect-[4/3]')}>
        <CityPreview city={world.slug as CitySlug} className={cn('size-full', !live && 'opacity-60 grayscale-[35%]')} />
        <span className="absolute top-3 left-3 rounded-full bg-surface-raised/90 px-2.5 py-1 font-mono text-[11px] text-ink-muted backdrop-blur">
          Specimen W{index + 1}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5 sm:p-7">
        <div className="flex items-center justify-between gap-3">
          {live ? (
            <span className="inline-flex items-center gap-2 text-[12px] font-medium text-ink-muted">
              <span aria-hidden className="size-1.5 rounded-full bg-ok" /> Live
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-hairline-strong px-2.5 py-0.5 text-[12px] text-ink-muted">
              <Hammer aria-hidden className="size-3" /> Under construction
            </span>
          )}
          {live ? <ArrowUpRight aria-hidden className="size-4 text-ink-faint transition-colors group-hover:text-city" /> : null}
        </div>
        <h3 className={cn('font-display font-medium tracking-[-0.01em] text-ink', lead ? 'text-[2rem] leading-tight sm:text-[2.5rem]' : 'text-2xl')}>{world.title}</h3>
        <p className="max-w-[52ch] text-[15px] leading-relaxed text-ink-muted">{world.summary.replace(/\s*TODO\(Tharun\):.*$/, '')}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-3">
          {live && world.cityId && world.districts ? <WorldProgress cityId={world.cityId} total={world.districts} /> : <span className="text-[12px] text-ink-faint">Opens in a later build session</span>}
          {live ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-city px-3.5 py-2 text-[13px] font-medium text-canvas transition-opacity group-hover:opacity-90">
              Enter <ArrowRight aria-hidden className="size-4" />
            </span>
          ) : null}
        </div>
      </div>
    </>
  );
  const shell = cn(
    'flex h-full flex-col overflow-hidden rounded-3xl border border-hairline bg-surface-raised shadow-soft',
    lead && 'lg:grid lg:grid-cols-[1.25fr_1fr]',
    ACCENT[world.slug],
  );
  return live ? (
    <Link href={world.href} className={cn('group transition-transform duration-200 hover:-translate-y-0.5', shell)}>
      {body}
    </Link>
  ) : (
    <div className={shell} aria-label={`${world.title}, under construction`}>
      {body}
    </div>
  );
}

export default function LabPage() {
  const [lead, ...rest] = LAB;
  return (
    <div className="graph-paper pb-24">
      <header className="mx-auto w-full max-w-6xl px-4 pt-14 pb-12 sm:px-6 sm:pt-20">
        <p className="text-[13px] font-medium tracking-[0.08em] text-gold uppercase">{LAB_PAGE.eyebrow}</p>
        <h1 className="mt-3 max-w-3xl font-display text-hero font-medium tracking-[-0.02em] text-ink">{LAB_PAGE.title}</h1>
        <p className="mt-5 max-w-[60ch] text-lede text-ink-muted">{LAB_PAGE.intro}</p>
      </header>

      <section aria-labelledby="worlds-title" className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3 border-b border-hairline pb-4">
          <h2 id="worlds-title" className="font-display text-2xl font-medium text-ink">{LAB_PAGE.worldsTitle}</h2>
          <p className="text-[14px] text-ink-muted">{LAB_PAGE.worldsIntro}</p>
        </div>
        <div className="grid gap-5">
          <div data-reveal>
            <WorldCard world={lead} index={0} lead />
          </div>
          <div className="grid gap-5 md:grid-cols-2">
            {rest.map((w, i) => (
              <div key={w.slug} data-reveal>
                <WorldCard world={w} index={i + 1} />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="builds-title" className="mx-auto mt-20 w-full max-w-6xl px-4 sm:px-6">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3 border-b border-hairline pb-4">
          <h2 id="builds-title" className="font-display text-2xl font-medium text-ink">{LAB_PAGE.buildsTitle}</h2>
          <p className="text-[14px] text-ink-muted">{LAB_PAGE.buildsIntro}</p>
        </div>
        <ol className="divide-y divide-hairline">
          {BUILDS.map((b, i) => {
            const st = BUILD_STATUS[b.status];
            return (
              <li key={b.id} data-reveal className="grid gap-5 py-9 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-10">
                <div className="flex flex-row flex-wrap items-center gap-x-4 gap-y-2 md:flex-col md:items-start">
                  <span className="font-mono text-[12px] text-ink-faint">Specimen B{i + 1}</span>
                  <span className="inline-flex items-center gap-2 text-[12px] font-medium text-ink-muted">
                    <span aria-hidden className={cn('size-1.5 rounded-full', st.dot)} /> {st.label}
                  </span>
                  {b.year ? <span className="font-mono text-[12px] text-ink-muted">{b.year}</span> : null}
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-2xl font-medium tracking-[-0.01em] text-ink">{b.title}</h3>
                  <p className="mt-2 max-w-[66ch] text-[15px] leading-relaxed text-ink-muted">{b.summary}</p>
                  <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Stack">
                    {b.stack.map((s) => (
                      <li key={s} className="rounded-md border border-hairline bg-surface-raised px-2 py-0.5 font-mono text-[11px] text-ink-muted">{s}</li>
                    ))}
                  </ul>
                  <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                    <div className="rounded-2xl border border-hairline bg-surface-raised p-4">
                      <p className="text-[11px] font-medium tracking-[0.08em] text-gold uppercase">What it taught me</p>
                      <p className="mt-1.5 text-[15px] leading-relaxed text-ink">{b.taught}</p>
                    </div>
                    <ul className="space-y-1.5 self-center text-[14px] text-ink-muted">
                      {b.facts.map((f) => (
                        <li key={f} className="flex gap-2"><span aria-hidden className="mt-2 size-1 shrink-0 rounded-full bg-gold-mark" />{f}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2">
                    {b.links.map((l) => {
                      const external = l.href.startsWith('http');
                      return (
                        <Link key={l.href} href={l.href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})} className="group inline-flex items-center gap-1.5 text-[14px] font-medium text-ink hover:text-gold">
                          {l.label}
                          {external ? <ArrowUpRight aria-hidden className="size-4" /> : <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
