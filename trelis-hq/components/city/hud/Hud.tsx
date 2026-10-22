'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, BookOpen, Box, Check, Ellipsis, Home, Keyboard, List, Maximize, Minus, Plus,
  RotateCcw, RotateCw, Route, Search, Tag, X,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { SearchButton } from '@/components/site/Header';
import { ThemeToggle } from '@/components/site/ThemeToggle';
import { usePalette } from '@/components/site/palette-store';
import { useCity, useCityApi, useTerms, type View } from '../store';
import { GlassButton, Kbd, inkOn } from './bits';
import { usePhone } from './NotePanel';

// The glass HUD over the city. Nothing here touches three.js.

export function toggleFullscreen() {
  const stage = document.querySelector<HTMLElement>('.city-stage:not([hidden])');
  try {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stage?.requestFullscreen?.();
  } catch {
    /* full screen not allowed here */
  }
}

type Way = 'city' | 'tour' | 'read';

function useWay(): Way {
  const view = useCity((s) => s.view);
  const mode = useCity((s) => s.mode);
  if (mode === 'tour') return 'tour';
  return view === 'read' ? 'read' : 'city';
}

export function ViewSwitch({ compact }: { compact?: boolean }) {
  const api = useCityApi();
  const can3d = useCity((s) => s.can3d);
  const way = useWay();
  const items: { id: Way; label: string; icon: typeof Box; key: string }[] = [
    ...(can3d ? [{ id: 'city' as Way, label: 'City', icon: Box, key: 'G' }] : []),
    { id: 'tour', label: 'Tour', icon: Route, key: 'T' },
    { id: 'read', label: 'Read', icon: BookOpen, key: 'R' },
  ];
  const go = (id: Way) => {
    const s = api.getState();
    if (id === 'tour') {
      if (s.mode !== 'tour') s.startTour();
      return;
    }
    if (s.mode === 'tour') s.endTour();
    s.setView(id as View);
  };
  return (
    <div role="group" aria-label="Ways to walk the city" className="inline-flex shrink-0 rounded-xl bg-surface-sunken/80 p-0.5">
      {items.map(({ id, label, icon: Icon, key }) => (
        <button
          key={id}
          type="button"
          onClick={() => go(id)}
          aria-pressed={way === id}
          aria-keyshortcuts={key}
          title={`${label} (${key})`}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-[0.6rem] px-2.5 py-1.5 text-[13px] whitespace-nowrap transition-colors',
            way === id ? 'bg-surface-raised font-medium text-ink shadow-soft' : 'text-ink-muted hover:text-ink',
          )}
        >
          <Icon className="size-4" aria-hidden />
          <span className={cn(compact ? 'sr-only' : 'sr-only xl:not-sr-only')}>{label}</span>
        </button>
      ))}
    </div>
  );
}

