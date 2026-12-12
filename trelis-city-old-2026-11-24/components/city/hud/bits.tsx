'use client';

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export const GlassButton = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean; children: ReactNode }>(
  function GlassButton({ label, active, className, children, ...rest }, ref) {
    return (
      <button
        ref={ref}
        type="button"
        aria-label={label}
        title={label}
        aria-pressed={active === undefined ? undefined : active}
        className={cn(
          'inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink disabled:pointer-events-none disabled:opacity-40',
          active && 'bg-surface-sunken text-ink',
          className,
        )}
        {...rest}
      >
        {children}
      </button>
    );
  },
);

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="inline-flex min-w-6 items-center justify-center rounded-md border border-hairline-strong bg-surface-sunken px-1.5 font-mono text-[11px] leading-5 text-ink-muted">{children}</kbd>;
}

export function Dot({ colour, className }: { colour: string; className?: string }) {
  return <span aria-hidden className={cn('inline-block size-2.5 shrink-0 rounded-full', className)} style={{ background: colour }} />;
}

/** Readable text colour on a district colour (WCAG: dark ink on light accents, white on dark). */
export function inkOn(hex: string): string {
  const h = hex.replace('#', '');
  const f = h.length === 3 ? h.split('').map((x) => x + x).join('') : h;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(f.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // White wins when it gives at least 4.5:1, else ink.
  return (1.05 / (L + 0.05)) >= 4.5 ? '#FFFFFF' : '#1F2A24';
}
