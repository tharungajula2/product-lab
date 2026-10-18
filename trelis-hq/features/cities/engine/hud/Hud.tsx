'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  ArrowDown, ArrowLeft, ArrowUp, BookOpen, Check, ChevronLeft, ChevronRight, Clapperboard, Ellipsis, Flame, Keyboard, List,
  Maximize, Minus, Moon, Pause, Play, Plus, RotateCcw, RotateCw, Route, Scan, Sun, X, Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { SPEEDS } from '../sim/loop';
import { useCity, useCityApi } from '../store';
import { useLesson } from '../lessons';
import { GlassButton, Kbd, ProgressRing, Sparkline, clockLabel } from './bits';
import { SearchButton } from '@/components/site/Header';
import { ThemeToggle } from '@/components/site/ThemeToggle';

// The glass HUD over the 3D stage. Every piece reads the city store; nothing here touches three.js.

export function toggleFullscreen() {
  const stage = document.getElementById('city-stage');
  try {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stage?.requestFullscreen?.();
  } catch {
    // Full screen not allowed here.
  }
}

function TopBar() {
  const meta = useCity((s) => s.meta);
  const read = useCity((s) => s.progress.read.length);
  const streak = useCity((s) => s.progress.streak.days);
  const lastStop = useCity((s) => s.progress.lastStop);
  const mode = useCity((s) => s.mode);
  const startTour = useCity((s) => s.startTour);
  const total = meta.districts.length;
  const canResume = mode === 'explore' && lastStop > 0 && lastStop < meta.tour.length - 1;
  return (
    <div data-hud="top" className="pointer-events-auto city-glass flex max-w-[calc(100vw-1.5rem)] items-center gap-2 rounded-2xl py-2 pr-2 pl-2 sm:gap-3">
      <Link href="/lab" className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-sunken hover:text-ink" aria-label="Back to the Lab" title="Back to the Lab">
        <ArrowLeft className="size-4" />
      </Link>
      <div className="min-w-0">
        <h1 className="truncate font-display text-lg leading-tight font-medium text-ink">{meta.name}</h1>
        <p className="hidden truncate text-[12px] text-ink-muted sm:block">{meta.tagline}</p>
      </div>
      <div className="ml-1 flex shrink-0 items-center gap-2 border-l border-hairline pl-3">
        <ProgressRing done={read} total={total} />
        <div className="hidden text-[11px] leading-tight text-ink-muted md:block">
          <div className="text-ink">{read === total ? 'City lit' : `${read} of ${total} read`}</div>
          {streak > 1 ? (
            <div className="inline-flex items-center gap-1"><Flame className="size-3 text-city" aria-hidden />{streak}-day streak</div>
          ) : (
            <div>districts</div>
          )}
        </div>
      </div>
      {canResume ? (
        <button type="button" onClick={() => startTour(lastStop)} className="hidden shrink-0 rounded-xl bg-city/12 px-3 py-1.5 text-[12px] font-medium text-city hover:bg-city/20 lg:inline-flex">
          Continue tour · stop {lastStop + 1}
        </button>
      ) : null}
      {/* The site header folds into the city's own bar: search and theme stay one tap away. */}
      <div className="flex shrink-0 items-center gap-1 border-l border-hairline pl-2">
        <SearchButton className="h-9 border-0 bg-transparent px-2.5 md:pr-2 md:pl-3" />
        <ThemeToggle />
      </div>
    </div>
  );
}

