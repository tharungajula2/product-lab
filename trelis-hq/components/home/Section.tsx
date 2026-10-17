import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Section({ id, eyebrow, title, intro, children, className }: { id: string; eyebrow: string; title: string; intro?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn('mx-auto w-full max-w-6xl scroll-mt-20 px-4 sm:px-6', className)}>
      <header data-reveal className="mb-8 max-w-3xl sm:mb-10">
        <p className="text-[13px] font-medium tracking-[0.08em] text-gold uppercase">{eyebrow}</p>
        <h2 id={`${id}-title`} className="mt-3 font-display text-title font-medium tracking-[-0.015em] text-ink">
          {title}
        </h2>
        {intro ? <p className="mt-4 max-w-[62ch] text-lede text-ink-muted">{intro}</p> : null}
      </header>
      {children}
    </section>
  );
}

export function TextLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn('group inline-flex items-center gap-2 text-[15px] font-medium text-ink hover:text-gold', className)}>
      {children}
      <ArrowRight aria-hidden className="size-4 transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
