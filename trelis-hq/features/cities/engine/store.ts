'use client';

import { createContext, useContext, useEffect } from 'react';
import { createStore, useStore, type StoreApi } from 'zustand';
import type { CitySim } from './sim/types';
import { clockFromMinutes, shouldPublish, stepsForFrame, type Speed } from './sim/loop';
import { EMPTY_PROGRESS, dayKey, loadProgress, saveProgress, visit, type CityProgress } from './progress';
import type { CityLayout, CityMeta, Kpis, Shot } from './types';

// One store per city page. The sim state itself lives in `runtime` (not reactive): frame-driven
// visuals read it directly every frame, and the UI gets a ~10 Hz published snapshot.

export type Mode = 'explore' | 'tour' | 'cinematic';
export type View = 'loading' | '3d' | '2d' | 'read';
export type CameraCmd =
  | { kind: 'zoomIn' | 'zoomOut' | 'rotateLeft' | 'rotateRight' | 'reset' | 'fit' }
  | { kind: 'focus'; x: number; z: number }
  | { kind: 'shot'; shot: Shot; dur?: number };

const HISTORY = 48;

export interface Runtime {
  sim: CitySim<unknown>;
  state: unknown;
  carry: number;
  /** Label elements of the 2D overlay, positioned every frame by the scene (no React re-render). */
  labels: Map<string, HTMLElement>;
}

export interface CityStore {
  meta: CityMeta;
  layout: CityLayout;
  runtime: Runtime;
  // Published sim snapshot
  clock: { day: number; hour: number };
  /** The sim's own period label (e.g. the bank's month), when it has one. */
  periodLabel: string | null;
  kpis: Kpis;
  history: Record<string, number[]>;
  speed: Speed;
  // World and UI
  view: View;
  /** WebGL available and the 3D world has not failed. Phones get the 3D city too. */
  can3d: boolean;
  /** Mobile performance profile (coarse pointer or a narrow screen): lower DPR, fewer ambient instances, cheaper shadows. */
  lite: boolean;
  mode: Mode;
  ready: boolean;
  reducedMotion: boolean;
  hovered: string | null;
  selected: string | null;
  lesson: string | null;
  listOpen: boolean;
  helpOpen: boolean;
  tourIndex: number;
  camera: { cmd: CameraCmd; n: number } | null;
  progress: CityProgress;
  justCompleted: boolean;
  // Actions
  setSpeed: (s: Speed) => void;
  setView: (v: View) => void;
  setMode: (m: Mode) => void;
  setReady: (r: boolean) => void;
  hover: (id: string | null) => void;
  select: (id: string | null, fly?: boolean) => void;
  openLesson: (id: string | null) => void;
  setListOpen: (o: boolean) => void;
  setHelpOpen: (o: boolean) => void;
  cam: (cmd: CameraCmd) => void;
  startTour: (at?: number) => void;
  goStop: (i: number) => void;
  endTour: () => void;
  markRead: (id: string) => void;
  dismissComplete: () => void;
  trigger: (eventId: string) => void;
  publish: () => void;
}

export type CityStoreApi = StoreApi<CityStore>;

