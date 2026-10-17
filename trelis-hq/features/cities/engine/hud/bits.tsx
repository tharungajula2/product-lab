'use client';

import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Small shared HUD pieces.

export function GlassButton({ label, active, className, children, ...rest }: { label: string; active?: boolean; children: ReactNode } & ComponentPropsWithRef<'button'>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cn(
        'inline-flex size-9 items-center justify-center rounded-xl text-ink-muted transition-colors hover:bg-surface-sunken hover:text-ink disabled:opacity-40',
        active && 'bg-city/15 text-city hover:bg-city/20 hover:text-city',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
}

export function ProgressRing({ done, total, size = 40 }: { done: number; total: number; size?: number }) {
  const r = size / 2 - 3;
  const c = 2 * Math.PI * r;
  const f = total ? done / total : 0;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${done} of ${total} districts read`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--hairline-strong)" strokeWidth={3} />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--color-city)"
        strokeWidth={3}
        strokeLinecap="round"
        strokeDasharray={`${c * f} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: 'stroke-dasharray 600ms ease' }}
      />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" className="fill-ink font-mono text-[11px] tabular">
        {done}
      </text>
    </svg>
  );
}

export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 2) return <svg className={className} viewBox="0 0 60 18" aria-hidden />;
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const pts = values.map((v, i) => `${((i / (values.length - 1)) * 60).toFixed(1)},${(16 - ((v - min) / span) * 14).toFixed(1)}`).join(' ');
  return (
    <svg className={className} viewBox="0 0 60 18" aria-hidden preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke="var(--color-city)" strokeWidth={1.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="inline-flex min-w-6 items-center justify-center rounded-md border border-hairline-strong bg-surface-sunken px-1.5 py-0.5 font-mono text-[11px] text-ink">{children}</kbd>;
}

export const two = (n: number) => String(Math.floor(n)).padStart(2, '0');
export const clockLabel = (hour: number) => `${two(hour)}:${two((hour % 1) * 60)}`;
