'use client';

import { Check } from 'lucide-react';
import { activeDistrict, cap, useCity, useCityApi, useTerms } from '../store';
import { inkOn } from './bits';

// Name pills over the 3D city. The scene positions them (LabelProjector); here they are real
// buttons, so district pills are reachable with Tab and open their district. Only the pills
// that can show are in the DOM: 12 districts plus a handful of buildings.

function register(api: ReturnType<typeof useCityApi>, id: string) {
  return (el: HTMLElement | null) => {
    const labels = api.getState().runtime.labels;
    if (el) labels.set(id, el);
    else labels.delete(id);
  };
}

export function Labels() {
  const api = useCityApi();
  const districts = useCity((s) => s.city.districts);
  const read = useCity((s) => s.progress.read);
  // Building pills exist only for the open district, the hovered building and the nearest few.
  const ad = useCity((s) => activeDistrict(s));
  const hovered = useCity((s) => s.hovered);
  const near = useCity((s) => s.nearLabels);
  const labelsOn = useCity((s) => s.labelsOn);
  const terms = useTerms();
  return (
    <div className="city-labels pointer-events-none absolute inset-0 z-[5] overflow-hidden">
      {(labelsOn ? districts : []).map((d) => {
        const done = d.buildings.length > 0 && d.buildings.every((b) => read.includes(b.key));
        return (
          <button
            key={d.id}
            type="button"
            ref={register(api, d.id)}
            onClick={() => api.getState().openDistrict(d.id)}
            onMouseEnter={() => api.getState().hover(d.id)}
            onMouseLeave={() => api.getState().hover(null)}
            onFocus={() => api.getState().hover(d.id)}
            onBlur={() => api.getState().hover(null)}
            data-nw={Math.round(40 + d.name.length * 7.2 + (done ? 18 : 0))}
            aria-label={`${cap(terms.district)} ${d.order}: ${d.name}`}
            className="city-label city-glass pointer-events-auto flex items-center gap-1.5 rounded-full py-1 pr-2.5 pl-1 text-[12.5px] font-medium whitespace-nowrap text-ink"
            style={{ visibility: 'hidden', ['--pill' as string]: d.colour }}
          >
            <span className="city-label-num inline-flex size-5 items-center justify-center rounded-full font-mono text-[10px] tabular" style={{ background: d.colour, color: inkOn(d.colour) }}>
              {d.order}
            </span>
            {d.name}
            {done ? <Check aria-label="all read" className="size-3.5 shrink-0 text-gold" strokeWidth={3} /> : null}
          </button>
        );
      })}
      {districts.flatMap((d) =>
        d.buildings.filter((b) => b.districtId === ad || b.key === hovered || near.includes(b.key)).map((b) => (
          <button
            key={b.key}
            type="button"
            tabIndex={-1}
            ref={register(api, b.key)}
            onClick={() => api.getState().openBuilding(b.key)}
            onMouseEnter={() => api.getState().hover(b.key)}
            onMouseLeave={() => api.getState().hover(null)}
            data-nw={Math.round(22 + Math.min(b.title.length, 30) * 6.1)}
            className="city-label city-label-building pointer-events-auto flex max-w-[13rem] items-center gap-1 rounded-full px-2 py-0.5 text-[11.5px] whitespace-nowrap text-ink"
            style={{ visibility: 'hidden', ['--pill' as string]: d.colour }}
          >
            <span className="truncate">{b.title}</span>
            {read.includes(b.key) ? <Check aria-label="read" className="size-3 shrink-0 text-gold" strokeWidth={3} /> : null}
          </button>
        )),
      )}
    </div>
  );
}
