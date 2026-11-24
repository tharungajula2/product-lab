'use client';

import Link from 'next/link';
import { useEffect, useRef, type CSSProperties } from 'react';
import { ArrowRight } from 'lucide-react';

// The one card on /builds: the city's poster (layered SVG, lib/cities/poster.ts) with a gentle
// parallax. Moving the pointer over the card, or scrolling it through the window, slides the layers
// apart by their depth (--d). Nothing moves with reduced motion.

export function PosterCard({ href, title, line, cta, poster }: { href: string; title: string; line: string; cta: string; poster: string }) {
  const card = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const el = card.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const set = (k: string, v: number) => el.style.setProperty(k, v.toFixed(3));
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const mid = r.top + r.height / 2 - window.innerHeight / 2;
        set('--sy', Math.max(-1, Math.min(1, mid / window.innerHeight)));
      });
    };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      set('--mx', ((e.clientX - r.left) / r.width) * 2 - 1);
      set('--my', ((e.clientY - r.top) / r.height) * 2 - 1);
    };
    const onLeave = () => {
      set('--mx', 0);
      set('--my', 0);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
    };
  }, []);
  return (
    <Link
      ref={card}
      href={href}
      className="poster-card group block overflow-hidden rounded-3xl border border-hairline bg-surface-raised shadow-soft transition-[border-color,box-shadow] hover:border-hairline-strong hover:shadow-float"
      style={{ '--mx': 0, '--my': 0, '--sy': 0 } as CSSProperties}
    >
      <div
        className="relative aspect-[1200/630] w-full overflow-hidden bg-[#1F2746] [&_.pl]:transition-transform [&_.pl]:duration-500 [&_.pl]:ease-out [&_.pl]:[transform:translate3d(calc(var(--mx)*var(--d)*-18px),calc(var(--my)*var(--d)*-10px_+_var(--sy)*var(--d)*28px),0)] motion-reduce:[&_.pl]:[transform:none] [&_svg]:block [&_svg]:h-full [&_svg]:w-full"
        aria-hidden
        dangerouslySetInnerHTML={{ __html: poster }}
      />
      <div className="flex flex-col gap-4 p-6 sm:flex-row sm:items-end sm:justify-between sm:p-8">
        <div>
          <h2 className="font-display text-title font-medium text-ink">{title}</h2>
          <p className="mt-2 text-[17px] leading-snug text-ink-muted">{line}</p>
        </div>
        <span className="inline-flex w-fit shrink-0 items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-[15px] font-medium text-canvas transition-opacity group-hover:opacity-90">
          {cta}
          <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
        </span>
      </div>
    </Link>
  );
}
