'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { BookOpen, Check, ChevronLeft, ChevronRight, Clock, Columns2, FileText, Network, NotebookPen, Pause, Play, Route, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CityBuilding, CityDistrict } from '@/lib/cities/types';
import { previewLine, readingTime } from '@/lib/cities/format';
import { buildingHref, floorHref, floorLabel } from '@/lib/cities/nav';
import { cap, stopIndex, stopTitle, useCity, useCityApi, useTerms, type CityStore } from '../store';
import { useCityNotes } from '../notes-context';
import { useCityShell } from '../shell-context';
import { useStackedTables } from '../tables';
import { Dot, GlassButton, inkOn } from './bits';
import { EvidenceBadge } from '@/components/notes/EvidenceBadge';

export { previewLine };

// The note panel: the HUD's reading surface. Desktop: a glass side panel you can widen (drag its
// left edge, or "Wide"); the width is remembered. Phones: a bottom sheet you drag between peek,
// half and full. It shows the welcome, a district's short card (its landmark, one line and any
// notes it holds) or a note, whose text is that note's own page (the same one "Open full page" shows).

type Snap = 'peek' | 'half' | 'full';
const SNAP: Record<Snap, number> = { peek: 0.36, half: 0.62, full: 0.93 };
const SNAPS: Snap[] = ['peek', 'half', 'full'];

const PHONE = '(max-width: 767px)';
function subscribePhone(cb: () => void) {
  const mq = window.matchMedia(PHONE);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}
export const usePhone = () => useSyncExternalStore(subscribePhone, () => window.matchMedia(PHONE).matches, () => false);

function subscribeResize(cb: () => void) {
  window.addEventListener('resize', cb);
  return () => window.removeEventListener('resize', cb);
}
const useViewportWidth = () => useSyncExternalStore(subscribeResize, () => window.innerWidth, () => 1280);

// ─── width (desktop) ────────────────────────────────────────────────────────

const WIDTH_KEY = 'tg-city:hud';
const DEFAULT_W = 480;
const MIN_W = 420;

function loadWidth(): { w: number; wide: boolean } {
  try {
    const v = JSON.parse(window.localStorage.getItem(WIDTH_KEY) ?? 'null') as { w?: unknown; wide?: unknown } | null;
    return { w: typeof v?.w === 'number' && Number.isFinite(v.w) ? v.w : DEFAULT_W, wide: v?.wide === true };
  } catch {
    return { w: DEFAULT_W, wide: false };
  }
}

function saveWidth(v: { w: number; wide: boolean }) {
  try {
    window.localStorage.setItem(WIDTH_KEY, JSON.stringify(v));
  } catch {
    /* storage blocked: the panel just won't remember its width */
  }
}

const clampW = (w: number, vw: number) => Math.round(Math.max(Math.min(MIN_W, vw - 24), Math.min(w, vw * 0.75)));

// ─── the Grand Tour ─────────────────────────────────────────────────────────

/** Seconds the tour waits on a stop before moving on: about the time it takes to read it. */
function dwell(s: CityStore): number {
  const f = s.stops[s.tourIndex];
  if (!f || f.kind === 'welcome') return 16;
  if (f.kind === 'district') return 9;
  return Math.max(14, Math.min(150, (s.byKey[f.key]?.words ?? 120) * 0.3));
}

