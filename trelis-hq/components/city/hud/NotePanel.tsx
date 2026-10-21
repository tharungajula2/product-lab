'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { BookOpen, Check, ChevronLeft, ChevronRight, Clock, Network, Pause, Play, Route, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { CityBuilding, CityDistrict } from '@/lib/cities/types';
import { readingTime } from '@/lib/cities/format';
import { cap, tourStops, useCity, useCityApi, useTerms, type CityStore } from '../store';
import { useCityNotes } from '../notes-context';
import { Dot, GlassButton, inkOn } from './bits';

// The note panel: the HUD's reading surface. Desktop: a glass side panel. Phones: a bottom sheet
// you drag between peek, half and full. It shows the welcome, a district, or a building's note,
// with district › building crumbs, previous / next, "Connected to" and, on the tour, its controls.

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

/** Seconds the tour waits on a stop before moving on: about the time it takes to read it. */
function dwell(s: CityStore): number {
  if (s.tourIndex === 0) return 16;
  const b = s.buildings[s.tourIndex - 1];
  return Math.max(14, Math.min(150, (b?.words ?? 120) * 0.3));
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
        if (s.tourIndex < tourStops(s.city) - 1) s.goStop(s.tourIndex + 1);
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
  const total = useCity((s) => s.city.buildingCount);
  const terms = useTerms();
  const p = useAutoplay();
  const stops = total + 1;
  const label = index === 0 ? 'Welcome' : `${cap(terms.building)} ${index} of ${total}`;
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

/** Sentences that talk about the note rather than its subject: counts, sources, dates, "this section". */
const META = [
  /\b(this|the) (section|note|part|chapter|page|floor)\b/i,
  /\ball (counts|numbers|figures|data)\b/i,
  /\bcounted from\b/i,
  /\b(are|is) (real|illustrative)\b/i,
  /\bsources?\b/i,
  /\b(updated|last checked|as of)\b/i,
  /·.*\b(19|20)\d{2}\b/,
  /^(about|note|disclaimer)\b/i,
];

/** A building's preview: its first real content sentence, skipping meta and disclaimer lines and fragments. */
export function previewLine(text: string): string {
  const sentences = text
    .split(/\n+|(?<=[.!?])\s+(?=["“(]?[A-Z0-9₹])/)
    .map((s) => s.trim())
    .filter(Boolean);
  const real = sentences.find((s) => s.split(/\s+/).length >= 4 && !META.some((re) => re.test(s)));
  const line = real ?? sentences[0] ?? text;
  return line.charAt(0).toUpperCase() + line.slice(1);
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
  const notes = useCityNotes();
  const terms = useTerms();
  return (
    <>
      <p className="font-mono text-[11px] tracking-[0.16em] text-gold uppercase">Welcome to</p>
      <h2 id="city-panel-title" tabIndex={-1} className="mt-1 font-display text-[2rem] leading-tight font-medium text-ink outline-none">
        {city.name}
      </h2>
      <p className="mt-2 text-[16px] leading-snug text-ink">{city.tagline}</p>
      <p className="mt-3 text-[14px] leading-relaxed text-ink-muted">{city.summary}</p>
      <p className="mt-3 text-[13px] text-ink-faint tabular">
        {city.districts.length} {terms.districts} · {city.buildingCount} {terms.buildings} · about {readingTime(city.words)}
      </p>
      {mode !== 'tour' ? (
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" onClick={() => api.getState().startTour()} className="inline-flex items-center gap-2 rounded-xl bg-ink px-3.5 py-2 text-[14px] font-medium text-canvas hover:opacity-90">
            <Route className="size-4" aria-hidden />
            {resume > 0 && resume < city.buildingCount ? `Resume the tour · ${resume} of ${city.buildingCount}` : 'Start the Grand Tour'}
          </button>
          <button type="button" onClick={() => api.getState().setView('read')} className="inline-flex items-center gap-2 rounded-xl border border-hairline-strong px-3.5 py-2 text-[14px] text-ink hover:bg-surface-sunken">
            <BookOpen className="size-4" aria-hidden /> Read it all
          </button>
        </div>
      ) : null}
      {notes.welcome ? <div className="prose city-prose mt-6">{notes.welcome}</div> : null}
      {!can3d ? null : (
        <p className="mt-6 text-[13px] text-ink-muted">Drag to rotate, right-drag or two fingers to pan, scroll or pinch to zoom. Tap any building to open its note.</p>
      )}
    </>
  );
}

function DistrictBody({ d }: { d: CityDistrict }) {
  const total = useCity((s) => s.city.districts.length);
  const notes = useCityNotes();
  const terms = useTerms();
  const words = d.buildings.reduce((a, b) => a + b.words, 0);
  return (
    <>
      <p className="flex items-center gap-2 font-mono text-[11px] tracking-[0.14em] text-ink-muted uppercase">
        <Dot colour={d.colour} /> {cap(terms.district)} {d.order} of {total}
      </p>
      <h2 id="city-panel-title" tabIndex={-1} className="mt-1 font-display text-[1.9rem] leading-tight font-medium text-ink outline-none">
        {d.name}
      </h2>
      <p className="mt-2 border-l-2 pl-3 text-[15px] leading-snug font-medium text-ink" style={{ borderColor: d.colour }}>
        {d.summary}
      </p>
      <p className="mt-3 text-[13px] text-ink-muted italic">{d.landmark}</p>
      <p className="mt-2 text-[13px] text-ink-faint tabular">
        {d.buildings.length} {d.buildings.length === 1 ? terms.building : terms.buildings} · about {readingTime(words)}
      </p>
      {notes.intros[d.id] ? <div className="prose city-prose mt-5">{notes.intros[d.id]}</div> : null}
      <BuildingList d={d} />
      <Connected d={d} />
    </>
  );
}

function BuildingBody({ b, d }: { b: CityBuilding; d: CityDistrict }) {
  const api = useCityApi();
  const total = useCity((s) => s.city.buildingCount);
  const notes = useCityNotes();
  const terms = useTerms();
  return (
    <>
      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[12.5px] text-ink-muted">
        <button type="button" onClick={() => api.getState().openDistrict(d.id)} className="inline-flex min-w-0 items-center gap-1.5 hover:text-ink">
          <Dot colour={d.colour} className="size-2" />
          <span className="truncate">{d.name}</span>
        </button>
        <span aria-hidden className="text-ink-faint">›</span>
        <span className="truncate text-ink" aria-current="page">{b.title}</span>
      </nav>
      <h2 id="city-panel-title" tabIndex={-1} className="mt-2 font-display text-[1.75rem] leading-tight font-medium text-balance text-ink outline-none">
        {b.title}
      </h2>
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-ink-muted tabular">
        <span>{cap(terms.building)} {b.index + 1} of {d.buildings.length} in {d.name}</span>
        <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden />{b.minutes} min</span>
        <span className="text-ink-faint">#{b.tourIndex + 1} of {total}</span>
      </p>
      <div className="prose city-prose mt-4" style={{ ['--district' as string]: b.accent ?? d.colour }}>{notes.buildings[b.key]}</div>
      {b.source ? (
        <p className="mt-8 rounded-2xl border border-hairline bg-surface-sunken/70 px-4 py-3 text-[13.5px] text-ink-muted">
          From the note{' '}
          <a href={b.source.href} className="font-medium text-gold underline-offset-2 hover:underline">
            {b.source.label}
          </a>
          . Open it there to read it whole.
        </p>
      ) : null}
      <Connected d={d} />
    </>
  );
}

function Pager() {
  const api = useCityApi();
  const s = {
    focus: useCity((x) => x.focus),
    buildings: useCity((x) => x.buildings),
    byKey: useCity((x) => x.byKey),
    byDistrict: useCity((x) => x.byDistrict),
    city: useCity((x) => x.city),
  };
  const f = s.focus;
  let prev: string | null = null;
  let next: string | null = null;
  if (f?.kind === 'welcome') next = s.buildings[0]?.title ?? null;
  else if (f?.kind === 'district') {
    const d = s.byDistrict[f.id];
    next = d.buildings[0]?.title ?? null;
    const pd = s.city.districts[d.order - 2];
    prev = pd ? pd.buildings[pd.buildings.length - 1]?.title ?? null : 'Welcome';
  } else if (f?.kind === 'building') {
    const b = s.byKey[f.key];
    prev = s.buildings[b.tourIndex - 1]?.title ?? 'Welcome';
    next = s.buildings[b.tourIndex + 1]?.title ?? null;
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

export function NotePanel({ docked }: { docked?: boolean }) {
  const api = useCityApi();
  const focus = useCity((s) => s.focus);
  const mode = useCity((s) => s.mode);
  const byKey = useCity((s) => s.byKey);
  const byDistrict = useCity((s) => s.byDistrict);
  const phone = usePhone();
  const [snap, setSnap] = useState<Snap>(() => (focus?.kind === 'welcome' && typeof window !== 'undefined' && window.matchMedia(PHONE).matches ? 'peek' : 'half'));
  const [dragH, setDragH] = useState<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; h: number; t: number; moved: boolean } | null>(null);
  const fk = focus ? (focus.kind === 'building' ? focus.key : focus.kind === 'district' ? `d:${focus.id}` : 'welcome') : null;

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

  if (!focus) return null;

  let body: ReactNode = null;
  if (focus.kind === 'welcome') body = <WelcomeBody />;
  else if (focus.kind === 'district') {
    const d = byDistrict[focus.id];
    if (d) body = <DistrictBody d={d} />;
  } else {
    const b = byKey[focus.key];
    if (b) body = <BuildingBody b={b} d={byDistrict[b.districtId]} />;
  }
  const close = () => api.getState().closeFocus();

  const onDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (!phone || (e.target as HTMLElement).closest('button')) return;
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

  const style = phone ? { height: dragH ?? `${SNAP[snap] * 100}dvh` } : undefined;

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
          : 'absolute top-[4.6rem] right-3 bottom-3 z-30 w-[min(30rem,42vw)] min-w-[22rem] rounded-3xl',
      )}
    >
      <header onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp} className={cn('shrink-0', phone && 'touch-none select-none')}>
        {phone ? <div aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-hairline-strong" /> : null}
        {mode === 'tour' ? <TourStrip /> : null}
        <div className="flex h-11 items-center justify-end gap-1 px-2 sm:px-3">
          {mode !== 'tour' && focus.kind !== 'welcome' ? (
            <button type="button" onClick={() => api.getState().startTour((focus.kind === 'building' ? (byKey[focus.key]?.tourIndex ?? 0) : (byDistrict[focus.id]?.buildings[0]?.tourIndex ?? 0)) + 1)} className="mr-auto inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12.5px] text-ink-muted hover:bg-surface-sunken hover:text-ink">
              <Route className="size-3.5" aria-hidden /> Tour from here
            </button>
          ) : null}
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
