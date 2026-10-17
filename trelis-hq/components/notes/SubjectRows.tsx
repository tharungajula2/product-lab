import { ChevronDown } from 'lucide-react';
import type { DocumentMeta } from '@/lib/notes/markdown';
import { SUBJECT_MAP, type SubjectId } from '@/lib/notes/subjects';
import { cn } from '@/lib/utils';
import { NoteCard } from './NoteCard';
import { SUBJECT_ACCENT } from './subject-style';

// Collapsible subject rows (native <details>, zero JS). Empty subjects say "Coming soon".
export function SubjectRows({ subjects, groups }: { subjects: SubjectId[]; groups: Record<SubjectId, DocumentMeta[]> }) {
  return (
    <div className="divide-y divide-hairline border-y border-hairline">
      {subjects.map((id) => {
        const subject = SUBJECT_MAP[id];
        const docs = groups[id];
        const count = docs.length;
        return (
          <details key={id} id={id} className="group scroll-mt-24">
            <summary className="flex cursor-pointer list-none items-center gap-4 py-5 sm:py-6 [&::-webkit-details-marker]:hidden">
              <span aria-hidden className={cn('size-2 shrink-0 rounded-full', SUBJECT_ACCENT[id].dot)} />
              <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-baseline sm:gap-4">
                <span className="font-display text-2xl font-medium tracking-[-0.01em] text-ink">{subject.name}</span>
                <span className="text-[15px] text-ink-muted">{subject.description}</span>
              </span>
              <span className="shrink-0 text-[13px] text-ink-faint tabular">
                {count === 0 ? 'Coming soon' : `${count} ${count === 1 ? 'note' : 'notes'}`}
              </span>
              <ChevronDown aria-hidden className="size-4 shrink-0 text-ink-faint transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <div className="pb-6">
              {count === 0 ? (
                <p className="pl-6 text-[15px] text-ink-faint">
                  Nothing here yet. The first {subject.name.toLowerCase()} cheatsheet is on its way.
                </p>
              ) : (
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {docs.map((doc) => (
                    <li key={doc.slug}>
                      <NoteCard doc={doc} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        );
      })}
    </div>
  );
}
