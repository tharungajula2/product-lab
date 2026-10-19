import type { DocumentMeta } from '@/lib/notes/markdown';
import { SUBJECT_MAP, TOPIC_ORDER, UNLISTED_SUBJECTS } from '@/lib/notes/subjects';
import { groupBySubject } from '@/lib/notes/library';
import { FeaturedNoteCard, NoteCard } from './NoteCard';
import { SubjectRows } from './SubjectRows';

// The Writing library (route /notes). Public notes only; a subject shows once it has one.
export function Library({ docs }: { docs: DocumentMeta[] }) {
  const groups = groupBySubject(docs);
  const subjects = TOPIC_ORDER.filter((t) => !UNLISTED_SUBJECTS.includes(t) && groups[t].length > 0);
  const [lead, ...others] = subjects;
  const [featured, ...moreLead] = lead ? groups[lead] : [];
  const words = docs.reduce((sum, d) => sum + d.wordCount, 0);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-12 pb-8 sm:px-6 sm:pt-20">
      <header className="tg-fade-up max-w-3xl">
        <p className="text-[13px] font-medium tracking-[0.08em] text-gold uppercase">Writing</p>
        <h1 className="mt-3 font-display text-title font-medium tracking-[-0.015em] text-ink">
          Health, fitness and wellness, written down as I learn.
        </h1>
        <p className="mt-4 max-w-[60ch] text-lede text-ink-muted">
          Long, careful pieces on one subject at a time, each explained from zero.
        </p>
        {docs.length > 0 ? (
          <p className="mt-5 text-[13px] text-ink-faint tabular">
            {docs.length} {docs.length === 1 ? 'piece' : 'pieces'} · {words.toLocaleString('en-IN')} words
          </p>
        ) : null}
      </header>

      {lead ? (
        <section id={lead} aria-labelledby="lead-heading" className="mt-14 scroll-mt-24 sm:mt-20">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="lead-heading" className="font-display text-3xl font-medium tracking-[-0.01em] text-ink">
              {SUBJECT_MAP[lead].name}
            </h2>
            <p className="text-[15px] text-ink-muted">{SUBJECT_MAP[lead].description}</p>
          </div>
          <FeaturedNoteCard doc={featured} />
          {moreLead.length > 0 ? (
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {moreLead.map((doc) => (
                <li key={doc.slug}>
                  <NoteCard doc={doc} />
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : (
        <p className="mt-14 rounded-2xl border border-dashed border-hairline-strong p-8 text-ink-faint">
          The first pieces are on their way.
        </p>
      )}

      {others.length > 0 ? (
        <section aria-labelledby="more-heading" className="mt-16 sm:mt-24">
          <h2 id="more-heading" className="mb-2 text-[13px] font-medium tracking-[0.08em] text-ink-faint uppercase">
            More subjects
          </h2>
          <SubjectRows subjects={others} groups={groups} />
        </section>
      ) : null}
    </div>
  );
}