/** Auto-advance while playing. Returns 0..1 progress of the current stop (for the ring). */
function useAutoplay(): number {
  const api = useCityApi();
  const playing = useCity((s) => s.playing && s.mode === 'tour');
  const index = useCity((s) => s.tourIndex);
  // Progress is kept with the stop it belongs to, so a new stop (or a pause) reads as 0 at once.
  const [p, setP] = useState({ stop: -1, p: 0 });
  useEffect(() => {
    if (!playing) return;
    let elapsed = 0;
    let last = performance.now();
    const total = dwell(api.getState()) * 1000;
    const id = window.setInterval(() => {
      const now = performance.now();
      if (!document.hidden) elapsed += now - last;
      last = now;
      setP({ stop: index, p: Math.min(1, elapsed / total) });
      if (elapsed >= total) {
        const s = api.getState();
        if (s.tourIndex < s.stops.length - 1) s.goStop(s.tourIndex + 1);
        else s.setPlaying(false);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [playing, index, api]);
  return playing && p.stop === index ? p.p : 0;
}

function TourStrip() {
  const api = useCityApi();
  const index = useCity((s) => s.tourIndex);
  const playing = useCity((s) => s.playing);
  const stops = useCity((s) => s.stops.length);
  const title = useCity((s) => stopTitle(s, s.stops[s.tourIndex]));
  const p = useAutoplay();
  const total = stops - 1;
  const label = index === 0 ? 'Welcome' : `${title} · ${index} of ${total}`;
  return (
    <div className="border-b border-hairline px-3 pt-2.5 pb-2 sm:px-4">
      <div className="flex items-center gap-2">
        <Route className="size-4 shrink-0 text-gold" aria-hidden />
        <p className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-ink" aria-live="polite">
          Grand Tour <span className="text-ink-muted">· {label}</span>
        </p>
        <GlassButton label="Previous stop" onClick={() => api.getState().goStop(index - 1)} disabled={index === 0} className="size-8">
          <ChevronLeft className="size-4" />
        </GlassButton>
        <button
          type="button"
          onClick={() => api.getState().setPlaying(!playing)}
          aria-label={playing ? 'Pause the tour' : 'Play the tour'}
          title={playing ? 'Pause (Space)' : 'Play (Space)'}
          className="relative inline-flex size-8 items-center justify-center rounded-full bg-ink text-canvas hover:opacity-90"
        >
          <svg aria-hidden viewBox="0 0 36 36" className="absolute inset-0 size-8 -rotate-90">
            <circle cx="18" cy="18" r="16.5" fill="none" stroke="var(--gold-mark)" strokeWidth="3" strokeDasharray={`${p * 103.7} 103.7`} />
          </svg>
          {playing ? <Pause className="relative size-3.5" /> : <Play className="relative size-3.5 translate-x-px" />}
        </button>
        <GlassButton label="Next stop" onClick={() => api.getState().goStop(index + 1)} disabled={index >= stops - 1} className="size-8">
          <ChevronRight className="size-4" />
        </GlassButton>
        <GlassButton label="Leave the tour" onClick={() => api.getState().endTour()} className="size-8">
          <X className="size-4" />
        </GlassButton>
      </div>
      <div
        className="mt-2 h-1 overflow-hidden rounded-full bg-hairline"
        role="progressbar"
        aria-label="Tour progress"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={index}
        aria-valuetext={label}
      >
        <div className="h-full rounded-full bg-gold-mark transition-[width] duration-500 motion-reduce:transition-none" style={{ width: `${(index / total) * 100}%` }} />
      </div>
    </div>
  );
}

// ─── bodies ─────────────────────────────────────────────────────────────────

function Connected({ d }: { d: CityDistrict }) {
  const api = useCityApi();
  const byDistrict = useCity((s) => s.byDistrict);
  if (!d.links.length) return null;
  return (
    <section className="mt-10 rounded-2xl border border-hairline bg-surface-sunken/70 p-4" aria-label="Connected to">
      <p className="mb-2.5 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink">
        <Network className="size-4 text-gold" aria-hidden /> Connected to
      </p>
      <ul className="flex flex-wrap gap-2">
        {d.links.map((id) => {
          const l = byDistrict[id];
          if (!l) return null;
          return (
            <li key={id}>
              <button
                type="button"
                onClick={() => api.getState().openDistrict(id)}
                className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-surface-raised px-2.5 py-1 text-[13px] text-ink transition-colors hover:border-hairline-strong"
              >
                <Dot colour={l.colour} className="size-2" />
                {l.name}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** "Short on time? Read the cheatsheet": the building's one cheatsheet, at the top of its panel. */
function CheatsheetButton({ d }: { d: CityDistrict }) {
  const api = useCityApi();
  const sheet = d.cheatsheet;
  if (!sheet) return null;
  return (
    <button
      type="button"
      onClick={() => api.getState().openBuilding(sheet.key)}
      className="mt-4 flex w-full items-center gap-3 rounded-2xl border border-gold/40 bg-gold-soft px-3.5 py-2.5 text-left transition-colors hover:border-gold"
    >
      <NotebookPen className="size-4 shrink-0 text-gold" aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-medium text-ink">Cheatsheet</span>
        <span className="block text-[12.5px] text-ink-muted">Short on time? Read the cheatsheet · {sheet.minutes} min</span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-ink-muted" aria-hidden />
    </button>
  );
}

function BuildingList({ d }: { d: CityDistrict }) {
  const api = useCityApi();
  const read = useCity((s) => s.progress.read);
  return (
    <ol className="mt-6 divide-y divide-hairline-faint overflow-hidden rounded-2xl border border-hairline bg-surface-raised">
      {d.buildings.map((b, i) => (
        <li key={b.key}>
          <button type="button" onClick={() => api.getState().openBuilding(b.key)} className="flex w-full items-start gap-3 px-3.5 py-3 text-left transition-colors hover:bg-surface-sunken">
            <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] tabular" style={{ background: d.colour, color: inkOn(d.colour) }}>
              {i + 1}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-[14.5px] font-medium text-ink">
                {b.title}
                {read.includes(b.key) ? <Check aria-label="read" className="size-3.5 shrink-0 text-gold" strokeWidth={3} /> : null}
              </span>
              {b.lede ? <span className="mt-0.5 line-clamp-2 block text-[13px] leading-snug text-ink-muted">{previewLine(b.lede)}</span> : null}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

function WelcomeBody() {
  const api = useCityApi();
  const city = useCity((s) => s.city);
  const mode = useCity((s) => s.mode);
  const can3d = useCity((s) => s.can3d);
  const resume = useCity((s) => s.progress.tour);
  const stops = useCity((s) => s.stops.length);
  const notes = useCityNotes();
  const terms = useTerms();
  return (
    <>
      <p className="font-mono text-[11px] tracking-[0.16em] text-gold uppercase">Welcome to</p>
      <h2 id="city-panel-title" tabIndex={-1} className="mt-1 font-display text-[2rem] leading-tight font-medium text-ink outline-none">
        {city.name}
      </h2>
      <p className="mt-3 text-[13px] text-ink-faint tabular">
        {city.districts.length} {terms.districts}
        {city.buildingCount ? ` · ${city.buildingCount} ${city.buildingCount === 1 ? terms.building : terms.buildings} · about ${readingTime(city.words)}` : ''}
      </p>
      {mode !== 'tour' ? (
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => api.getState().startTour()} className="inline-flex items-center gap-2 rounded-xl bg-ink px-3.5 py-2 text-[14px] font-medium text-canvas hover:opacity-90">
            <Route className="size-4" aria-hidden />
            {resume > 0 && resume < stops - 1 ? `Resume the tour · ${resume} of ${stops - 1}` : 'Start the Grand Tour'}
          </button>
          <button type="button" onClick={() => api.getState().setView('read')} className="inline-flex items-center gap-2 rounded-xl border border-hairline-strong px-3.5 py-2 text-[14px] text-ink hover:bg-surface-sunken">
            <BookOpen className="size-4" aria-hidden /> Open the library
          </button>
        </div>
      ) : null}
      {notes.welcome ? <div className="prose city-prose floor-tables mt-6">{notes.welcome}</div> : null}
      {!can3d ? null : (
        <p className="mt-6 text-[13px] text-ink-muted">Drag to rotate, right-drag or two fingers to pan, scroll or pinch to zoom. Tap a landmark to learn its district.</p>
      )}
    </>
  );
}

function DistrictBody({ d }: { d: CityDistrict }) {
  const total = useCity((s) => s.city.districts.length);
  const terms = useTerms();
  const words = d.buildings.reduce((a, b) => a + b.words, 0);
  return (
    <>
      <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] text-ink-muted uppercase">
        <Dot colour={d.colour} /> {d.quarterName ?? `${cap(terms.district)} ${d.order} of ${total}`}
      </p>
      <h2 id="city-panel-title" tabIndex={-1} className="mt-1 font-display text-[1.9rem] leading-tight font-medium text-ink outline-none">
        {d.name}
      </h2>
      <p className="mt-1 text-[13px] text-ink-muted">{d.landmark}</p>
      <p className="mt-3 border-l-2 pl-3 text-[15px] leading-snug font-medium text-ink" style={{ borderColor: d.colour }}>
        {d.summary}
      </p>
      {d.buildings.length ? (
        <>
          <p className="mt-3 text-[13px] text-ink-faint tabular">
            {d.buildings.length} {d.buildings.length === 1 ? terms.building : terms.buildings} · about {readingTime(words)}
          </p>
          <CheatsheetButton d={d} />
          <BuildingList d={d} />
        </>
      ) : null}
      <Connected d={d} />
    </>
  );
}

function FloorText({ b }: { b: CityBuilding }) {
  const notes = useCityNotes();
  if (notes.floor?.key === b.key) return <>{notes.floor.node}</>;
  return (
    <div role="status" aria-label="Opening the floor" className="animate-pulse space-y-3 pt-2 motion-reduce:animate-none">
      {[92, 100, 84, 96, 70].map((w, i) => (
        <div key={i} className="h-3.5 rounded-full bg-hairline" style={{ width: `${w}%` }} />
      ))}
    </div>
  );
}

function BuildingBody({ b, d }: { b: CityBuilding; d: CityDistrict }) {
  const api = useCityApi();
  const total = useCity((s) => s.city.buildingCount);
  const terms = useTerms();
  const sheet = b.kind === 'cheatsheet';
  return (
    <>
      <nav aria-label="Breadcrumb" className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12.5px] text-ink-muted">
        {d.quarterName ? (
          <>
            <span className="truncate">{d.quarterName}</span>
            <span aria-hidden className="text-ink-faint">›</span>
          </>
        ) : null}
        <button type="button" onClick={() => api.getState().openDistrict(d.id)} className="inline-flex min-w-0 items-center gap-1.5 hover:text-ink">
          <Dot colour={d.colour} className="size-2" />
          <span className="truncate">{d.name}</span>
        </button>
        <span aria-hidden className="text-ink-faint">›</span>
        <span className="truncate text-ink" aria-current="page">{floorLabel(b)}</span>
      </nav>
      <h2 id="city-panel-title" tabIndex={-1} className="mt-2 font-display text-[1.75rem] leading-tight font-medium text-balance text-ink outline-none">
        {b.title}
      </h2>
      {b.badge ? <EvidenceBadge badge={b.badge} className="mt-2" /> : null}
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-ink-muted tabular">
        <span>{sheet ? `The whole of ${d.name}, short` : `${cap(terms.building)} ${b.index + 1} of ${d.buildings.length}`}</span>
        <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden />{b.minutes} min</span>
        {sheet ? null : <span className="text-ink-faint">#{b.tourIndex + 1} of {total}</span>}
      </p>
      <div className="prose city-prose floor-tables mt-4" style={{ ['--district' as string]: b.accent ?? d.colour }}>
        <FloorText b={b} />
      </div>
      {b.source ? (
        <p className="mt-8 rounded-2xl border border-hairline bg-surface-sunken/70 px-4 py-3 text-[13.5px] text-ink-muted">
          From the note{' '}
          <a href={b.source.href} className="font-medium text-gold underline-offset-2 hover:underline">
            {b.source.label}
          </a>
          . Open it there to read it whole.
        </p>
      ) : null}
    </>
  );
}

function Pager() {
  const api = useCityApi();
  const s = {
    focus: useCity((x) => x.focus),
    stops: useCity((x) => x.stops),
    byKey: useCity((x) => x.byKey),
    byDistrict: useCity((x) => x.byDistrict),
  };
  const f = s.focus;
  let prev: string | null = null;
  let next: string | null = null;
  if (f?.kind === 'building' && s.byKey[f.key]?.kind === 'cheatsheet') {
    prev = s.byDistrict[s.byKey[f.key].districtId]?.name ?? null;
  } else {
    const i = Math.max(0, stopIndex(s.stops, f));
    prev = stopTitle(s, s.stops[i - 1]);
    next = stopTitle(s, s.stops[i + 1]);
  }
  return (
    <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-hairline px-2 pt-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] sm:px-3">
      {prev ? (
        <button type="button" onClick={() => api.getState().step(-1)} className="inline-flex min-h-10 max-w-[48%] min-w-0 items-center gap-1 rounded-lg px-2 text-[13px] text-ink-muted hover:bg-surface-sunken hover:text-ink" title="Previous (←)">
          <ChevronLeft className="size-4 shrink-0" aria-hidden />
          <span className="sr-only">Previous: </span>
          <span className="truncate">{prev}</span>
        </button>
      ) : (
        <span />
      )}
      {next ? (
        <button type="button" onClick={() => api.getState().step(1)} className="inline-flex min-h-10 max-w-[48%] min-w-0 items-center gap-1 rounded-lg px-2 text-[13px] font-medium text-ink hover:bg-surface-sunken" title="Next (→)">
          <span className="sr-only">Next: </span>
          <span className="truncate">{next}</span>
          <ChevronRight className="size-4 shrink-0" aria-hidden />
        </button>
      ) : (
        <span />
      )}
    </footer>
  );
}

// ─── the panel ──────────────────────────────────────────────────────────────

export function NotePanel({ docked }: { docked?: boolean }) {
  const api = useCityApi();
  const focus = useCity((s) => s.focus);
  const mode = useCity((s) => s.mode);
  const byKey = useCity((s) => s.byKey);
  const byDistrict = useCity((s) => s.byDistrict);
  const notes = useCityNotes();
  const shell = useCityShell();
  const phone = usePhone();
  const vw = useViewportWidth();
  const [snap, setSnap] = useState<Snap>(() => (focus?.kind === 'welcome' && typeof window !== 'undefined' && window.matchMedia(PHONE).matches ? 'peek' : 'half'));
  const [dragH, setDragH] = useState<number | null>(null);
  const [size, setSize] = useState(loadWidth);
  const [dragW, setDragW] = useState<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; h: number; t: number; moved: boolean } | null>(null);
  const resize = useRef<{ x: number; w: number } | null>(null);
  const fk = focus ? (focus.kind === 'building' ? focus.key : focus.kind === 'district' ? `d:${focus.id}` : 'welcome') : null;
  const width = phone ? 0 : dragW ?? (size.wide ? Math.round(vw * 0.6) : clampW(size.w, vw));

  // The welcome opens low on phones, so the city stays in view.
  const [lastFk, setLastFk] = useState(fk);
  if (lastFk !== fk) {
    setLastFk(fk);
    if (fk === 'welcome' && phone) setSnap('peek');
    else if (!lastFk) setSnap('half');
  }

  // A new note opens at its top; keyboard users land on its title.
  useEffect(() => {
    if (!fk) return;
    scroller.current?.scrollTo({ top: 0 });
    const a = document.activeElement;
    if (a && a !== document.body && !(a instanceof HTMLCanvasElement)) {
      document.getElementById('city-panel-title')?.focus({ preventScroll: true });
    }
  }, [fk]);

  // Tables become label / value cards when the panel is narrow.
  useStackedTables(scroller, `${fk}|${notes.floor?.key}`);

  // The camera keeps the subject clear of the panel: tell it when the panel's width settles.
  useEffect(() => {
    if (dragW === null) api.setState({ hudWidth: width });
  }, [api, width, dragW]);

  const commitWidth = useCallback((next: { w: number; wide: boolean }) => {
    setSize(next);
    saveWidth(next);
  }, []);

  if (!focus) return null;

  let body: ReactNode = null;
  let fullHref: string | null = null;
  if (focus.kind === 'welcome') body = <WelcomeBody />;
  else if (focus.kind === 'district') {
    const d = byDistrict[focus.id];
    if (d) body = <DistrictBody d={d} />;
    fullHref = buildingHref(focus.id);
  } else {
    const b = byKey[focus.key];
    if (b) body = <BuildingBody b={b} d={byDistrict[b.districtId]} />;
    fullHref = floorHref(focus.key);
  }
  const close = () => api.getState().closeFocus();
  // A district with no notes yet is a short card, not a full-height panel.
  const compact = focus.kind === 'district' && !byDistrict[focus.id]?.buildings.length && !byDistrict[focus.id]?.cheatsheet;

  // Phones: drag the sheet between its snaps.
  const onDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (!phone || (e.target as HTMLElement).closest('button, a')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, h: SNAP[snap] * window.innerHeight, t: performance.now(), moved: false };
  };
  const onMove = (e: ReactPointerEvent<HTMLElement>) => {
    const g = drag.current;
    if (!g) return;
    const dy = e.clientY - g.y;
    if (Math.abs(dy) > 4) g.moved = true;
    if (g.moved) setDragH(Math.max(72, Math.min(window.innerHeight * SNAP.full, g.h - dy)));
  };
  const onUp = (e: ReactPointerEvent<HTMLElement>) => {
    const g = drag.current;
    drag.current = null;
    if (!g) return;
    if (!g.moved) {
      setSnap(snap === 'full' ? 'half' : snap === 'half' ? 'full' : 'half');
      setDragH(null);
      return;
    }
    const vh = window.innerHeight;
    const dy = e.clientY - g.y;
    const v = dy / Math.max(1, performance.now() - g.t);
    const h = (g.h - dy) / vh;
    setDragH(null);
    if (h < SNAP.peek * 0.6 || (snap === 'peek' && v > 0.6)) {
      close();
      return;
    }
    if (Math.abs(v) > 0.6) {
      const at = SNAPS.indexOf(snap);
      setSnap(SNAPS[Math.max(0, Math.min(SNAPS.length - 1, at + (v < 0 ? 1 : -1)))]);
      return;
    }
    setSnap(SNAPS.reduce((best, sn) => (Math.abs(SNAP[sn] - h) < Math.abs(SNAP[best] - h) ? sn : best), 'half' as Snap));
  };

  // Desktop: drag the left edge to resize (about 420 px to 75% of the window).
  const onResizeDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    resize.current = { x: e.clientX, w: width };
    setDragW(width);
  };
  const onResizeMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const r = resize.current;
    if (r) setDragW(clampW(r.w + (r.x - e.clientX), window.innerWidth));
  };
  const onResizeUp = () => {
    if (!resize.current) return;
    resize.current = null;
    if (dragW !== null) commitWidth({ w: dragW, wide: false });
    setDragW(null);
  };
  const onResizeKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 96 : 32;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      commitWidth({ w: clampW(width + (e.key === 'ArrowLeft' ? step : -step), window.innerWidth), wide: false });
    }
  };

  const style = phone ? { height: dragH ?? (compact && snap !== 'full' ? 'auto' : `${SNAP[snap] * 100}dvh`), ...(compact ? { maxHeight: `${SNAP.full * 100}dvh` } : {}) } : { width };

  return (
    <aside
      data-hud={phone ? 'bottom' : 'right'}
      aria-labelledby="city-panel-title"
      style={style}
      className={cn(
        'city-panel pointer-events-auto flex flex-col overflow-hidden tg-sheet-up',
        docked ? 'bg-surface-raised' : 'city-glass',
        phone
          ? cn('fixed inset-x-0 bottom-0 z-30 rounded-t-3xl border-x-0 border-b-0', dragH === null && 'transition-[height] duration-300 ease-out motion-reduce:transition-none')
          : cn('absolute top-[4.6rem] right-3 z-30 max-w-[calc(100vw-1.5rem)] rounded-3xl', compact ? 'max-h-[calc(100%-5.6rem)]' : 'bottom-3', dragW === null && 'transition-[width] duration-200 ease-out motion-reduce:transition-none'),
      )}
    >
      {phone ? null : (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize the panel"
          aria-valuemin={MIN_W}
          aria-valuemax={Math.round(vw * 0.75)}
          aria-valuenow={width}
          tabIndex={0}
          title="Drag to resize"
          onPointerDown={onResizeDown}
          onPointerMove={onResizeMove}
          onPointerUp={onResizeUp}
          onPointerCancel={onResizeUp}
          onKeyDown={onResizeKey}
          className="group absolute inset-y-0 left-0 z-10 flex w-3 cursor-ew-resize touch-none items-center justify-center outline-none"
        >
          <span aria-hidden className="h-12 w-1 rounded-full bg-hairline-strong opacity-60 transition-opacity group-hover:opacity-100 group-focus-visible:bg-gold group-focus-visible:opacity-100" />
        </div>
      )}
      <header onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} className={cn('shrink-0', phone && 'touch-none select-none')}>
        {phone ? <div aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-hairline-strong" /> : null}
        {mode === 'tour' ? <TourStrip /> : null}
        <div className="flex h-11 items-center justify-end gap-1 px-2 sm:px-3">
          {mode !== 'tour' && focus.kind !== 'welcome' && !(focus.kind === 'building' && byKey[focus.key]?.kind === 'cheatsheet') ? (
            <button type="button" onClick={() => api.getState().startTour(Math.max(0, stopIndex(api.getState().stops, focus)))} className="mr-auto inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12.5px] text-ink-muted hover:bg-surface-sunken hover:text-ink">
              <Route className="size-3.5" aria-hidden /> Tour from here
            </button>
          ) : (
            <span className="mr-auto" />
          )}
          {fullHref ? (
            <Link
              href={fullHref}
              scroll
              onClick={() => shell?.exitCity()}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12.5px] text-ink-muted hover:bg-surface-sunken hover:text-ink"
              title="Open full page"
            >
              <FileText className="size-3.5" aria-hidden />
              <span className="sr-only sm:not-sr-only">Open full page</span>
            </Link>
          ) : null}
          {phone ? null : (
            <GlassButton
              label={size.wide ? 'Narrow panel' : 'Wide panel'}
              active={size.wide}
              onClick={() => commitWidth({ w: size.w, wide: !size.wide })}
              className="h-8 w-auto gap-1.5 px-2 text-[12.5px]"
            >
              <Columns2 className="size-3.5" aria-hidden />
              <span>Wide</span>
            </GlassButton>
          )}
          <GlassButton label="Close (Esc)" onClick={close} className="size-8">
            <X className="size-4" />
          </GlassButton>
        </div>
      </header>
      <div ref={scroller} className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 pb-8 sm:px-6">
        {body}
      </div>
      <Pager />
    </aside>
  );
}
