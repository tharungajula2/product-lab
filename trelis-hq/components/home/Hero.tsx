import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { HOME } from '@/content/site/home';
import { LogoMark } from '@/components/site/Logo';

export function Hero() {
  const { hero } = HOME;
  return (
    <section aria-labelledby="hero-title" className="graph-paper relative overflow-hidden border-b border-hairline">
      {/* Soft fade so the grid dissolves into the canvas at the edges */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_30%_40%,transparent_0%,var(--canvas)_75%)]" />
      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pt-16 pb-20 sm:px-6 sm:pt-24 sm:pb-28 md:grid-cols-[minmax(0,1fr)_auto] md:gap-16">
        <div className="tg-fade-up">
          <p className="text-[13px] font-medium tracking-[0.08em] text-ink-muted uppercase">{hero.eyebrow}</p>
          <h1 id="hero-title" className="mt-5 font-display text-hero font-medium tracking-[-0.025em] text-ink">
            {hero.name}
          </h1>
          <p className="mt-5 font-display text-[clamp(1.375rem,1.1rem+1.1vw,2rem)] leading-snug text-ink-muted italic">
            {hero.positioning} —{' '}
            <span className="not-italic text-ink">
              HI <span className="text-ink-faint">+</span> <span className="text-gold">AI</span>
            </span>
          </p>
          <p className="mt-6 max-w-[54ch] text-lede text-ink-muted">{hero.intro}</p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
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
        <div aria-hidden className="order-first justify-self-start md:order-none md:justify-self-end">
          <LogoMark animate className="size-20 sm:size-28 md:size-[15rem] lg:size-[18rem]" />
        </div>
      </div>
    </section>
  );
}
