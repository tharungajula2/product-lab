'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { catmullRom } from '../kit/path';
import { useCity, useCityApi } from '../store';
import { useLessons } from '../lessons';
import { placeLabels } from '../kit/labels';

// The 2D city for devices without WebGL (or when the 3D world fails): the same layout, districts and
// accent as the 3D world, as an SVG map, plus the lesson list. Tapping a district opens its lesson.
// Labels are placed to avoid each other (kit/labels.ts); on phones they are larger so they stay readable.

const NARROW = '(max-width: 639px)';
const subscribeNarrow = (cb: () => void) => {
  const mq = window.matchMedia(NARROW);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};
export const mapLabel = (name: string) => name.replace(/^The /, '');

export function Map2D() {
  const layout = useCity((s) => s.layout);
  const meta = useCity((s) => s.meta);
  const read = useCity((s) => s.progress.read);
  const selected = useCity((s) => s.selected);
  const lessons = useLessons();
  const api = useCityApi();
  const { bounds } = layout;
  const pad = 6;
  const vb = `${bounds.minX - pad} ${bounds.minZ - pad} ${bounds.maxX - bounds.minX + pad * 2} ${bounds.maxZ - bounds.minZ + pad * 2}`;
  const road = catmullRom(layout.road, 8, true);
  const narrow = useSyncExternalStore(subscribeNarrow, () => window.matchMedia(NARROW).matches, () => false);
  const size = narrow ? 4.4 : 3;
  const labels = useMemo(() => {
    const items = meta.districts.flatMap((x) => {
      const p = layout.districts[x.id];
      return p ? [{ id: x.id, x: p.x, z: p.z, r: p.r, text: mapLabel(x.name) }] : [];
    });
    const frame = { x0: bounds.minX - pad, y0: bounds.minZ - pad, x1: bounds.maxX + pad, y1: bounds.maxZ + pad };
    return new Map(placeLabels(items, size, frame).map((l) => [l.id, l]));
  }, [meta.districts, layout.districts, bounds, size]);
  const d = (pts: [number, number][], close: boolean) => `M${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('L')}${close ? 'Z' : ''}`;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-16">
      <figure className="overflow-hidden rounded-3xl border border-hairline bg-[#F3EAD8] shadow-soft">
        <svg viewBox={vb} className="block h-auto w-full" role="img" aria-label={`Map of ${meta.name}: ${meta.districts.length} districts on one road, in the order a loan lives`}>
          <rect x={bounds.minX - pad} y={bounds.minZ - pad} width={bounds.maxX - bounds.minX + pad * 2} height={bounds.maxZ - bounds.minZ + pad * 2} fill="#EFE4CC" />
          {layout.water.length ? <path d={d(layout.water, true)} fill="#A9CBD6" /> : null}
          <path d={d(road, true)} fill="none" stroke="#D9C7A3" strokeWidth={4.2} strokeLinejoin="round" />
          <path d={d(road, true)} fill="none" stroke="#FBF5E8" strokeWidth={0.4} strokeDasharray="2 2" />
          {meta.districts.map((x) => {
            const p = layout.districts[x.id];
            if (!p) return null;
            const done = read.includes(x.id);
            return (
              <g
                key={x.id}
                role="button"
                tabIndex={0}
                aria-label={`${x.order}. ${x.name}${done ? ', read' : ''}`}
                className="cursor-pointer focus:outline-none [&:focus-visible>circle:first-child]:stroke-[var(--gold-mark)]"
                onClick={() => api.getState().openLesson(x.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    api.getState().openLesson(x.id);
                  }
                }}
              >
                <circle cx={p.x} cy={p.z} r={p.r} fill={done ? meta.accent.hex : '#FBF7EE'} fillOpacity={done ? 0.28 : 1} stroke={selected === x.id ? meta.accent.hex : '#CDBA93'} strokeWidth={0.8} />
                <circle cx={p.x} cy={p.z} r={2.6} fill={done ? meta.accent.hex : '#5E5A52'} />
                <text x={p.x} y={p.z + 0.95} textAnchor="middle" fontSize={2.8} fontFamily="ui-monospace, monospace" fill="#FFFFFF">{x.order}</text>
                {labels.get(x.id) ? (
                  <text
                    x={labels.get(x.id)!.x}
                    y={labels.get(x.id)!.y}
                    textAnchor={labels.get(x.id)!.anchor}
                    fontSize={size}
                    fontFamily="system-ui, sans-serif"
                    fill="#16140F"
                    stroke="#EFE4CC"
                    strokeWidth={size * 0.28}
                    paintOrder="stroke"
                    strokeLinejoin="round"
                  >
                    {mapLabel(x.name)}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      </figure>
      <ol className="mt-8 divide-y divide-hairline border-y border-hairline">
        {meta.districts.map((x) => {
          const done = read.includes(x.id);
          const l = lessons[x.id];
          return (
            <li key={x.id}>
              <button type="button" onClick={() => api.getState().openLesson(x.id)} className="flex w-full items-start gap-4 py-4 text-left">
                <span className={cn('mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full font-mono text-[12px] tabular', done ? 'bg-city text-canvas' : 'border border-hairline-strong text-ink-muted')}>
                  {done ? <Check className="size-4" /> : x.order}
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-lg leading-tight text-ink">{x.name}</span>
                  <span className="block text-[13px] text-ink-muted">{x.purpose}{l ? ` · ${l.summary.minutes} min` : ''}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
