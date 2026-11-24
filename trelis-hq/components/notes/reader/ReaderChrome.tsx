'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ListTree, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TocHeading {
  id: string;
  text: string;
  /** 2 for sections, 3 for sub-sections (read from the rendered article). */
  level?: number;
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

/** Headings as rendered (h2 and h3 with their real ids), read from the article once it is on screen. */
function readDomHeadings(root: HTMLElement | null): TocHeading[] {
  if (!root) return [];
  return Array.from(root.querySelectorAll<HTMLElement>('article h2[id], article h3[id]')).map((el) => {
    const copy = el.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('.heading-anchor').forEach((a) => a.remove());
    return { id: el.id, text: (copy.textContent ?? '').trim(), level: el.tagName === 'H3' ? 3 : 2 };
  });
}

/** The h2 that owns each heading (an h3 belongs to the h2 above it). */
function sectionOf(headings: TocHeading[]): Record<string, string> {
  const owner: Record<string, string> = {};
  let current = '';
  for (const h of headings) {
    if ((h.level ?? 2) === 2) current = h.id;
    owner[h.id] = current || h.id;
  }
  return owner;
}

function TocList({ headings, activeId, onPick, large }: { headings: TocHeading[]; activeId: string; onPick: (id: string) => void; large?: boolean }) {
  const listRef = useRef<HTMLOListElement>(null);
  const owner = sectionOf(headings);
  const openSection = owner[activeId] ?? '';
  const first = useRef(true);

  // Keep the active item in view inside the list's own scroll box (never scrolls the page).
  useEffect(() => {
    const list = listRef.current;
    const box = list?.closest<HTMLElement>('[data-toc-scroll]');
    const item = list?.querySelector<HTMLElement>('[aria-current="location"]');
    if (!box || !item) return;
    const top = item.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
    const bottom = top + item.offsetHeight;
    if (top < box.scrollTop + 24 || bottom > box.scrollTop + box.clientHeight - 24) {
      box.scrollTo({ top: Math.max(0, top - box.clientHeight / 3), behavior: first.current ? 'auto' : 'smooth' });
    }
    first.current = false;
  }, [activeId]);

  return (
    <ol ref={listRef} className="flex flex-col">
      {headings.map((h) => {
        const sub = (h.level ?? 2) === 3;
        // h3s show only under the section being read, so the list stays short and readable.
        if (sub && owner[h.id] !== openSection) return null;
        const active = h.id === activeId;
        const inSection = !sub && h.id === openSection && !active;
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
                'relative block border-l leading-snug transition-colors',
                sub ? 'pl-7' : 'pl-4',
                sub ? (large ? 'py-2 text-[14px]' : 'py-1 text-[12.5px]') : large ? 'py-2.5 text-[15px]' : 'py-1.5 text-[13px]',
                active
                  ? 'border-gold-mark font-medium text-ink'
                  : inSection
                    ? 'border-hairline-strong text-ink'
                    : 'border-hairline text-ink-muted hover:border-hairline-strong hover:text-ink',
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

export function ReaderChrome({ slug, title, headings: serverHeadings, children }: { slug: string; title: string; headings: TocHeading[]; children: React.ReactNode }) {
  const barRef = useRef<HTMLDivElement>(null);
  const mobileBarRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [headings, setHeadings] = useState<TocHeading[]>(serverHeadings);
  const [activeId, setActiveId] = useState('');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [resume, setResume] = useState<Saved | null>(null);
  const [toast, setToast] = useState('');
  const activeRef = useRef('');
  const hasToc = serverHeadings.length >= 2;

  // Pick up h3s (and their exact rendered ids) from the article.
  useEffect(() => {
    const found = readDomHeadings(contentRef.current);
    if (found.length >= serverHeadings.length) setHeadings(found);
  }, [serverHeadings]);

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

  // Current section: the last heading that has passed under the header (works scrolling up or down).
  useEffect(() => {
    if (!hasToc) return;
    const els = headings.map((h) => document.getElementById(h.id)).filter((el): el is HTMLElement => !!el);
    if (!els.length) return;
    let frame = 0;
    const update = () => {
      const line = headerOffset() + 16;
      let current = els[0].id;
      for (const el of els) {
        if (el.getBoundingClientRect().top <= line) current = el.id;
        else break;
      }
      if (current !== activeRef.current) {
        activeRef.current = current;
        setActiveId(current);
      }
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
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
        </div>
        <div aria-hidden className="absolute inset-x-0 -bottom-px h-[2px]">
          <div ref={mobileBarRef} className="h-full origin-left scale-x-0 bg-gold-mark" />
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-12 xl:grid-cols-[15rem_minmax(0,1fr)] xl:gap-16">
        {hasToc ? (
          <aside aria-label="Contents" className="hidden pt-16 lg:block">
            {/* Sticky under the header, as tall as the window, with its own scroll. */}
            <div
              data-toc-scroll
              className="no-scrollbar sticky top-[calc(var(--header-height)+1.25rem)] max-h-[calc(100dvh-var(--header-height)-2.5rem)] overflow-y-auto overscroll-contain pb-8"
            >
              <p className="mb-3 pl-4 text-[12px] font-medium tracking-[0.08em] text-ink-faint uppercase">Contents</p>
              <TocList headings={headings} activeId={activeId} onPick={pick} />
            </div>
          </aside>
        ) : (
          <div className="hidden lg:block" />
        )}
        <div ref={contentRef} className="min-w-0">{children}</div>
      </div>

      {/* Phones: a small floating Contents button opens the list as a sheet. */}
      {hasToc && !sheetOpen && !resume ? (
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-haspopup="dialog"
          aria-label={activeLabel ? `Contents, now reading ${activeLabel}` : 'Contents'}
          className="tg-fade-up fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-50 inline-flex h-11 items-center gap-2 rounded-full border border-hairline-strong bg-surface-raised/95 pr-4 pl-3.5 text-[14px] font-medium text-ink shadow-float backdrop-blur-md lg:hidden"
        >
          <ListTree aria-hidden className="size-4 text-gold" />
          Contents
        </button>
      ) : null}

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
            <nav data-toc-scroll className="overflow-y-auto overscroll-contain px-5 pb-6">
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
