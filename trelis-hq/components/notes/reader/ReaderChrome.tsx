'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ListTree, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TocHeading {
  id: string;
  text: string;
}

interface Saved {
  y: number;
  id: string;
}

// Desktop: the header. Phones: the header (when it slides back) plus the slim reader bar.
const headerOffset = () => (window.matchMedia('(max-width: 1023px)').matches ? 112 : 80);
const storageKey = (slug: string) => `tg-read:${slug}`;

function readSaved(slug: string): Saved | null {
  try {
    const raw = window.localStorage.getItem(storageKey(slug));
    if (!raw) return null;
    const v = JSON.parse(raw) as Saved;
    return typeof v?.y === 'number' ? v : null;
  } catch {
    return null;
  }
}

function writeSaved(slug: string, value: Saved | null) {
  try {
    if (value) window.localStorage.setItem(storageKey(slug), JSON.stringify(value));
    else window.localStorage.removeItem(storageKey(slug));
  } catch {
    /* private mode or storage blocked: reading still works, it just won't remember */
  }
}

function scrollFraction() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  return max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
}

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - headerOffset(), behavior: 'smooth' });
}

function TocList({ headings, activeId, onPick, large }: { headings: TocHeading[]; activeId: string; onPick: (id: string) => void; large?: boolean }) {
  return (
    <ol className="flex flex-col">
      {headings.map((h) => {
        const active = h.id === activeId;
        return (
          <li key={h.id}>
            <a
              href={`#${h.id}`}
              aria-current={active ? 'location' : undefined}
              onClick={(e) => {
                e.preventDefault();
                onPick(h.id);
              }}
              className={cn(
                'relative block border-l py-1.5 pl-4 leading-snug transition-colors',
                large ? 'py-2.5 text-[15px]' : 'text-[13px]',
                active ? 'border-gold-mark font-medium text-ink' : 'border-hairline text-ink-muted hover:border-hairline-strong hover:text-ink',
              )}
            >
              {h.text}
            </a>
          </li>
        );
      })}
    </ol>
  );
}

