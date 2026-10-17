'use client';

import { useSyncExternalStore } from 'react';
import { progressKey } from '@/features/cities/engine/progress';

// Reads a city's progress from localStorage without loading the city. Shows nothing on the
// server or before a visit; never throws if storage is blocked.

function readCount(cityId: string): number {
  try {
    const raw = window.localStorage.getItem(progressKey(cityId));
    const v = raw ? (JSON.parse(raw) as { read?: unknown }) : null;
    return Array.isArray(v?.read) ? v.read.length : 0;
  } catch {
    return 0;
  }
}

const subscribe = (cb: () => void) => {
  window.addEventListener('storage', cb);
  return () => window.removeEventListener('storage', cb);
};

export function WorldProgress({ cityId, total }: { cityId: string; total: number }) {
  const read = useSyncExternalStore(subscribe, () => readCount(cityId), () => -1);
  if (read < 0) return <span className="text-[12px] text-ink-faint">{total} districts</span>;
  const done = Math.min(read, total);
  return (
    <span className="inline-flex items-center gap-2 text-[12px] text-ink-muted">
      <span className="relative h-1 w-16 overflow-hidden rounded-full bg-hairline-strong" aria-hidden>
        <span className="absolute inset-y-0 left-0 rounded-full bg-city" style={{ width: `${(done / total) * 100}%` }} />
      </span>
      {done === 0 ? `${total} districts to explore` : done === total ? 'City lit' : `${done} of ${total} read`}
    </span>
  );
}
