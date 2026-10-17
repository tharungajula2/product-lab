import type { DocumentMeta } from '@/lib/notes/markdown';
import { PRIMARY_TOPIC, SUBJECT_MAP, TOPIC_ORDER } from '@/lib/notes/subjects';
import { groupBySubject } from '@/lib/notes/library';
import { FeaturedNoteCard, NoteCard } from './NoteCard';
import { SubjectRows } from './SubjectRows';

export function Library({ docs }: { docs: DocumentMeta[] }) {
  const groups = groupBySubject(docs);
  const ai = groups[PRIMARY_TOPIC];
  const [featured, ...moreAi] = ai;
  const others = TOPIC_ORDER.filter((t) => t !== PRIMARY_TOPIC);
  const words = docs.reduce((sum, d) => sum + d.wordCount, 0);

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pt-12 pb-8 sm:px-6 sm:pt-20">
      <header className="tg-fade-up max-w-3xl">
        <p className="text-[13px] font-medium tracking-[0.08em] text-gold uppercase">Notes</p>
        <h1 className="mt-3 font-display text-title font-medium tracking-[-0.015em] text-ink">
          Cheatsheets, learned the hard way.
        </h1>
        <p className="mt-4 max-w-[60ch] text-lede text-ink-muted">
          Long, careful notes on one subject at a time, each taught from zero. AI leads; finance, health and life follow.
        </p>
        <p className="mt-5 text-[13px] text-ink-faint tabular">
          {docs.length} {docs.length === 1 ? 'note' : 'notes'} · {words.toLocaleString('en-IN')} words
        </p>
      </header>

      <section id={PRIMARY_TOPIC} aria-labelledby="ai-heading" className="mt-14 scroll-mt-24 sm:mt-20">
        <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="ai-heading" className="font-display text-3xl font-medium tracking-[-0.01em] text-ink">
            {SUBJECT_MAP.ai.name}
          </h2>
          <p className="text-[15px] text-ink-muted">{SUBJECT_MAP.ai.description}</p>
        </div>
        {featured ? (
          <FeaturedNoteCard doc={featured} />
        ) : (
          <p className="rounded-2xl border border-dashed border-hairline-strong p-8 text-ink-faint">Coming soon.</p>
        )}
        {moreAi.length > 0 ? (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {moreAi.map((doc) => (
              <li key={doc.slug}>
                <NoteCard doc={doc} />
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section aria-labelledby="more-heading" className="mt-16 sm:mt-24">
        <h2 id="more-heading" className="mb-2 text-[13px] font-medium tracking-[0.08em] text-ink-faint uppercase">
          More subjects
        </h2>
        <SubjectRows subjects={others} groups={groups} />
      </section>
    </div>
  );
}
