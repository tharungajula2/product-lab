import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { HOME } from '@/content/site/home';
import { HqMark, HqWordmark } from '@/components/site/Logo';

export function Hero() {
  const { hero } = HOME;
  return (
    <section aria-labelledby="hero-title" className="graph-paper relative overflow-hidden border-b border-hairline">
      {/* Soft fade so the grid dissolves into the canvas at the edges */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_30%_40%,transparent_0%,var(--canvas)_75%)]" />
      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pt-12 pb-14 sm:px-6 md:grid-cols-[minmax(0,1fr)_auto] md:gap-16 md:pt-20 md:pb-20">
        <div className="tg-fade-up">
          <p className="text-[13px] font-medium tracking-[0.08em] text-ink-muted uppercase">{hero.eyebrow}</p>
          {/* The outlined wordmark, so the HQ badge matches the logo exactly; the text stays for readers. */}
          <h1 id="hero-title" className="mt-5 font-display text-hero font-medium tracking-[-0.025em] text-ink">
            <span className="sr-only">{hero.name}</span>
            <HqWordmark className="block h-[0.76em] w-auto max-w-full py-[0.14em] box-content" />
          </h1>
          <p className="mt-4 font-display text-sub text-ink-muted italic">
            {hero.positioning}
          </p>
          <p className="body-copy mt-5 text-ink-muted">{hero.intro}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href={hero.primary.href}
              className="group inline-flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[15px] font-medium text-canvas transition-opacity hover:opacity-90"
            >
              {hero.primary.label}
              <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href={hero.secondary.href}
              className="inline-flex h-12 items-center rounded-full border border-hairline-strong bg-surface-raised/70 px-6 text-[15px] font-medium text-ink transition-colors hover:border-ink-faint"
            >
              {hero.secondary.label}
            </Link>
          </div>
        </div>
        {/* Desktop only: on phones the header already shows the symbol. */}
        <div aria-hidden className="hidden justify-self-end md:block">
          <HqMark animate guides className="size-[13rem] lg:size-[16rem]" />
        </div>
      </div>
    </section>
  );
}