export function ReaderChrome({ slug, title, headings, children }: { slug: string; title: string; headings: TocHeading[]; children: React.ReactNode }) {
  const barRef = useRef<HTMLDivElement>(null);
  const mobileBarRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [resume, setResume] = useState<Saved | null>(null);
  const [toast, setToast] = useState('');
  const activeRef = useRef('');
  const hasToc = headings.length >= 2;

  // Progress bar (direct style writes, no re-render per frame) + remembered position.
  useEffect(() => {
    let frame = 0;
    let lastSave = 0;
    const save = () => {
      const y = scrollFraction();
      writeSaved(slug, y > 0.02 && y < 0.98 ? { y, id: activeRef.current } : null);
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const t = `scaleX(${scrollFraction()})`;
        if (barRef.current) barRef.current.style.transform = t;
        if (mobileBarRef.current) mobileBarRef.current.style.transform = t;
        const now = Date.now();
        if (now - lastSave > 800) {
          lastSave = now;
          save();
        }
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pagehide', save);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pagehide', save);
    };
  }, [slug]);

  // "Continue reading" prompt: only when arriving at the top, without a #section in the URL.
  useEffect(() => {
    const saved = readSaved(slug);
    if (!saved || window.location.hash || window.scrollY > 120) return;
    const t = window.setTimeout(() => setResume(saved), 400);
    return () => window.clearTimeout(t);
  }, [slug]);

  // Active section for the contents list.
  useEffect(() => {
    if (!hasToc) return;
    const els = headings.map((h) => document.getElementById(h.id)).filter((el): el is HTMLElement => !!el);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            activeRef.current = entry.target.id;
            setActiveId(entry.target.id);
          }
        }
      },
      { rootMargin: '-72px 0px -70% 0px' },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [headings, hasToc]);

  // Heading anchors: copy the section link.
  useEffect(() => {
    const onClick = async (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>('a.heading-anchor');
      if (!anchor) return;
      e.preventDefault();
      const id = anchor.getAttribute('href')?.slice(1) ?? '';
      const url = `${window.location.origin}${window.location.pathname}#${id}`;
      history.replaceState(null, '', `#${id}`);
      scrollToId(id);
      try {
        await navigator.clipboard.writeText(url);
        setToast('Link copied');
      } catch {
        setToast('Link in the address bar');
      }
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(''), 1800);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!sheetOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSheetOpen(false);
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [sheetOpen]);

  const pick = useCallback((id: string) => {
    setSheetOpen(false);
    history.replaceState(null, '', `#${id}`);
    // Let the sheet close (and body scroll unlock) before scrolling.
    requestAnimationFrame(() => scrollToId(id));
  }, []);

  const continueReading = () => {
    if (!resume) return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    window.scrollTo({ top: resume.y * max, behavior: 'smooth' });
    setResume(null);
  };

  const resumeLabel = resume ? headings.find((h) => h.id === resume.id)?.text : undefined;
  const activeLabel = headings.find((h) => h.id === activeId)?.text;

  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[60] hidden h-[2px] lg:block">
        <div ref={barRef} className="h-full origin-left scale-x-0 bg-gold-mark" />
      </div>

      {/* Phones: one slim bar (title, progress line, contents). It rides under the header and moves up when the header hides. */}
      <div className="reader-bar sticky z-40 border-b border-hairline bg-canvas/92 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex h-11 w-full max-w-6xl items-center gap-2 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="min-w-0 flex-1 truncate text-left font-display text-[15px] font-medium text-ink"
            title="Back to the top"
          >
            {title}
          </button>
          {hasToc ? (
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-haspopup="dialog"
              aria-label={activeLabel ? `Contents, now reading ${activeLabel}` : 'Contents'}
              className="-mr-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface-sunken hover:text-ink"
            >
              <ListTree aria-hidden className="size-5 text-gold" />
            </button>
          ) : null}
        </div>
        <div aria-hidden className="absolute inset-x-0 -bottom-px h-[2px]">
          <div ref={mobileBarRef} className="h-full origin-left scale-x-0 bg-gold-mark" />
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-12 xl:grid-cols-[15rem_minmax(0,1fr)] xl:gap-16">
        {hasToc ? (
          <aside aria-label="Contents" className="hidden lg:block">
            <div className="no-scrollbar sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto pt-16 pb-8">
              <p className="mb-3 pl-4 text-[12px] font-medium tracking-[0.08em] text-ink-faint uppercase">Contents</p>
              <TocList headings={headings} activeId={activeId} onPick={pick} />
            </div>
          </aside>
        ) : (
          <div className="hidden lg:block" />
        )}
        <div className="min-w-0">{children}</div>
      </div>

      {sheetOpen ? (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="Contents">
          <button type="button" aria-label="Close contents" className="tg-fade-in absolute inset-0 bg-ink/30" onClick={() => setSheetOpen(false)} />
          <div className="tg-sheet-up absolute inset-x-0 bottom-0 flex max-h-[78dvh] flex-col rounded-t-3xl border-t border-hairline bg-canvas pb-[env(safe-area-inset-bottom)] shadow-float">
            <div className="flex items-center justify-between px-5 pt-4 pb-2">
              <p className="text-[12px] font-medium tracking-[0.08em] text-ink-faint uppercase">Contents</p>
              <button type="button" onClick={() => setSheetOpen(false)} aria-label="Close contents" className="-mr-2 inline-flex size-10 items-center justify-center rounded-full text-ink-muted hover:bg-surface-sunken">
                <X aria-hidden className="size-5" />
              </button>
            </div>
            <nav className="overflow-y-auto px-5 pb-6">
              <TocList headings={headings} activeId={activeId} onPick={pick} large />
            </nav>
          </div>
        </div>
      ) : null}

      {resume ? (
        <div role="status" className="tg-fade-up fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl border border-hairline-strong bg-surface-raised p-3 pl-4 shadow-float lg:bottom-6">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-ink">Continue where you left off?</p>
            <p className="truncate text-[13px] text-ink-muted">{resumeLabel ?? `${Math.round(resume.y * 100)}% through`}</p>
          </div>
          <button type="button" onClick={continueReading} className="shrink-0 rounded-full bg-ink px-3.5 py-2 text-sm font-medium text-canvas hover:opacity-90">
            Continue
          </button>
          <button type="button" onClick={() => setResume(null)} aria-label="Dismiss" className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface-sunken">
            <X aria-hidden className="size-4" />
          </button>
        </div>
      ) : null}

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-16 z-[60] flex justify-center">
        {toast ? <span className="tg-fade-up rounded-full bg-ink px-3.5 py-1.5 text-[13px] font-medium text-canvas shadow-float">{toast}</span> : null}
      </div>
    </>
  );
}
