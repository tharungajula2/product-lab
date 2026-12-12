import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import type { DocumentMeta } from '@/lib/notes/markdown';
import { SUBJECT_MAP } from '@/lib/notes/subjects';
import { formatDate, minutesLabel } from '@/lib/notes/library';
import { cn } from '@/lib/utils';
import { SUBJECT_ACCENT } from './subject-style';
import { NoteMotif } from './NoteMotif';

export function NoteMeta({ doc, className }: { doc: DocumentMeta; className?: string }) {
  return (
    <p className={cn('flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-faint tabular', className)}>
      <span>{minutesLabel(doc.readTime)}</span>
      {doc.updated ? (
        <>
          <span aria-hidden>·</span>
          <span>Updated {formatDate(doc.updated)}</span>
        </>
      ) : null}
      {doc.verified !== 'verified' ? (
        <>
          <span aria-hidden>·</span>
          <span title="Written carefully, not yet independently checked">Unverified</span>
        </>
      ) : null}
    </p>
  );
}

export function SubjectLabel({ doc }: { doc: DocumentMeta }) {
  return (
    <span className="inline-flex items-center gap-2 text-[12px] font-medium tracking-[0.08em] text-ink-muted uppercase">
      <span aria-hidden className={cn('size-1.5 rounded-full', SUBJECT_ACCENT[doc.subject].dot)} />
      {SUBJECT_MAP[doc.subject].name}
    </span>
  );
}

/** A note in a grid or list. */
export function NoteCard({ doc }: { doc: DocumentMeta }) {
  return (
    <Link
      href={`/notes/${doc.slug}`}
      className="group relative flex h-full flex-col gap-3 rounded-2xl border border-hairline bg-surface-raised p-5 shadow-soft transition-[border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-hairline-strong sm:p-6"
    >
      <div className="flex items-center justify-between gap-3">
        <SubjectLabel doc={doc} />
        <ArrowUpRight aria-hidden className="size-4 text-ink-faint transition-colors group-hover:text-gold" />
      </div>
      <h3 className="font-display text-[1.375rem] leading-tight font-medium tracking-[-0.01em] text-ink">{doc.title}</h3>
      <p className="line-clamp-3 text-[15px] leading-relaxed text-ink-muted">{doc.description}</p>
      <NoteMeta doc={doc} className="mt-auto pt-2" />
    </Link>
  );
}

/** The lead note of a subject: wide, with a drawn motif. */
export function FeaturedNoteCard({ doc, eyebrow = 'Featured cheatsheet' }: { doc: DocumentMeta; eyebrow?: string }) {
  return (
    <Link
      href={`/notes/${doc.slug}`}
      className="group relative grid overflow-hidden rounded-3xl border border-hairline bg-surface-raised shadow-soft transition-colors duration-200 hover:border-hairline-strong md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]"
    >
      <div className="flex flex-col gap-4 p-6 sm:p-8 md:p-10">
        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full border border-hairline px-2.5 py-0.5 text-[12px] font-medium text-ink-muted">{eyebrow}</span>
          <SubjectLabel doc={doc} />
        </div>
        <h3 className="font-display text-[clamp(1.75rem,1.3rem+1.6vw,2.5rem)] leading-[1.08] font-medium tracking-[-0.015em] text-ink">
          {doc.title}
        </h3>
        <p className="max-w-[60ch] text-[16px] leading-relaxed text-ink-muted">{doc.description}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-4">
          <NoteMeta doc={doc} />
          <span className="inline-flex items-center gap-1.5 text-sm font-medium text-ink">
            Start reading
            <ArrowUpRight aria-hidden className="size-4 text-gold transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>
      </div>
      <div className="relative hidden min-h-[16rem] border-l border-hairline bg-surface-sunken md:block">
        <NoteMotif subject={doc.subject} className="absolute inset-0 size-full" />
      </div>
    </Link>
  );
}
