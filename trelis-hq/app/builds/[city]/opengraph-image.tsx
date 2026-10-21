import { ImageResponse } from 'next/og';
import { cityData, getCityIds, loadCity } from '@/lib/cities/load';
import { lanePath, layoutCity, outlinePath } from '@/lib/cities/layout';
import { MARK_FULL } from '@/components/site/mark-paths';
import { DEFAULT_TERMS } from '@/lib/cities/types';

// Link preview for each city: its name and tagline beside its generated plan. Built at build time.
export const alt = 'A Trelis learning city';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const dynamicParams = false;

export function generateStaticParams() {
  return getCityIds().map((city) => ({ city }));
}

const PAPER = '#F6F3EC';
const INK = '#1F2A24';
const MUTED = '#5B6660';
const HAIRLINE = '#E3DDD0';
const GREEN = '#2F5A3C';
const LEAF = '#5E8C61';

async function loadFont(family: string, text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(text)}`)).text();
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ city: string }> }) {
  const { city: id } = await params;
  const city = cityData(loadCity(id));
  const L = layoutCity(city);
  const R = L.radius;
  const kicker = 'TRELIS · BUILDS';
  const terms = city.terms ?? DEFAULT_TERMS;
  const foot = `${city.districts.length} ${terms.districts} · ${city.buildingCount} ${terms.buildings} · trelis-hq.vercel.app`;
  const [serif, sans] = await Promise.all([
    loadFont('Fraunces:opsz,wght@72,500', city.name + city.tagline),
    loadFont('Atkinson+Hyperlegible:wght@400', kicker + foot + (city.company ?? '')),
  ]);
  const display = serif ? 'Fraunces' : 'serif';
  const ui = sans ? 'Atkinson Hyperlegible' : 'sans-serif';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          background: PAPER,
          color: INK,
          backgroundImage: `linear-gradient(${HAIRLINE} 1px, transparent 1px), linear-gradient(90deg, ${HAIRLINE} 1px, transparent 1px)`,
          backgroundSize: '48px 48px',
          backgroundPosition: '-1px -1px',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '60px 0 56px 72px', width: 640 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <svg width={40} height={40} viewBox={MARK_FULL.viewBox}>
              <path d={MARK_FULL.lattice} fill={GREEN} fillRule="evenodd" />
              <path d={MARK_FULL.sprout} fill={LEAF} fillRule="evenodd" />
            </svg>
            <div style={{ fontFamily: ui, fontSize: 22, letterSpacing: 3, color: GREEN }}>{kicker}</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {city.company ? <div style={{ fontFamily: ui, fontSize: 24, color: MUTED }}>{city.company}</div> : null}
            <div style={{ display: 'flex', fontFamily: display, fontSize: 104, lineHeight: 1, letterSpacing: -2, marginTop: 8 }}>{city.name}</div>
            <div style={{ display: 'flex', fontFamily: display, fontSize: 34, lineHeight: 1.2, marginTop: 22, color: INK }}>{city.tagline}</div>
          </div>
          <div style={{ display: 'flex', fontFamily: ui, fontSize: 22, color: MUTED }}>{foot}</div>
        </div>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingRight: 40 }}>
          <svg width={500} height={500} viewBox={`${-R} ${-R} ${R * 2} ${R * 2}`}>
            {L.water ? <circle cx={0} cy={0} r={R - 1} fill="#CFE3E8" stroke="#D0C8B7" strokeWidth={1.4} /> : null}
            {outlinePath(L) ? (
              <path d={outlinePath(L)!} fill="#FFFDF8" stroke="#D0C8B7" strokeWidth={1.4} />
            ) : (
              <circle cx={0} cy={0} r={R - 2} fill="#FFFDF8" stroke="#D0C8B7" strokeWidth={1.4} />
            )}
            {L.lanes.map((l, i) => (
              <path key={i} d={lanePath(l)} fill="none" stroke="#D0C8B7" strokeWidth={l.w} strokeLinecap="round" strokeLinejoin="round" />
            ))}
            {(L.water ?? []).map((w, i) => (
              <path key={`w${i}`} d={lanePath(w)} fill="none" stroke="#9CC5D1" strokeWidth={w.w} strokeLinecap="round" strokeLinejoin="round" />
            ))}
            {L.roads.rings.map((r) => (
              <circle key={r.r} cx={0} cy={0} r={r.r} fill="none" stroke="#D0C8B7" strokeWidth={r.w} />
            ))}
            {L.roads.spokes.map((s) => (
              <line key={s.to} x1={s.a[0]} y1={s.a[1]} x2={s.b[0]} y2={s.b[1]} stroke="#D0C8B7" strokeWidth={L.roads.width} />
            ))}
            {city.districts.map((d) => {
              const p = L.districts[d.id];
              return <circle key={d.id} cx={p.x} cy={p.z} r={p.r} fill={d.colour} fillOpacity={0.16} stroke={d.colour} strokeWidth={1.2} />;
            })}
            {city.districts.map((d) => {
              const p = L.districts[d.id];
              return <circle key={`l${d.id}`} cx={p.x} cy={p.z} r={p.landmark.r * 0.8} fill={d.colour} />;
            })}
            {city.districts.flatMap((d) =>
              d.buildings.map((b) => {
                const q = L.buildings[b.key];
                return <circle key={b.key} cx={q.x} cy={q.z} r={2.2} fill={d.colour} />;
              }),
            )}
          </svg>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        ...(serif ? [{ name: 'Fraunces', data: serif, style: 'normal' as const, weight: 500 as const }] : []),
        ...(sans ? [{ name: 'Atkinson Hyperlegible', data: sans, style: 'normal' as const, weight: 400 as const }] : []),
      ],
    },
  );
}