export function createCityStore(meta: CityMeta, layout: CityLayout, sim: CitySim<unknown>, seed = 2026): CityStoreApi {
  const ids = meta.districts.map((d) => d.id);
  return createStore<CityStore>()((set, get) => {
    let start = sim.init(seed);
    for (let i = 0; i < (sim.warmup ?? 0); i++) start = sim.step(start);
    const runtime: Runtime = { sim, state: start, carry: 0, labels: new Map() };
    const snapshot = () => {
      const st = runtime.state;
      return { clock: clockFromMinutes(sim.minutes(st)), kpis: sim.kpis(st), periodLabel: sim.periodLabel ? sim.periodLabel(st) : null };
    };
    // KPI history: one point per sim period when the sim has periods (the last point tracks the live value), else one per publish.
    let lastPeriod: number | null = null;
    let speedBeforeCinema: Speed | null = null;
    const flyToDistrict = (id: string) => {
      const p = layout.districts[id];
      if (p) get().cam({ kind: 'focus', x: p.x, z: p.z });
    };
    const persist = (p: CityProgress) => {
      saveProgress(meta.id, p);
      set({ progress: p });
    };
    return {
      meta,
      layout,
      runtime,
      ...snapshot(),
      history: {},
      speed: 1,
      view: 'loading',
      can3d: false,
      lite: false,
      mode: 'explore',
      ready: false,
      reducedMotion: false,
      hovered: null,
      selected: null,
      lesson: null,
      listOpen: false,
      helpOpen: false,
      tourIndex: -1,
      camera: null,
      progress: EMPTY_PROGRESS,
      justCompleted: false,

      setSpeed: (speed) => set({ speed }),
      setView: (view) => set({ view, mode: 'explore', tourIndex: -1 }),
      setMode: (mode) => {
        // Cinematic runs the sim at 10× at least, so the city visibly lives; leaving it restores the visitor's speed.
        const { speed, reducedMotion, mode: from } = get();
        if (mode === 'cinematic' && from !== 'cinematic') {
          speedBeforeCinema = speed;
          if (!reducedMotion && speed > 0 && speed < 10) set({ speed: 10 });
        } else if (from === 'cinematic' && mode !== 'cinematic' && speedBeforeCinema !== null) {
          if (get().speed === 10) set({ speed: speedBeforeCinema });
          speedBeforeCinema = null;
        }
        set({ mode, tourIndex: mode === 'tour' ? Math.max(0, get().tourIndex) : -1, listOpen: false, lesson: null });
      },
      setReady: (ready) => set({ ready }),
      hover: (hovered) => {
        if (get().hovered !== hovered) set({ hovered });
      },
      select: (id, fly = true) => {
        set({ selected: id });
        if (id && fly) flyToDistrict(id);
      },
      openLesson: (id) => {
        set({ lesson: id });
        if (id) get().markRead(id);
      },
      setListOpen: (listOpen) => set({ listOpen }),
      setHelpOpen: (helpOpen) => set({ helpOpen }),
      cam: (cmd) => set((s) => ({ camera: { cmd, n: (s.camera?.n ?? 0) + 1 } })),
      startTour: (at = 0) => {
        set({ mode: 'tour', listOpen: false, lesson: null, selected: null });
        get().goStop(at);
      },
      goStop: (i) => {
        const stops = meta.tour;
        const idx = Math.max(0, Math.min(stops.length - 1, i));
        const stop = stops[idx];
        set({ tourIndex: idx, selected: stop.districtId ?? null, lesson: null });
        if (stop.districtId) flyToDistrict(stop.districtId);
        else if (stop.camera) get().cam({ kind: 'shot', shot: stop.camera, dur: 2.2 });
        persist({ ...get().progress, lastStop: idx });
      },
      endTour: () => {
        set({ mode: 'explore', tourIndex: -1 });
        get().cam({ kind: 'reset' });
      },
      markRead: (id) => {
        const p = get().progress;
        if (p.read.includes(id) || !ids.includes(id)) return;
        const read = [...p.read, id];
        persist({ ...p, read });
        if (read.length === ids.length) set({ justCompleted: true });
      },
      dismissComplete: () => set({ justCompleted: false }),
      trigger: (eventId) => {
        runtime.state = sim.apply(runtime.state, eventId);
        get().publish();
      },
      publish: () => {
        const snap = snapshot();
        const period = sim.period ? sim.period(runtime.state) : null;
        const extend = period === null || period !== lastPeriod;
        lastPeriod = period;
        const history = { ...get().history };
        for (const [k, v] of Object.entries(snap.kpis)) {
          const prev = history[k] ?? [];
          const h = extend || !prev.length ? [...prev, v] : [...prev.slice(0, -1), v];
          history[k] = h.length > HISTORY ? h.slice(h.length - HISTORY) : h;
        }
        set({ ...snap, history });
      },
    };
  });
}

export const CityContext = createContext<CityStoreApi | null>(null);

export function useCityApi(): CityStoreApi {
  const api = useContext(CityContext);
  if (!api) throw new Error('City store missing: wrap the city in <CityContext.Provider>.');
  return api;
}

export function useCity<T>(selector: (s: CityStore) => T): T {
  return useStore(useCityApi(), selector);
}

/** Loads progress and the visit streak once on mount (browser only). */
export function useProgressBoot(api: CityStoreApi) {
  useEffect(() => {
    const { meta } = api.getState();
    const loaded = loadProgress(meta.id, meta.districts.map((d) => d.id));
    const progress = { ...loaded, streak: visit(loaded.streak, dayKey(new Date())) };
    saveProgress(meta.id, progress);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    api.setState({ progress, reducedMotion, speed: reducedMotion ? 0 : 1 });
  }, [api]);
}

/**
 * The sim loop: rAF while playing, fixed steps from `stepsForFrame`, UI publish at ~10 Hz.
 * Stops when paused or when the tab is hidden; a long gap on return is clamped by the loop maths.
 */
export function useSimLoop(api: CityStoreApi) {
  const speed = useStore(api, (s) => s.speed);
  useEffect(() => {
    if (speed <= 0) return;
    let raf = 0;
    let last = performance.now();
    let lastPublish = 0;
    const frame = (now: number) => {
      const { runtime } = api.getState();
      const adv = stepsForFrame(runtime.carry, now - last, speed);
      last = now;
      runtime.carry = adv.carry;
      for (let i = 0; i < adv.steps; i++) runtime.state = runtime.sim.step(runtime.state);
      if (shouldPublish(now, lastPublish)) {
        lastPublish = now;
        api.getState().publish();
      }
      raf = requestAnimationFrame(frame);
    };
    const onVisibility = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    raf = requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [api, speed]);
}
