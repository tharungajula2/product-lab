import { DEFAULT_TERMS, type CityData } from '@/lib/cities/types';
import { lanePath, layoutCity, outlinePath } from '@/lib/cities/layout';
import { cn } from '@/lib/utils';

// A small plan of a city, drawn from its generated layout: districts as tinted discs on their
// ring, roads, links and one dot per building. Used on the Builds cards (server-rendered SVG).
export function MiniMap({ city, className }: { city: CityData; className?: string }) {
  const L = layoutCity(city);
  const R = L.radius;
  const vb = `${-R} ${-R} ${R * 2} ${R * 2}`;
  const outline = outlinePath(L);
  const terms = city.terms ?? DEFAULT_TERMS;
  return (
    <svg viewBox={vb} className={cn('h-auto w-full', className)} role="img" aria-label={`Plan of ${city.name}: ${city.districts.length} ${terms.districts}`}>
      {L.water ? <circle r={R - 1} fill="#86B9C9" fillOpacity={0.28} stroke="var(--hairline-strong)" strokeWidth={1.2} /> : null}
      {outline ? (
        <path d={outline} fill="var(--surface-raised)" stroke="var(--hairline-strong)" strokeWidth={1.2} />
      ) : (
        <circle r={R - 2} fill="var(--surface-raised)" stroke="var(--hairline-strong)" strokeWidth={1.2} />
      )}
      {L.lanes.map((l, i) => (
        <path key={i} d={lanePath(l)} fill="none" stroke="var(--hairline-strong)" strokeWidth={l.w} strokeLinecap="round" strokeLinejoin="round" opacity={0.8} />
      ))}
      {L.water?.map((w, i) => (
        <path key={`w${i}`} d={lanePath(w)} fill="none" stroke="#86B9C9" strokeOpacity={0.7} strokeWidth={w.w} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {L.roads.rings.map((r) => (
        <circle key={r.r} r={r.r} fill="none" stroke="var(--hairline-strong)" strokeWidth={r.w} opacity={0.8} />
      ))}
      {L.roads.spokes.map((s) => (
        <line key={s.to} x1={s.a[0]} y1={s.a[1]} x2={s.b[0]} y2={s.b[1]} stroke="var(--hairline-strong)" strokeWidth={L.roads.width} opacity={0.8} />
      ))}
      {L.links.map((l) => {
        const a = L.districts[l.a], b = L.districts[l.b];
        return <line key={`${l.a}-${l.b}`} x1={a.x} y1={a.z} x2={b.x} y2={b.z} stroke="var(--gold-mark)" strokeWidth={l.mutual ? 0.9 : 0.5} strokeDasharray={l.mutual ? undefined : '2 3'} opacity={0.35} />;
      })}
      {city.districts.map((d) => {
        const p = L.districts[d.id];
        return (
          <g key={d.id}>
            <circle cx={p.x} cy={p.z} r={p.r} fill={d.colour} fillOpacity={0.14} stroke={d.colour} strokeOpacity={0.55} strokeWidth={1} />
            <circle cx={p.x} cy={p.z} r={p.landmark.r * 0.75} fill={d.colour} />
            {d.buildings.map((b) => {
              const q = L.buildings[b.key];
              return <circle key={b.key} cx={q.x} cy={q.z} r={1.9} fill={d.colour} fillOpacity={0.75} />;
            })}
          </g>
        );
      })}
    </svg>
  );
}
