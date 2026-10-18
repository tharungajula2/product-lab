'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Clock, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCity, useCityApi } from '../store';
import { useLesson } from '../lessons';
import { GlassButton } from './bits';

// The lesson drawer: opens from a district, a tour stop, the 2D map or the list. Renders the
// server-rendered lesson in the notes typography; opening it marks the district read.
// Only a slim bar stays pinned (name, layer tabs, close); everything else scrolls with the lesson.
// Desktop: a side panel. Phones: a bottom sheet you drag between peek, half and full.

type Snap = 'peek' | 'half' | 'full';
const SNAP_FRACTION: Record<Snap, number> = { peek: 0.3, half: 0.6, full: 0.94 };
const SNAPS: Snap[] = ['peek', 'half', 'full'];

const PHONE = '(max-width: 767px)';
function subscribePhone(cb: () => void) {
  const mq = window.matchMedia(PHONE);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}
const usePhone = () =>
  useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE).matches,
    () => false,
  );

export function LessonDrawer() {
  const id = useCity((s) => s.lesson);
  const districts = useCity((s) => s.meta.districts);
  const api = useCityApi();
  const lesson = useLesson(id);
  const phone = usePhone();
  const [tab, setTab] = useState<'surface' | 'deeper'>('surface');
  const [snap, setSnap] = useState<Snap>('half');
  const [dragH, setDragH] = useState<number | null>(null);
  const [shownId, setShownId] = useState(id);
  const scroller = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ y: number; h: number; t: number; moved: boolean } | null>(null);

  // A new lesson always opens on its surface layer, at the top; a freshly opened sheet starts at half height.
  if (shownId !== id) {
    if (!shownId) setSnap('half');
    setShownId(id);
    setTab('surface');
  }
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [id, tab]);
  useEffect(() => {
    if (!id) return;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') api.getState().openLesson(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [id, api]);

  const d = districts.find((x) => x.id === id);
  if (!id || !d || !lesson) return null;
  const i = districts.indexOf(d);
  const prev = districts[i - 1];
  const next = districts[i + 1];
  const hasDeeper = lesson.deeper !== null;
  const close = () => api.getState().openLesson(null);

  // Sheet dragging (phones): the pinned bar is the handle.
  const onDown = (e: ReactPointerEvent<HTMLElement>) => {
    if (!phone || (e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, h: SNAP_FRACTION[snap] * window.innerHeight, t: performance.now(), moved: false };
  };
  const onMove = (e: ReactPointerEvent<HTMLElement>) => {
    const g = drag.current;
    if (!g) return;
    const dy = e.clientY - g.y;
    if (Math.abs(dy) > 4) g.moved = true;
    if (g.moved) setDragH(Math.max(64, Math.min(window.innerHeight * SNAP_FRACTION.full, g.h - dy)));
  };
  const onUp = (e: ReactPointerEvent<HTMLElement>) => {
    const g = drag.current;
    drag.current = null;
    if (!g) return;
    if (!g.moved) {
      // A tap on the handle steps the sheet up, and back to half from full.
      setSnap(snap === 'full' ? 'half' : snap === 'half' ? 'full' : 'half');
      setDragH(null);
      return;
    }
    const vh = window.innerHeight;
    const dy = e.clientY - g.y;
    const v = dy / Math.max(1, performance.now() - g.t); // px per ms, positive = downwards
    const h = (g.h - dy) / vh;
    setDragH(null);
    if (h < SNAP_FRACTION.peek * 0.7 || (snap === 'peek' && v > 0.6)) {
      close();
      return;
    }
    if (Math.abs(v) > 0.6) {
      const at = SNAPS.indexOf(snap);
      setSnap(SNAPS[Math.max(0, Math.min(SNAPS.length - 1, at + (v < 0 ? 1 : -1)))]);
      return;
    }
    setSnap(SNAPS.reduce((best, s) => (Math.abs(SNAP_FRACTION[s] - h) < Math.abs(SNAP_FRACTION[best] - h) ? s : best), 'half' as Snap));
  };

  const sheetModal = !phone || snap === 'full';
  const sheetStyle = phone ? { height: dragH ?? `${SNAP_FRACTION[snap] * 100}dvh` } : undefined;

  return (
    <div className={cn('fixed inset-0 z-[60] flex', phone ? 'pointer-events-none items-end' : 'pointer-events-auto justify-end')}>
      {sheetModal ? (
        <button type="button" aria-label="Close lesson" className="pointer-events-auto absolute inset-0 cursor-default bg-ink/10 tg-fade-in" onClick={close} />
      ) : null}
      <aside
        role="dialog"
        aria-modal={sheetModal}
        aria-labelledby="lesson-title"
        style={sheetStyle}
        className={cn(
          'pointer-events-auto relative flex w-full flex-col bg-surface-raised shadow-float tg-sheet-up',
          phone
            ? cn('rounded-t-3xl border-t border-hairline', dragH === null && 'transition-[height] duration-300 ease-out motion-reduce:transition-none')
            : 'h-full max-w-[44rem] border-l border-hairline sm:w-[92%]',
        )}
      >
        {/* The only pinned part: name, layer tabs, close. On phones it is also the drag handle. */}
        <header
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          className={cn('shrink-0 border-b border-hairline px-3 sm:px-5', phone && 'touch-none select-none')}
        >
          {phone ? <div aria-hidden className="mx-auto mt-2 h-1 w-10 rounded-full bg-hairline-strong" /> : null}
          <div className="flex h-12 items-center gap-2">
            <p className="min-w-0 flex-1 truncate font-display text-[15px] font-medium text-ink" aria-hidden>{d.name}</p>
            {hasDeeper ? (
              <div className="inline-flex shrink-0 rounded-xl bg-surface-sunken p-0.5" role="tablist" aria-label="Lesson layer">
                {(['surface', 'deeper'] as const).map((t) => (
                  <button
                    key={t}
                    role="tab"
                    type="button"
                    aria-selected={tab === t}
                    onClick={() => setTab(t)}
                    className={cn('rounded-lg px-2.5 py-1 text-[12px] whitespace-nowrap sm:px-3 sm:text-[13px]', tab === t ? 'bg-surface-raised text-ink shadow-soft' : 'text-ink-muted hover:text-ink')}
                  >
                    {t === 'surface' ? 'The surface' : 'Go deeper'}
                  </button>
                ))}
              </div>
            ) : null}
            <GlassButton ref={closeRef} label="Close lesson (Esc)" onClick={close} className="shrink-0"><X className="size-4" /></GlassButton>
          </div>
        </header>
        <div ref={scroller} className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 pt-4 pb-6 sm:px-7">
          <p className="font-mono text-[11px] tracking-wide text-city uppercase">District {d.order} of {districts.length} · {d.landmark}</p>
          <h2 id="lesson-title" className="mt-1 font-display text-2xl leading-tight font-medium text-ink sm:text-[1.75rem]">{d.name}</h2>
          <p className="mt-2 border-l-2 border-city pl-3 text-[15px] leading-snug font-medium text-ink">{lesson.summary.idea}</p>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-ink-muted">
            <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden />{lesson.summary.minutes} min</span>
            <span>{d.purpose}</span>
            {!lesson.summary.verified ? (
              <span className="inline-flex items-center gap-1 text-warn" title="Not yet checked line by line against primary sources">
                <Info className="size-3.5" aria-hidden /> Not yet verified line by line
              </span>
            ) : null}
          </div>
          <div className="prose lesson-prose" role="tabpanel">
            {tab === 'surface' ? lesson.surface : lesson.deeper}
          </div>
          {d.noteLinks.length ? (
            <div className="mt-10 rounded-2xl border border-hairline bg-surface-sunken p-4">
              <p className="mb-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink"><BookOpen className="size-4 text-city" aria-hidden /> Read the full section</p>
              <ul className="space-y-1.5">
                {d.noteLinks.map((l) => (
                  <li key={l.headingId}>
                    <Link href={`/notes/${l.slug}#${l.headingId}`} className="text-[14px] text-ink underline decoration-gold-mark underline-offset-4 hover:text-gold">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-hairline px-3 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] sm:px-5">
          {prev ? (
            <button type="button" onClick={() => api.getState().openLesson(prev.id)} className="inline-flex min-h-9 min-w-0 items-center gap-1 rounded-lg px-2 text-[12px] text-ink-muted hover:bg-surface-sunken hover:text-ink sm:text-[13px]">
              <ChevronLeft className="size-4 shrink-0" /> <span className="truncate">{prev.name}</span>
            </button>
          ) : <span />}
          {next ? (
            <button type="button" onClick={() => api.getState().openLesson(next.id)} className="inline-flex min-h-9 min-w-0 items-center gap-1 rounded-lg px-2 text-[12px] text-ink hover:bg-surface-sunken sm:text-[13px]">
              <span className="truncate">{next.name}</span> <ChevronRight className="size-4 shrink-0" />
            </button>
          ) : <span />}
        </footer>
      </aside>
    </div>
  );
}
