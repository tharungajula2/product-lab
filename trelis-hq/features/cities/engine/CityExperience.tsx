'use client';

import Link from 'next/link';
import { Component, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { ArrowLeft, BookOpen, Box, Map as MapIcon } from 'lucide-react';
import { CityContext, createCityStore, useCity, useCityApi, useProgressBoot, useSimLoop } from './store';
import { LessonsContext, type LessonContent } from './lessons';
import type { CitySim } from './sim/types';
import type { CityLayout, CityMeta } from './types';
import { Hud, Labels } from './hud/Hud';
import { LessonDrawer } from './hud/LessonDrawer';
import { Map2D } from './fallback/Map2D';
import { ReadMode } from './fallback/ReadMode';

// The top-level city experience: picks 3D, 2D or Read, owns the store and the sim loop.
// three.js only arrives through the city's lazily loaded `World` component.

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

class WorldBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Loading({ hidden }: { hidden: boolean }) {
  const meta = useCity((s) => s.meta);
  return (
    <div
      className="city-stage pointer-events-none absolute inset-0 z-40 flex items-center justify-center transition-opacity duration-700"
      style={{ opacity: hidden ? 0 : 1 }}
      aria-hidden={hidden}
      role="status"
    >
      {/* On a glass card, so the words read on any sky in either theme. */}
      <div className="city-glass mx-4 max-w-md rounded-3xl px-6 py-7 text-center sm:px-10">
        <p className="font-mono text-[11px] tracking-[0.18em] text-city uppercase">The Lab · a learning world</p>
        <p className="mt-2 font-display text-4xl font-medium text-ink sm:text-5xl">{meta.name}</p>
        <p className="mx-auto mt-2 max-w-sm text-[14px] text-ink-muted">{meta.tagline}</p>
        <div className="mx-auto mt-6 h-0.5 w-48 overflow-hidden rounded-full bg-hairline-strong">
          <div className="city-load-bar h-full w-1/3 rounded-full bg-city" />
        </div>
        <p className="mt-3 text-[12px] text-ink-faint">Laying the streets…</p>
      </div>
    </div>
  );
}

function PageHead() {
  const can3d = useCity((s) => s.can3d);
  const meta = useCity((s) => s.meta);
  const view = useCity((s) => s.view);
  const read = useCity((s) => s.progress.read.length);
  const api = useCityApi();
  const back = can3d ? '3d' : '2d';
  return (
    <header className="mx-auto w-full max-w-6xl px-4 pt-8 pb-8 sm:px-6 sm:pt-12">
      <Link href="/lab" className="inline-flex items-center gap-1.5 text-[13px] text-ink-muted hover:text-ink">
        <ArrowLeft className="size-4" /> The Lab
      </Link>
      <h1 className="mt-4 font-display text-hero font-medium tracking-[-0.015em] text-ink">{meta.name}</h1>
      <p className="mt-3 max-w-2xl text-lede text-ink-muted">{meta.tagline}</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {view === 'read' ? (
          <button type="button" onClick={() => api.getState().setView(back)} className="inline-flex items-center gap-2 rounded-xl bg-city px-4 py-2 text-[14px] font-medium text-canvas hover:opacity-90">
            {can3d ? <Box className="size-4" /> : <MapIcon className="size-4" />} Back to the city
          </button>
        ) : (
          <>
            <button type="button" onClick={() => api.getState().setView('read')} className="inline-flex items-center gap-2 rounded-xl bg-city px-4 py-2 text-[14px] font-medium text-canvas hover:opacity-90">
              <BookOpen className="size-4" /> Read it in order
            </button>
            {can3d ? (
              <button type="button" onClick={() => api.getState().setView('3d')} className="inline-flex items-center gap-2 rounded-xl border border-hairline-strong px-4 py-2 text-[14px] text-ink hover:bg-surface-sunken">
                <Box className="size-4" /> Open the 3D city
              </button>
            ) : null}
          </>
        )}
        <span className="text-[13px] text-ink-muted">{read} of {meta.districts.length} districts read</span>
      </div>
    </header>
  );
}

function Stage({ World, onFail }: { World: ComponentType; onFail: () => void }) {
  const mode = useCity((s) => s.mode);
  const ready = useCity((s) => s.ready);
  const meta = useCity((s) => s.meta);
  return (
    <div
      id="city-stage"
      data-mode={mode}
      className="city-stage relative h-[100dvh] min-h-[30rem] w-full touch-none overflow-hidden select-none"
    >
      <h1 className="sr-only">{meta.name}</h1>
      <div className="absolute inset-0">
        <WorldBoundary onError={onFail}>
          <World />
        </WorldBoundary>
      </div>
      <Labels />
      <Hud />
      <LessonDrawer />
      <Loading hidden={ready} />
    </div>
  );
}

function Experience({ World }: { World: ComponentType }) {
  const api = useCityApi();
  const view = useCity((s) => s.view);
  useProgressBoot(api);
  useSimLoop(api);

  useEffect(() => {
    // Every screen gets the real 3D city; the 2D map is only for no WebGL or a world that errors.
    const ok = hasWebGL();
    const lite = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
    api.setState({ can3d: ok, lite, view: ok ? '3d' : '2d' });
  }, [api]);

  useEffect(() => {
    if (view === 'read' || view === '2d') window.scrollTo({ top: 0 });
    // The site header and footer come back for the flat views.
    document.documentElement.dataset.cityFlat = String(view === 'read' || view === '2d');
    return () => {
      delete document.documentElement.dataset.cityFlat;
    };
  }, [view]);

  if (view === 'loading') {
    return (
      <div className="city-stage relative h-[100dvh] min-h-[30rem]">
        <Loading hidden={false} />
      </div>
    );
  }
  if (view === '3d') {
    return (
      <Stage
        World={World}
        onFail={() => api.setState({ can3d: false, view: '2d', mode: 'explore' })}
      />
    );
  }
  return (
    <div className="graph-paper">
      <PageHead />
      {view === 'read' ? <ReadMode /> : <Map2D />}
      <LessonDrawer />
    </div>
  );
}

export function CityExperience({
  meta,
  layout,
  sim,
  lessons,
  World,
}: {
  meta: CityMeta;
  layout: CityLayout;
  sim: CitySim<unknown>;
  lessons: Record<string, LessonContent>;
  World: ComponentType;
}) {
  const [api] = useState(() => createCityStore(meta, layout, sim));
  return (
    <CityContext.Provider value={api}>
      <LessonsContext.Provider value={lessons}>
        <div style={{ ['--accent-city' as string]: meta.accent.css }}>
          <Experience World={World} />
        </div>
      </LessonsContext.Provider>
    </CityContext.Provider>
  );
}
