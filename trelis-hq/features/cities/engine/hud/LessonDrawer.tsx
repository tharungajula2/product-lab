'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Clock, Info, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCity, useCityApi } from '../store';
import { useLesson } from '../lessons';
import { GlassButton } from './bits';

// The lesson drawer: opens from a district, a tour stop, the 2D map or the list. Renders the
// server-rendered lesson in the notes typography; opening it marks the district read.

export function LessonDrawer() {
  const id = useCity((s) => s.lesson);
  const districts = useCity((s) => s.meta.districts);
  const api = useCityApi();
  const lesson = useLesson(id);
  const [tab, setTab] = useState<'surface' | 'deeper'>('surface');
  const [shownId, setShownId] = useState(id);
  const scroller = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // A new lesson always opens on its surface layer, at the top.
  if (shownId !== id) {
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

  return (
    <div className="pointer-events-auto fixed inset-0 z-[60] flex justify-end">
      <button type="button" aria-label="Close lesson" className="absolute inset-0 cursor-default bg-ink/10 tg-fade-in" onClick={() => api.getState().openLesson(null)} />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="lesson-title"
        className="relative flex h-full w-full max-w-[44rem] flex-col border-l border-hairline bg-surface-raised shadow-float tg-sheet-up sm:w-[92%]"
      >
        <header className="border-b border-hairline px-5 pt-4 pb-3 sm:px-7">
          <div className="flex items-center justify-between gap-3">
            <p className="font-mono text-[11px] tracking-wide text-city uppercase">District {d.order} of {districts.length} · {d.landmark}</p>
            <GlassButton ref={closeRef} label="Close lesson (Esc)" onClick={() => api.getState().openLesson(null)}><X className="size-4" /></GlassButton>
          </div>
          <h2 id="lesson-title" className="font-display text-2xl leading-tight font-medium text-ink sm:text-[1.75rem]">{d.name}</h2>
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
          {hasDeeper ? (
            <div className="mt-3 inline-flex rounded-xl bg-surface-sunken p-0.5" role="tablist" aria-label="Lesson layer">
              {(['surface', 'deeper'] as const).map((t) => (
                <button
                  key={t}
                  role="tab"
                  type="button"
                  aria-selected={tab === t}
                  onClick={() => setTab(t)}
                  className={cn('rounded-lg px-3 py-1 text-[13px]', tab === t ? 'bg-surface-raised text-ink shadow-soft' : 'text-ink-muted hover:text-ink')}
                >
                  {t === 'surface' ? 'The surface' : 'Go deeper'}
                </button>
              ))}
            </div>
          ) : null}
        </header>
        <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">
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
        <footer className="flex items-center justify-between gap-3 border-t border-hairline px-4 py-2.5 sm:px-6">
          {prev ? (
            <button type="button" onClick={() => api.getState().openLesson(prev.id)} className="inline-flex min-w-0 items-center gap-1 rounded-xl px-2 py-1.5 text-[13px] text-ink-muted hover:bg-surface-sunken hover:text-ink">
              <ChevronLeft className="size-4 shrink-0" /> <span className="truncate">{prev.name}</span>
            </button>
          ) : <span />}
          {next ? (
            <button type="button" onClick={() => api.getState().openLesson(next.id)} className="inline-flex min-w-0 items-center gap-1 rounded-xl px-2 py-1.5 text-[13px] text-ink hover:bg-surface-sunken">
              <span className="truncate">{next.name}</span> <ChevronRight className="size-4 shrink-0" />
            </button>
          ) : <span />}
        </footer>
      </aside>
    </div>
  );
}
