'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { Check, Clock, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCity, useCityApi } from '../store';
import { useLessons } from '../lessons';

// Read mode, on every device: the districts as one clean ordered reading path.
// A district is marked read when you reach the end of its surface layer.

function EndSentinel({ id }: { id: string }) {
  const api = useCityApi();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        api.getState().markRead(id);
        io.disconnect();
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [api, id]);
  return <div ref={ref} aria-hidden className="h-px" />;
}

export function ReadMode() {
  const meta = useCity((s) => s.meta);
  const read = useCity((s) => s.progress.read);
  const lessons = useLessons();
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-24 sm:px-6 lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-12">
      <nav aria-label="Districts" className="hidden lg:block">
        <ol className="sticky top-24 space-y-0.5">
          {meta.districts.map((d) => (
            <li key={d.id}>
              <a href={`#district-${d.id}`} className="flex items-center gap-2 rounded-lg px-2 py-1 text-[13px] text-ink-muted hover:bg-surface-sunken hover:text-ink">
                <span className={cn('inline-flex size-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] tabular', read.includes(d.id) ? 'bg-city text-canvas' : 'border border-hairline-strong')}>
                  {read.includes(d.id) ? <Check className="size-3" /> : d.order}
                </span>
                <span className="truncate">{d.name}</span>
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="min-w-0">
        <p className="max-w-[68ch] text-lede text-ink-muted">{meta.story}</p>
        {meta.districts.map((d) => {
          const l = lessons[d.id];
          return (
            <article key={d.id} id={`district-${d.id}`} className="scroll-mt-24 border-t border-hairline pt-10 mt-12">
              <p className="font-mono text-[11px] tracking-wide text-city uppercase">District {d.order} of {meta.districts.length} · {d.landmark}</p>
              <h2 className="mt-1 font-display text-title font-medium text-ink">{d.name}</h2>
              <p className="mt-1 text-[14px] text-ink-muted">{d.purpose}</p>
              {l ? (
                <>
                  <p className="mt-4 max-w-[68ch] border-l-2 border-city pl-3 text-lede leading-snug font-medium text-ink">{l.summary.idea}</p>
                  <div className="mt-3 flex flex-wrap gap-x-4 text-[12px] text-ink-muted">
                    <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden />{l.summary.minutes} min</span>
                    {!l.summary.verified ? <span className="inline-flex items-center gap-1 text-warn"><Info className="size-3.5" aria-hidden />Not yet verified line by line</span> : null}
                  </div>
                  <div className="prose lesson-prose mt-6">{l.surface}</div>
                  <EndSentinel id={d.id} />
                  {l.deeper ? (
                    <details className="group mt-6 rounded-2xl border border-hairline bg-surface-raised">
                      <summary className="cursor-pointer list-none px-5 py-3 text-[14px] font-medium text-ink marker:hidden">
                        Go deeper <span className="text-ink-muted group-open:hidden">· open</span>
                      </summary>
                      <div className="prose lesson-prose border-t border-hairline px-5 py-4">{l.deeper}</div>
                    </details>
                  ) : null}
                </>
              ) : null}
              {d.noteLinks.length ? (
                <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1">
                  {d.noteLinks.map((n) => (
                    <li key={n.headingId}>
                      <Link href={`/notes/${n.slug}#${n.headingId}`} className="text-[14px] text-ink underline decoration-gold-mark underline-offset-4 hover:text-gold">{n.label}</Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </article>
          );
        })}
      </div>
    </div>
  );
}
