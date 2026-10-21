'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import type { CityData } from '@/lib/cities/types';
import { parseTrelisPath, type TrelisRoute } from '@/lib/cities/nav';
import { CityApp } from './CityApp';
import { ShellContext } from './shell-context';

// The frame round every /builds/trelis page (app/builds/trelis/layout.tsx). It stays mounted while
// you move between the city, its buildings and its floors, so the 3D city stays warm:
// - in the city, a floor's page is shown inside the HUD panel beside the city;
// - opened directly (or with "Open full page"), the same page shows as a full reading page.
// /builds/trelis itself is always the city (or its library, ?view=read).

export function TrelisShell({ city, welcome, children }: { city: CityData; welcome: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  const route = useMemo<TrelisRoute>(() => parseTrelisPath(pathname) ?? { kind: 'city' }, [pathname]);
  const [active, setActive] = useState(route.kind === 'city');
  // Coming back to /builds/trelis always enters the city.
  const [lastKind, setLastKind] = useState(route.kind);
  if (lastKind !== route.kind) {
    setLastKind(route.kind);
    if (route.kind === 'city' && !active) setActive(true);
  }
  const inCity = active || route.kind === 'city';
  const exitCity = useCallback(() => setActive(false), []);

  // A full page opens at its top.
  useEffect(() => {
    if (!inCity) window.scrollTo({ top: 0 });
  }, [inCity, pathname]);

  const value = useMemo(() => ({ city, inCity, route, exitCity }), [city, inCity, route, exitCity]);
  return (
    <ShellContext.Provider value={value}>
      {inCity ? <CityApp city={city} welcome={welcome} floor={route.kind === 'floor' ? { key: route.key, node: children } : null} /> : children}
    </ShellContext.Provider>
  );
}
