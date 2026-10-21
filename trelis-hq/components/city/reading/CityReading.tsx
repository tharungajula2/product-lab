import type { ReactNode } from 'react';
import Link from 'next/link';
import { DEFAULT_TERMS, type CityData } from '@/lib/cities/types';
import type { CityNotes } from '@/lib/cities/render';
import { buildingAnchor, cap, readingTime } from '@/lib/cities/format';
import { formatDate } from '@/lib/notes/library';
import { ReaderChrome, type TocHeading } from '@/components/notes/reader/ReaderChrome';

// Reading mode: the whole city as one long note in Grand Tour order, with the notes reader's
// contents sidebar. Server-rendered. It is also the fallback when WebGL is unavailable.
// `actions` (client buttons back to the city) and `openIn` (per building) are slots, so this
// stays a server component.

function Anchor({ id }: { id: string }) {
  return (
    <a href={`#${id}`} className="heading-anchor" aria-label="Copy link to this section">
      #
    </a>
  );
}

export function CityReading({
  city,
  notes,
  actions,
  openIn,
}: {
  city: CityData;
  notes: CityNotes;
  actions?: ReactNode;
  openIn?: (key: string) => ReactNode;
}) {
  const terms = city.terms ?? DEFAULT_TERMS;
  const headings: TocHeading[] = [];
  if (notes.welcome) headings.push({ id: 'welcome', text: 'Welcome', level: 2 });
  for (const d of city.districts) {
    headings.push({ id: d.id, text: d.name, level: 2 });
    for (const b of d.buildings) headings.push({ id: buildingAnchor(b.key), text: b.title, level: 3 });
  }

  return (
    <div className="v2-scope">
      <ReaderChrome slug={`city-${city.id}`} title={city.name} headings={headings}>
        <header className="max-w-[46rem] border-b border-hairline pt-10 pb-8 sm:pt-16 sm:pb-10">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px] text-ink-muted">
            <Link href="/builds" className="hover:text-ink">Builds</Link>
            <span aria-hidden className="text-ink-faint">/</span>
            <span>{city.name}</span>
          </nav>
          <h1 className="mt-5 font-display text-[clamp(1.875rem,1.35rem+2.2vw,3rem)] leading-[1.1] font-medium tracking-[-0.018em] text-balance text-ink">
            {city.name}
          </h1>
          <p className="mt-5 text-lede text-pretty text-ink-muted">{city.tagline}</p>
          <dl className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-ink-muted tabular">
            <div className="flex gap-1.5"><dt className="text-ink-faint">{cap(terms.districts)}</dt><dd>{city.districts.length}</dd></div>
            <div className="flex gap-1.5"><dt className="text-ink-faint">{cap(terms.buildings)}</dt><dd>{city.buildingCount}</dd></div>
            <div className="flex gap-1.5"><dt className="text-ink-faint">Read</dt><dd>{readingTime(city.words)}</dd></div>
            {city.updated ? (
              <div className="flex gap-1.5"><dt className="text-ink-faint">Updated</dt><dd><time dateTime={city.updated}>{formatDate(city.updated)}</time></dd></div>
            ) : null}
          </dl>
          {actions ? <div className="mt-7 flex flex-wrap items-center gap-3">{actions}</div> : null}
        </header>

        <article className="prose pt-10">
          {notes.welcome ? (
            <section aria-labelledby="welcome">
              <h2 id="welcome">Welcome<Anchor id="welcome" /></h2>
              <p>{city.summary}</p>
              {notes.welcome}
            </section>
          ) : null}

          {city.districts.map((d) => (
            <section key={d.id} aria-labelledby={d.id} style={{ ['--district' as string]: d.colour }}>
              <h2 id={d.id}>
                {d.name}
                <Anchor id={d.id} />
              </h2>
              <p className="city-read-kicker">
                <span aria-hidden className="city-read-dot" />
                {cap(terms.district)} {d.order} of {city.districts.length} · {d.buildings.length} {d.buildings.length === 1 ? terms.building : terms.buildings}
              </p>
              <p><em>{d.summary}</em></p>
              {notes.intros[d.id] ?? null}
              {d.buildings.map((b) => {
                const id = buildingAnchor(b.key);
                return (
                  <div key={b.key} className="city-read-building">
                    <h3 id={id}>
                      {b.title}
                      <Anchor id={id} />
                    </h3>
                    {openIn ? <div className="not-prose -mt-1 mb-4">{openIn(b.key)}</div> : null}
                    {notes.buildings[b.key]}
                  </div>
                );
              })}
            </section>
          ))}
        </article>
      </ReaderChrome>
    </div>
  );
}