function KpiStrip() {
  const defs = useCity((s) => s.meta.kpis);
  const kpis = useCity((s) => s.kpis);
  const history = useCity((s) => s.history);
  // Trend over the last three periods when the sim has periods (bank months), else the last ~second.
  const back = useCity((s) => (s.runtime.sim.period ? 3 : 8));
  if (!defs.length) return null;
  return (
    <ul data-hud="top" className="pointer-events-auto city-glass hidden gap-1 rounded-2xl p-1.5 lg:flex" aria-label="Live numbers">
      {defs.map((d) => {
        const h = history[d.key] ?? [];
        const prev = h.length > back ? h[h.length - 1 - back] : h[0];
        const now = kpis[d.key] ?? 0;
        const raw = prev === undefined ? 0 : now - prev;
        const delta = Math.abs(raw) <= Math.abs(now) * 0.002 ? 0 : raw;
        const good = delta === 0 ? null : (delta > 0) === d.upIsGood;
        const Arrow = delta > 0 ? ArrowUp : ArrowDown;
        return (
          <li key={d.key} className="min-w-[7.5rem] rounded-xl px-3 py-1.5">
            <div className="text-[11px] text-ink-muted">{d.label}</div>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[15px] text-ink tabular">{d.format(now)}</span>
              {delta !== 0 ? <Arrow className={cn('size-3', good ? 'text-ok' : 'text-bad')} aria-label={delta > 0 ? 'rising' : 'falling'} /> : null}
            </div>
            <Sparkline values={h} className="mt-0.5 h-4 w-full" />
          </li>
        );
      })}
    </ul>
  );
}

/** Phones: the live numbers as one compact row that scrolls sideways. */
function KpiRow() {
  const defs = useCity((s) => s.meta.kpis);
  const kpis = useCity((s) => s.kpis);
  if (!defs.length) return null;
  return (
    <ul data-hud="top" className="no-scrollbar pointer-events-auto city-glass mt-2 flex touch-pan-x gap-0.5 self-stretch overflow-x-auto rounded-xl p-1 lg:hidden" aria-label="Live numbers">
      {defs.map((d) => (
        <li key={d.key} className="flex shrink-0 items-baseline gap-1.5 rounded-lg px-2 py-1">
          <span className="text-[10px] whitespace-nowrap text-ink-muted">{d.label}</span>
          <span className="font-mono text-[12px] whitespace-nowrap text-ink tabular">{d.format(kpis[d.key] ?? 0)}</span>
        </li>
      ))}
    </ul>
  );
}

