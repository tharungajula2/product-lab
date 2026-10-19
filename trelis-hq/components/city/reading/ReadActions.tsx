'use client';

import { Box, Network, Route } from 'lucide-react';
import { createStore, useStore, type StoreApi } from 'zustand';
import { cityHref } from '@/lib/cities/format';
import { useMaybeCityApi } from '../store';

// A stand-in store so the hooks can run unconditionally outside a city.
const FALLBACK = createStore<{ can3d?: boolean }>(() => ({}));
const useCan3d = (api: unknown) => useStore((api ?? FALLBACK) as StoreApi<{ can3d?: boolean }>, (s) => s.can3d ?? false);

// Client slots inside the server-rendered Reading mode: the way back to the city and an
// "open in the city" link per building. Outside a city store they fall back to plain links.

export function ReadActions() {
  const api = useMaybeCityApi();
  const can3d = useCan3d(api);
  if (!api) return null;
  const s = () => api.getState();
  return (
    <>
      {can3d ? (
        <button type="button" onClick={() => s().setView('city')} className="inline-flex items-center gap-2 rounded-xl bg-ink px-4 py-2 text-[14px] font-medium text-canvas hover:opacity-90">
          <Box className="size-4" aria-hidden /> Back to the 3D city
        </button>
      ) : (
        <p className="w-full text-[13px] text-ink-muted">This device can’t show the 3D city, so here it is as one long read. The Brain view still works.</p>
      )}
      <button type="button" onClick={() => s().startTour()} className="inline-flex items-center gap-2 rounded-xl border border-hairline-strong px-4 py-2 text-[14px] text-ink hover:bg-surface-sunken">
        <Route className="size-4" aria-hidden /> Grand Tour
      </button>
      <button type="button" onClick={() => s().setView('brain')} className="inline-flex items-center gap-2 rounded-xl border border-hairline-strong px-4 py-2 text-[14px] text-ink hover:bg-surface-sunken">
        <Network className="size-4" aria-hidden /> Brain view
      </button>
    </>
  );
}

export function OpenInCity({ cityId, buildingKey }: { cityId: string; buildingKey: string }) {
  const api = useMaybeCityApi();
  const can3d = useCan3d(api);
  if (!api || !can3d) return null;
  return (
    <a
      href={cityHref(cityId, buildingKey)}
      onClick={(e) => {
        e.preventDefault();
        const s = api.getState();
        s.setView('city');
        s.openBuilding(buildingKey);
      }}
      className="inline-flex items-center gap-1.5 font-sans text-[13px] text-ink-muted no-underline hover:text-ink"
    >
      <Box className="size-3.5" aria-hidden /> See it in the city
    </a>
  );
}