function MoreMenu() {
  const api = useCityApi();
  const [open, setOpen] = useState(false);
  const setPalette = usePalette((s) => s.setOpen);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <GlassButton label="More" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Ellipsis className="size-4" />
      </GlassButton>
      {open ? (
        <div className="city-glass tg-pop absolute top-11 right-0 z-50 flex w-48 flex-col rounded-2xl p-1.5 text-[14px]">
          <button type="button" onClick={() => { setOpen(false); setPalette(true); }} className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-ink hover:bg-surface-sunken">
            <Search className="size-4 text-ink-muted" aria-hidden /> Search
          </button>
          <button type="button" onClick={() => { setOpen(false); api.getState().setDirectoryOpen(true); }} className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-ink hover:bg-surface-sunken">
            <List className="size-4 text-ink-muted" aria-hidden /> Directory
          </button>
          <button type="button" onClick={() => { setOpen(false); api.getState().setHelpOpen(true); }} className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-left text-ink hover:bg-surface-sunken">
            <Keyboard className="size-4 text-ink-muted" aria-hidden /> Keys and gestures
          </button>
          <div className="flex items-center justify-between rounded-xl px-2.5 py-1 text-ink">
            Theme <ThemeToggle />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function TopBar() {
  const api = useCityApi();
  const city = useCity((s) => s.city);
  const read = useCity((s) => s.progress.read.filter((k) => s.byKey[k] && s.byKey[k].kind !== 'cheatsheet').length);
  const view = useCity((s) => s.view);
  const terms = useTerms();
  const phone = usePhone();
  return (
    <div data-hud="top" className="city-glass pointer-events-auto flex max-w-[calc(100vw-1.5rem)] items-center gap-1.5 rounded-2xl p-1.5 sm:gap-2">
      <Link href="/builds" className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-sunken hover:text-ink" aria-label="Back to Builds" title="Back to Builds">
        <ArrowLeft className="size-4" />
      </Link>
      <div className="min-w-0 px-1">
        <h1 className="truncate font-display text-[17px] leading-tight font-medium text-ink">
          <button type="button" onClick={() => api.getState().openWelcome()} className="max-w-full truncate text-left hover:text-gold" title="About this city">
            {city.name}
          </button>
        </h1>
        <p className="hidden truncate text-[11.5px] text-ink-muted tabular lg:block">
          {city.buildingCount ? `${read} of ${city.buildingCount} ${terms.buildings} read` : city.tagline}
        </p>
      </div>
      <span aria-hidden className="mx-0.5 hidden h-6 w-px bg-hairline sm:block" />
      <ViewSwitch compact={phone} />
      {phone ? (
        <MoreMenu />
      ) : (
        <>
          <span aria-hidden className="mx-0.5 h-6 w-px bg-hairline" />
          {view === 'city' ? (
            <GlassButton label="Directory (L)" onClick={() => api.getState().setDirectoryOpen(!api.getState().directoryOpen)}>
              <List className="size-4" />
            </GlassButton>
          ) : null}
          <SearchButton className="h-9 border-0 bg-transparent pr-2 pl-2.5 hover:bg-surface-sunken" />
          <ThemeToggle className="rounded-xl" />
          <GlassButton label="Keys and gestures (?)" onClick={() => api.getState().setHelpOpen(true)}>
            <Keyboard className="size-4" />
          </GlassButton>
          <GlassButton label="Full screen (F)" onClick={toggleFullscreen}>
            <Maximize className="size-4" />
          </GlassButton>
        </>
      )}
    </div>
  );
}

export function CameraRail() {
  const cam = useCity((s) => s.cam);
  const labelsOn = useCity((s) => s.labelsOn);
  const setLabelsOn = useCity((s) => s.setLabelsOn);
  const phone = usePhone();
  // Phones: the rail sits up the right edge, clear of the bottom sheet.
  return (
    <div data-hud={phone ? undefined : 'bottom'} className={cn('city-glass pointer-events-auto flex gap-0.5 rounded-2xl p-1', phone ? 'flex-col' : 'items-center')}>
      <GlassButton label="Zoom in (+)" onClick={() => cam({ kind: 'zoomIn' })}><Plus className="size-4" /></GlassButton>
      <GlassButton label="Zoom out (−)" onClick={() => cam({ kind: 'zoomOut' })}><Minus className="size-4" /></GlassButton>
      <GlassButton label="Rotate left (Q)" onClick={() => cam({ kind: 'rotateLeft' })}><RotateCcw className="size-4" /></GlassButton>
      <GlassButton label="Rotate right (E)" onClick={() => cam({ kind: 'rotateRight' })}><RotateCw className="size-4" /></GlassButton>
      <GlassButton label="Reset view (H)" onClick={() => cam({ kind: 'home' })}><Home className="size-4" /></GlassButton>
      <GlassButton label={labelsOn ? 'Hide district names (N)' : 'Show district names (N)'} active={labelsOn} onClick={() => setLabelsOn(!labelsOn)}><Tag className="size-4" /></GlassButton>
    </div>
  );
}

export function Directory() {
  const api = useCityApi();
  const open = useCity((s) => s.directoryOpen);
  const districts = useCity((s) => s.city.districts);
  const read = useCity((s) => s.progress.read);
  const focus = useCity((s) => s.focus);
  const terms = useTerms();
  const [q, setQ] = useState('');
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) input.current?.focus({ preventScroll: true });
  }, [open]);
  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return districts;
    return districts
      .map((d) => ({ ...d, buildings: d.buildings.filter((b) => b.title.toLowerCase().includes(t) || d.name.toLowerCase().includes(t) || b.lede.toLowerCase().includes(t)) }))
      .filter((d) => d.buildings.length);
  }, [q, districts]);
  if (!open) return null;
  const current = focus?.kind === 'building' ? focus.key : null;
  return (
    <nav aria-label={`Directory of every ${terms.building}`} data-hud="left" className="city-glass pointer-events-auto absolute top-[4.5rem] bottom-3 left-3 z-40 flex w-[min(22rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl tg-fade-up">
      <div className="flex items-center gap-2 border-b border-hairline p-2 pl-4">
        <p className="flex-1 text-[13px] font-medium text-ink">Directory</p>
        <GlassButton label="Close directory" onClick={() => api.getState().setDirectoryOpen(false)} className="size-8">
          <X className="size-4" />
        </GlassButton>
      </div>
      <div className="px-3 pt-3">
        <label className="flex items-center gap-2 rounded-xl border border-hairline bg-surface-raised px-3">
          <Search className="size-4 text-ink-faint" aria-hidden />
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Find a ${terms.building}`} aria-label={`Find a ${terms.building}`} className="h-9 w-full bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-faint" />
        </label>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-2 pb-4">
        {filtered.map((d) => (
          <div key={d.id} className="mb-1">
            <button type="button" onClick={() => api.getState().openDistrict(d.id)} className="flex w-full items-center gap-2 rounded-xl px-2 py-2 text-left hover:bg-surface-sunken">
              <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] tabular" style={{ background: d.colour, color: inkOn(d.colour) }}>
                {d.order}
              </span>
              <span className="flex-1 text-[14px] font-medium text-ink">{d.name}</span>
              <span className="text-[12px] text-ink-faint tabular">{d.buildings.length}</span>
            </button>
            <ul className="mb-1 ml-5 border-l border-hairline pl-2">
              {d.buildings.map((b) => (
                <li key={b.key}>
                  <button
                    type="button"
                    onClick={() => api.getState().openBuilding(b.key)}
                    aria-current={current === b.key ? 'true' : undefined}
                    className={cn('flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-left text-[13.5px] hover:bg-surface-sunken', current === b.key ? 'bg-surface-sunken text-ink' : 'text-ink-muted')}
                  >
                    <span className="min-w-0 flex-1 truncate">{b.title}</span>
                    {read.includes(b.key) ? <Check aria-label="read" className="size-3.5 shrink-0 text-gold" strokeWidth={3} /> : null}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}
        {!filtered.length ? <p className="px-3 py-6 text-center text-[13px] text-ink-muted">No {terms.building} matches “{q}”.</p> : null}
      </div>
    </nav>
  );
}

export function HelpDialog() {
  const api = useCityApi();
  const open = useCity((s) => s.helpOpen);
  const ref = useRef<HTMLButtonElement>(null);
  const terms = useTerms();
  useEffect(() => {
    if (open) ref.current?.focus();
  }, [open]);
  if (!open) return null;
  const keys: [string, string][] = [
    ['← →', `Previous / next ${terms.building} (while a note is open)`],
    ['Arrows', 'Pan the camera'],
    ['Space', 'Play or pause the tour'],
    ['T', 'Grand Tour (resumes where you left off)'],
    ['G · R', 'City · Library'],
    ['L', `Directory of every ${terms.building}`],
    ['+ −', 'Zoom'],
    ['Q E', 'Rotate'],
    ['H', 'Reset view'],
    ['N', 'District names on or off'],
    ['F', 'Full screen'],
    ['Esc', 'Close the panel or leave a mode'],
  ];
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="city-help-title">
      <button type="button" aria-label="Close" className="tg-fade-in absolute inset-0 cursor-default bg-ink/25" onClick={() => api.getState().setHelpOpen(false)} />
      <div className="city-glass tg-pop relative w-full max-w-md rounded-3xl p-6">
        <div className="flex items-center justify-between">
          <h2 id="city-help-title" className="font-display text-xl font-medium text-ink">Keys and gestures</h2>
          <GlassButton ref={ref} label="Close" onClick={() => api.getState().setHelpOpen(false)} className="size-8"><X className="size-4" /></GlassButton>
        </div>
        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-[14px]">
          {keys.map(([k, v]) => (
            <div key={k} className="contents">
              <dt><Kbd>{k}</Kbd></dt>
              <dd className="text-ink-muted">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 border-t border-hairline pt-4 text-[13px] leading-relaxed text-ink-muted">
          Mouse: drag to rotate, right-drag or shift-drag to pan, scroll to zoom. Touch: one finger rotates, two fingers pan and pinch to zoom. Tap a landmark to learn its district.
        </p>
      </div>
    </div>
  );
}

/** A first-visit hint that fades after a few seconds or on the first interaction. */
export function Hint() {
  const ready = useCity((s) => s.ready);
  const focus = useCity((s) => s.focus);
  const [gone, setGone] = useState(false);
  const [touch] = useState(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches);
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => setGone(true), 9000);
    const off = () => setGone(true);
    window.addEventListener('pointerdown', off, { once: true });
    window.addEventListener('wheel', off, { once: true });
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('pointerdown', off);
      window.removeEventListener('wheel', off);
    };
  }, [ready]);
  if (!ready || gone || (focus && focus.kind !== 'welcome')) return null;
  return (
    <p className="city-glass tg-fade-up pointer-events-none rounded-full px-4 py-2 text-[12.5px] text-ink-muted">
      {touch ? 'Drag to rotate · two fingers to pan and zoom · tap a landmark' : 'Drag to rotate · right-drag to pan · scroll to zoom · click a landmark'}
    </p>
  );
}

export function Loading({ hidden }: { hidden: boolean }) {
  const city = useCity((s) => s.city);
  return (
    <div className="pointer-events-none absolute inset-0 z-[45] flex items-center justify-center transition-opacity duration-700" style={{ opacity: hidden ? 0 : 1 }} aria-hidden={hidden} role="status">
      <div className="city-glass mx-4 max-w-md rounded-3xl px-6 py-7 text-center sm:px-10">
        <p className="font-mono text-[11px] tracking-[0.18em] text-gold uppercase">Builds · a Trelis city</p>
        <p className="mt-2 font-display text-4xl font-medium tracking-[0.04em] text-ink sm:text-5xl">{city.name}</p>
        <p className="mx-auto mt-2 max-w-sm text-[14px] text-ink-muted">{city.tagline}</p>
        <div className="mx-auto mt-6 h-0.5 w-48 overflow-hidden rounded-full bg-hairline-strong">
          <div className="city-load-bar h-full w-1/3 rounded-full bg-gold-mark" />
        </div>
        <p className="mt-3 text-[12px] text-ink-faint">Raising the city…</p>
      </div>
    </div>
  );
}