function TimeDock() {
  const [eventsOpen, setEventsOpen] = useState(false);
  const speed = useCity((s) => s.speed);
  const setSpeed = useCity((s) => s.setSpeed);
  const clock = useCity((s) => s.clock);
  const periodLabel = useCity((s) => s.periodLabel);
  const kpis = useCity((s) => s.kpis);
  const events = useCity((s) => s.runtime.sim.events);
  const trigger = useCity((s) => s.trigger);
  const night = useCity((s) => s.meta.night);
  const fixedHour = useCity((s) => s.meta.hour);
  const fixedSky = night || fixedHour !== undefined;
  const day = !night && (fixedHour !== undefined || (clock.hour >= 6 && clock.hour < 19));
  return (
    <div data-hud="bottom" className="pointer-events-auto city-glass relative flex items-center gap-1 rounded-2xl p-1 md:p-1.5">
      <GlassButton label={speed === 0 ? 'Play' : 'Pause'} onClick={() => setSpeed(speed === 0 ? 1 : 0)}>
        {speed === 0 ? <Play className="size-4" /> : <Pause className="size-4" />}
      </GlassButton>
      {/* Phones: one button cycles the speed. */}
      <button
        type="button"
        onClick={() => {
          const list = SPEEDS.filter((x) => x > 0);
          setSpeed(list[(list.indexOf(speed) + 1) % list.length] ?? 1);
        }}
        aria-label={`Speed ${speed > 0 ? speed : 1}×, tap to change`}
        className="inline-flex h-9 min-w-9 items-center justify-center rounded-xl bg-surface-sunken px-2 font-mono text-[11px] text-ink tabular md:hidden"
      >
        {speed > 0 ? `${speed}×` : '1×'}
      </button>
      <div className="hidden rounded-xl bg-surface-sunken p-0.5 md:flex" role="group" aria-label="Speed">
        {SPEEDS.filter((s) => s > 0).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setSpeed(s)}
            aria-pressed={speed === s}
            className={cn('rounded-lg px-2 py-1 font-mono text-[11px] tabular', speed === s ? 'bg-surface-raised text-ink shadow-soft' : 'text-ink-muted hover:text-ink')}
          >
            {s}×
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1.5 px-1.5 font-mono text-[11px] text-ink tabular md:px-2 md:text-[12px]" aria-live="off">
        {day ? <Sun className="hidden size-3.5 text-city sm:block" aria-hidden /> : <Moon className="hidden size-3.5 text-city sm:block" aria-hidden />}
        <span className="whitespace-nowrap">{periodLabel ?? `Day ${clock.day}`}</span>
        {fixedSky ? null : <span className="hidden text-ink-muted sm:inline">{clockLabel(clock.hour)}</span>}
      </div>
      {events.length ? (
        <GlassButton label="Events" active={eventsOpen} onClick={() => setEventsOpen(!eventsOpen)} className="md:hidden">
          <Zap className="size-4" />
        </GlassButton>
      ) : null}
      {events.length ? (
        <div
          className={cn(
            'gap-1 md:flex md:border-l md:border-hairline md:pl-1',
            eventsOpen
              ? 'city-glass absolute bottom-full left-0 mb-2 flex w-max max-w-[calc(100vw-1.5rem)] flex-col rounded-2xl p-1.5 md:static md:mb-0 md:w-auto md:flex-row md:rounded-none md:border-0 md:bg-transparent md:p-0 md:shadow-none md:backdrop-blur-none'
              : 'hidden',
          )}
        >
          {events.map((e) => {
            const left = e.activeKey ? (kpis[e.activeKey] ?? 0) : 0;
            return (
              <button
                key={e.id}
                type="button"
                title={e.description}
                aria-pressed={left > 0}
                onClick={() => {
                  trigger(e.id);
                  setEventsOpen(false);
                }}
                className={cn('rounded-lg px-3 py-2 text-left text-[13px] hover:bg-surface-sunken hover:text-ink md:px-2 md:py-1 md:text-[12px]', left > 0 ? 'bg-city/15 text-city' : 'text-ink-muted')}
              >
                {e.label}
                {left > 0 ? <span className="ml-1 font-mono text-[10px] tabular">{left} {e.unit ?? 'mo'}</span> : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

function CameraRail() {
  // Phones keep the essentials; the rest sit behind "More controls".
  const [more, setMore] = useState(false);
  const extra = more ? '' : 'hidden md:inline-flex';
  const cam = useCity((s) => s.cam);
  const mode = useCity((s) => s.mode);
  const listOpen = useCity((s) => s.listOpen);
  const api = useCityApi();
  const s = api.getState;
  return (
    <div data-hud="right" className="pointer-events-auto city-glass flex flex-col items-center gap-0.5 rounded-2xl p-1 md:p-1.5">
      <GlassButton label="Zoom in" onClick={() => cam({ kind: 'zoomIn' })} className={extra}><Plus className="size-4" /></GlassButton>
      <GlassButton label="Zoom out" onClick={() => cam({ kind: 'zoomOut' })} className={extra}><Minus className="size-4" /></GlassButton>
      <GlassButton label="Rotate left" onClick={() => cam({ kind: 'rotateLeft' })} className={extra}><RotateCcw className="size-4" /></GlassButton>
      <GlassButton label="Rotate right" onClick={() => cam({ kind: 'rotateRight' })} className={extra}><RotateCw className="size-4" /></GlassButton>
      <GlassButton label="Reset view" onClick={() => cam({ kind: 'reset' })}><Scan className="size-4" /></GlassButton>
      <GlassButton label="Full screen (F)" onClick={toggleFullscreen} className={extra}><Maximize className="size-4" /></GlassButton>
      <span className="my-1 h-px w-6 bg-hairline" aria-hidden />
      <GlassButton label="Districts" active={listOpen} onClick={() => s().setListOpen(!listOpen)}><List className="size-4" /></GlassButton>
      <GlassButton label="Guided tour (T)" active={mode === 'tour'} onClick={() => (mode === 'tour' ? s().endTour() : s().startTour(0))}><Route className="size-4" /></GlassButton>
      <GlassButton label="Cinematic (C)" active={mode === 'cinematic'} onClick={() => s().setMode(mode === 'cinematic' ? 'explore' : 'cinematic')} className={extra}><Clapperboard className="size-4" /></GlassButton>
      <GlassButton label="Read mode" onClick={() => s().setView('read')}><BookOpen className="size-4" /></GlassButton>
      <GlassButton label="Shortcuts and gestures (?)" onClick={() => s().setHelpOpen(true)} className={extra}><Keyboard className="size-4" /></GlassButton>
      <GlassButton label={more ? 'Fewer controls' : 'More controls'} active={more} onClick={() => setMore(!more)} className="md:hidden"><Ellipsis className="size-4" /></GlassButton>
    </div>
  );
}

function NoteLinks({ id }: { id: string }) {
  const d = useCity((s) => s.meta.districts.find((x) => x.id === id));
  if (!d?.noteLinks.length) return null;
  return (
    <ul className="space-y-1">
      {d.noteLinks.map((l) => (
        <li key={l.headingId}>
          <Link href={`/notes/${l.slug}#${l.headingId}`} className="text-[13px] text-ink underline decoration-gold-mark underline-offset-4 hover:text-gold">
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

const TONE = { green: 'text-ok', amber: 'text-warn', red: 'text-bad' } as const;

/** Details for a selected thing the city sim owns (a loan vehicle, say). Refreshes with every publish. */
function InspectPanel({ id }: { id: string }) {
  const api = useCityApi();
  useCity((s) => s.kpis);
  const { runtime } = api.getState();
  const info = runtime.sim.inspect?.(runtime.state, id);
  if (!info) return null;
  return (
    <section className="pointer-events-auto city-glass tg-sheet-up w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl p-4" aria-label={`${info.title} details`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={cn('font-mono text-[11px] tracking-wide uppercase', info.tone ? TONE[info.tone] : 'text-city')}>{info.kicker}</p>
          <h2 className="font-display text-xl leading-tight font-medium text-ink">{info.title}</h2>
        </div>
        <GlassButton label="Close" onClick={() => api.getState().select(null, false)}><X className="size-4" /></GlassButton>
      </div>
      {info.rows.length ? (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[13px]">
          {info.rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-ink-muted">{k}</dt>
              <dd className="text-right font-mono text-[12px] text-ink tabular">{v}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {info.note ? <p className="mt-3 border-t border-hairline pt-3 text-[13px] text-ink-muted">{info.note}</p> : null}
    </section>
  );
}

function LiveLine({ id }: { id: string }) {
  const live = useCity((s) => s.meta.live);
  const kpis = useCity((s) => s.kpis);
  const text = live?.(id, kpis);
  if (!text) return null;
  return (
    <p className="mt-3 rounded-xl bg-city/10 px-3 py-2 text-[13px] leading-snug text-ink">
      <span className="mr-1.5 font-mono text-[10px] tracking-wide text-city uppercase">Right now</span>
      {text}
    </p>
  );
}

function DetailPanel() {
  const selected = useCity((s) => s.selected);
  const mode = useCity((s) => s.mode);
  const lessonOpen = useCity((s) => s.lesson);
  const d = useCity((s) => s.meta.districts.find((x) => x.id === s.selected));
  const read = useCity((s) => (selected ? s.progress.read.includes(selected) : false));
  const total = useCity((s) => s.meta.districts.length);
  const lesson = useLesson(selected);
  const api = useCityApi();
  if (mode !== 'explore' || lessonOpen || !selected) return null;
  if (!d) return <InspectPanel id={selected} />;
  return (
    <section className="pointer-events-auto city-glass tg-sheet-up w-[min(22rem,calc(100vw-1.5rem))] rounded-2xl p-3.5 md:p-4" aria-label={`${d.name} details`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] tracking-wide text-city uppercase">District {d.order} of {total}</p>
          <h2 className="font-display text-xl leading-tight font-medium text-ink">{d.name}</h2>
          <p className="text-[13px] text-ink-muted">{d.landmark}</p>
        </div>
        <GlassButton label="Close" onClick={() => api.getState().select(null, false)}><X className="size-4" /></GlassButton>
      </div>
      <p className="mt-3 hidden text-[13px] text-ink-muted md:block">{d.purpose}</p>
      <LiveLine id={d.id} />
      {lesson ? <p className="mt-2 text-[14px] leading-snug font-medium text-ink">{lesson.summary.idea}</p> : null}
      <div className="mt-4 flex items-center gap-3">
        <button type="button" onClick={() => api.getState().openLesson(d.id)} className="inline-flex items-center gap-2 rounded-xl bg-city px-3.5 py-2 text-[13px] font-medium text-canvas hover:opacity-90">
          <BookOpen className="size-4" /> {read ? 'Read again' : 'Read the lesson'}
        </button>
        {lesson ? <span className="text-[12px] text-ink-muted">{lesson.summary.minutes} min</span> : null}
        {read ? <span className="inline-flex items-center gap-1 text-[12px] text-ok"><Check className="size-3.5" /> Read</span> : null}
      </div>
      <div className="mt-4 hidden border-t border-hairline pt-3 md:block">
        <p className="mb-1 text-[11px] font-medium tracking-wide text-ink-faint uppercase">In the notes</p>
        <NoteLinks id={d.id} />
      </div>
    </section>
  );
}

function DistrictList() {
  const open = useCity((s) => s.listOpen);
  const order = useCity((s) => s.meta.order);
  const districts = useCity((s) => s.meta.districts);
  const read = useCity((s) => s.progress.read);
  const selected = useCity((s) => s.selected);
  const api = useCityApi();
  if (!open) return null;
  return (
    <nav className="pointer-events-auto city-glass tg-fade-in flex max-h-full w-[min(20rem,calc(100vw-1.5rem))] flex-col rounded-2xl" aria-label="Districts">
      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        <h2 className="text-[13px] font-medium text-ink">Districts, {order}</h2>
        <GlassButton label="Close districts" onClick={() => api.getState().setListOpen(false)}><X className="size-4" /></GlassButton>
      </div>
      <ol className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {districts.map((d) => {
          const done = read.includes(d.id);
          return (
            <li key={d.id}>
              <button
                type="button"
                onClick={() => api.getState().select(d.id)}
                onDoubleClick={() => api.getState().openLesson(d.id)}
                onMouseEnter={() => api.getState().hover(d.id)}
                onMouseLeave={() => api.getState().hover(null)}
                className={cn('flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-surface-sunken', selected === d.id && 'bg-surface-sunken')}
              >
                <span className={cn('inline-flex size-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] tabular', done ? 'bg-city text-canvas' : 'border border-hairline-strong text-ink-muted')}>
                  {done ? <Check className="size-3.5" /> : d.order}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] text-ink">{d.name}</span>
                  <span className="block truncate text-[11px] text-ink-muted">{d.purpose}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function TourCard() {
  const mode = useCity((s) => s.mode);
  const index = useCity((s) => s.tourIndex);
  const tour = useCity((s) => s.meta.tour);
  const kpis = useCity((s) => s.kpis);
  const api = useCityApi();
  if (mode !== 'tour' || index < 0) return null;
  const stop = tour[index];
  const last = index === tour.length - 1;
  return (
    <section className="pointer-events-auto city-glass tg-sheet-up w-[min(36rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl" aria-live="polite" aria-label="Guided tour">
      <div className="h-1 bg-surface-sunken" aria-hidden>
        <div className="h-full bg-city transition-[width] duration-500" style={{ width: `${((index + 1) / tour.length) * 100}%` }} />
      </div>
      <div className="p-3 md:p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="font-mono text-[11px] tracking-wide text-city uppercase">Stop {index + 1} of {tour.length}</p>
          <GlassButton label="Leave the tour (Esc)" onClick={() => api.getState().endTour()}><X className="size-4" /></GlassButton>
        </div>
        <h2 className="font-display text-lg leading-tight font-medium text-ink md:text-xl">{stop.title}</h2>
        <p className="mt-1 max-h-[30dvh] touch-pan-y overflow-y-auto text-[13px] leading-snug text-ink-muted md:mt-1.5 md:max-h-none md:text-[14px] md:leading-relaxed">{stop.caption(kpis)}</p>
        <div className="mt-2.5 flex flex-wrap items-center gap-2 md:mt-3">
          <button type="button" disabled={index === 0} onClick={() => api.getState().goStop(index - 1)} className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[13px] text-ink-muted hover:bg-surface-sunken hover:text-ink disabled:opacity-40">
            <ChevronLeft className="size-4" /> Back
          </button>
          <button type="button" onClick={() => (last ? api.getState().endTour() : api.getState().goStop(index + 1))} className="inline-flex items-center gap-1 rounded-xl bg-city px-3.5 py-1.5 text-[13px] font-medium text-canvas hover:opacity-90">
            {last ? 'Finish' : 'Next'} <ChevronRight className="size-4" />
          </button>
          {stop.districtId ? (
            <button type="button" onClick={() => api.getState().openLesson(stop.districtId!)} className="ml-auto inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-[13px] text-ink hover:bg-surface-sunken">
              <BookOpen className="size-4" /> <span className="sm:hidden">Lesson</span><span className="hidden sm:inline">Read the lesson</span>
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** Cinematic: letterbox bars, a title card with the live numbers, and a slow drift between the city's hero shots. */
function CinemaTitle() {
  const mode = useCity((s) => s.mode);
  const meta = useCity((s) => s.meta);
  const kpis = useCity((s) => s.kpis);
  const periodLabel = useCity((s) => s.periodLabel);
  const reduced = useCity((s) => s.reducedMotion);
  const api = useCityApi();
  const on = mode === 'cinematic';
  useEffect(() => {
    const shots = meta.cinema;
    if (!on || reduced || !shots?.length) return;
    let i = 0;
    const id = window.setInterval(() => {
      api.getState().cam({ kind: 'shot', shot: shots[i % shots.length], dur: 6 });
      i += 1;
    }, 11000);
    return () => window.clearInterval(id);
  }, [on, reduced, meta.cinema, api]);
  return (
    <>
      <div className="city-letterbox pointer-events-none absolute inset-0 z-[6]" data-on={on} aria-hidden />
      {on ? (
        <div className="city-glass pointer-events-none absolute left-4 z-[7] max-w-[calc(100vw-2rem)] rounded-2xl px-4 py-3 tg-fade-in sm:left-6" style={{ bottom: 'calc(8vh + 1rem)' }}>
          <p className="font-mono text-[11px] tracking-[0.18em] text-city uppercase">{periodLabel ?? 'The Lab'}</p>
          <p className="font-display text-3xl font-medium text-ink drop-shadow-sm sm:text-4xl">{meta.name}</p>
          {meta.kpis.length ? (
            <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 font-mono text-[12px] text-ink tabular">
              {meta.kpis.map((d) => (
                <span key={d.key}>
                  <span className="text-ink-muted">{d.label}</span> {d.format(kpis[d.key] ?? 0)}
                </span>
              ))}
            </p>
          ) : null}
          <p className="mt-1 text-[13px] text-ink-muted">Press C or Esc to return</p>
        </div>
      ) : null}
    </>
  );
}

function HelpDialog() {
  const open = useCity((s) => s.helpOpen);
  const api = useCityApi();
  if (!open) return null;
  const rows: [string, string][] = [
    ['T', 'Guided tour'],
    ['← → / Space', 'Previous and next stop'],
    ['C', 'Cinematic mode'],
    ['F', 'Full screen'],
    ['Esc', 'Close or leave a mode'],
    ['?', 'This list'],
    ['Drag / one finger', 'Pan the city'],
    ['Right-drag / twist', 'Rotate (twist two fingers on a phone)'],
    ['Scroll / pinch', 'Zoom'],
    ['Tap', 'Pick a district'],
  ];
  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-ink/20 p-4 tg-fade-in" onClick={() => api.getState().setHelpOpen(false)}>
      <div role="dialog" aria-modal="true" aria-label="Shortcuts and gestures" className="city-glass w-full max-w-sm rounded-2xl p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-display text-lg font-medium text-ink">Shortcuts</h2>
          <GlassButton label="Close" onClick={() => api.getState().setHelpOpen(false)}><X className="size-4" /></GlassButton>
        </div>
        <dl className="space-y-2">
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-4 text-[13px]">
              <dt><Kbd>{k}</Kbd></dt>
              <dd className="text-ink-muted">{v}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}

function Completion() {
  const done = useCity((s) => s.justCompleted);
  const name = useCity((s) => s.meta.name);
  const api = useCityApi();
  if (!done) return null;
  return (
    <div role="status" className="pointer-events-auto city-glass tg-sheet-up flex max-w-md items-start gap-3 rounded-2xl p-4">
      <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-city text-canvas"><Check className="size-4" /></span>
      <div>
        <p className="font-display text-lg leading-tight font-medium text-ink">Every district is lit.</p>
        <p className="mt-1 text-[13px] text-ink-muted">You have walked the whole of {name}. It stays lit on this device.</p>
      </div>
      <GlassButton label="Close" onClick={() => api.getState().dismissComplete()}><X className="size-4" /></GlassButton>
    </div>
  );
}

/** Keyboard shortcuts for the 3D view. Ignored while typing in a field. */
export function useShortcuts() {
  const api = useCityApi();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const s = api.getState();
      if (s.view !== '3d') return;
      const k = e.key;
      if (k === 'Escape') {
        if (s.helpOpen) s.setHelpOpen(false);
        else if (s.lesson) s.openLesson(null);
        else if (s.mode === 'tour') s.endTour();
        else if (s.mode === 'cinematic') s.setMode('explore');
        else if (s.listOpen) s.setListOpen(false);
        else if (s.selected) s.select(null, false);
        return;
      }
      if (s.lesson) return;
      if (k === '?') s.setHelpOpen(!s.helpOpen);
      else if (k === 't' || k === 'T') {
        if (s.mode === 'tour') s.endTour();
        else s.startTour(0);
      }
      else if (k === 'c' || k === 'C') s.setMode(s.mode === 'cinematic' ? 'explore' : 'cinematic');
      else if (k === 'f' || k === 'F') toggleFullscreen();
      else if (s.mode === 'tour' && (k === 'ArrowRight' || k === ' ')) {
        e.preventDefault();
        if (s.tourIndex >= s.meta.tour.length - 1) s.endTour();
        else s.goStop(s.tourIndex + 1);
      } else if (s.mode === 'tour' && k === 'ArrowLeft') {
        e.preventDefault();
        s.goStop(s.tourIndex - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [api]);
}

export function Hud() {
  useShortcuts();
  return (
    <>
      <div className="city-hud pointer-events-none absolute inset-0 z-10 flex flex-col">
        <div className="flex items-start justify-between gap-3">
          <TopBar />
          <KpiStrip />
        </div>
        <KpiRow />
        <div className="mt-2 flex min-h-0 flex-1 items-start justify-between gap-3 md:mt-3">
          <div className="flex h-full min-h-0 flex-col gap-3"><DistrictList /></div>
          <CameraRail />
        </div>
        <div className="mt-2 flex flex-wrap-reverse items-end justify-between gap-2 md:mt-3 md:flex-wrap md:gap-3">
          <TimeDock />
          <div className="flex flex-col items-end gap-3">
            <Completion />
            <DetailPanel />
          </div>
        </div>
        <div className="city-tour-slot pointer-events-none absolute inset-x-0 flex justify-center px-3">
          <TourCard />
        </div>
      </div>
      <CinemaTitle />
      <HelpDialog />
    </>
  );
}

/** The 2D overlay of district pins, positioned by the scene's label projector. */
export function Labels() {
  const districts = useCity((s) => s.meta.districts);
  const read = useCity((s) => s.progress.read);
  const api = useCityApi();
  return (
    <div className="city-labels pointer-events-none absolute inset-0 z-[5] overflow-hidden transition-opacity" aria-hidden>
      {districts.map((d) => (
        <button
          key={d.id}
          type="button"
          tabIndex={-1}
          ref={(el) => {
            const labels = api.getState().runtime.labels;
            if (el) labels.set(d.id, el);
            else labels.delete(d.id);
          }}
          onClick={() => api.getState().select(d.id)}
          onMouseEnter={() => api.getState().hover(d.id)}
          onMouseLeave={() => api.getState().hover(null)}
          data-nw={Math.round(32 + d.name.length * 6.9 + (read.includes(d.id) ? 18 : 0))}
          className="city-label pointer-events-auto flex items-center rounded-full city-glass py-0.5 pr-1 pl-0.5 text-[12px] font-medium text-ink"
          style={{ visibility: 'hidden' }}
        >
          <span className="city-label-num inline-flex size-5 items-center justify-center rounded-full bg-surface-sunken font-mono text-[10px] text-ink-muted tabular">{d.order}</span>
          <span className="city-label-name pr-1.5">{d.name}</span>
          {read.includes(d.id) ? <Check aria-label="read" className="city-label-check mr-1 size-3.5 shrink-0 text-gold" strokeWidth={3} /> : null}
        </button>
      ))}
    </div>
  );
}

