import React from 'react';
import clsx from 'clsx';

export type CalloutType =
  | 'permanent-rule'
  | 'never-confuse'
  | 'trap'
  | 'mental-model'
  | 'key-insight';

interface CalloutProps {
  type: CalloutType;
  children: React.ReactNode;
}

const CALLOUT_LABELS: Record<CalloutType, string> = {
  'permanent-rule': 'PERMANENT RULE',
  'never-confuse': 'NEVER CONFUSE',
  'trap': 'PERMANENT TRAP',
  'mental-model': 'MENTAL MODEL',
  'key-insight': 'KEY INSIGHT',
};

// Brand tokens only, so callouts read in both themes.
const CALLOUT_STYLES: Record<CalloutType, string> = {
  'permanent-rule': 'border-gold-mark bg-accent-glow',
  'never-confuse': 'border-warn bg-surface-sunken/60',
  'trap': 'border-bad bg-surface-sunken/60',
  'mental-model': 'border-accent-violet bg-surface-sunken/60',
  'key-insight': 'border-ok bg-surface-sunken/60',
};

export function Callout({ type, children }: CalloutProps) {
  const label = CALLOUT_LABELS[type] || type.toUpperCase().replace('-', ' ');
  const style = CALLOUT_STYLES[type] || 'border-hairline-strong bg-surface-sunken/60';

  if (type === 'never-confuse') {
    return (
      <div className={clsx('callout my-7 rounded-r-xl border-l-2 py-4 pr-4 pl-5 text-sm leading-relaxed', style)}>
        <div className="font-sans text-[11px] font-semibold tracking-[0.1em] uppercase text-ink-muted mb-3 font-sans">
          {label}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 font-serif text-[1.0625rem] leading-[1.7]">
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className={clsx('callout my-7 rounded-r-xl border-l-2 py-4 pr-4 pl-5 text-sm leading-relaxed', style)}>
      <div className="font-sans text-[11px] font-semibold tracking-[0.1em] uppercase text-ink-muted mb-1.5 font-sans">
        {label}
      </div>
      <div className="font-serif text-[1.0625rem] leading-[1.7]">
        {children}
      </div>
    </div>
  );
}
