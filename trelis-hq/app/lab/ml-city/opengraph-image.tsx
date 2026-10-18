import { ImageResponse } from 'next/og';
import { MARK_AI, MARK_HI, MARK_VIEWBOX } from '@/components/site/Logo';

// Link preview for ML City. Generated at build time; hex values from docs/BRAND.md.
export const alt = 'ML City: follow one dataset from raw rows to a model in production, down a living river valley at golden hour.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const PAPER = '#FBF0DF';
const INK = '#1F2A25';
const MUTED = '#4F5C54';
const GOLD = '#1C7A60';
const GOLD_TEXT = '#1C7A60';
const EYEBROW = 'THE LAB · A LEARNING WORLD';
const NAME = 'ML City';
const LINE = 'From raw rows to a model in production.';
const FOOT = 'Twelve districts · twelve lessons · tharungajula.vercel.app';

async function loadFont(family: string, text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(text)}`)).text();
    const url = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

// Isometric blocks for a hint of the city, drawn as plain polygons.
const BLOCKS: [number, number, number, number, string][] = [
  [820, 360, 70, 120, '#5FAE8C'], [920, 410, 60, 70, '#6DB896'], [1010, 350, 50, 190, '#3FB592'],
  [880, 470, 80, 50, '#FF8A73'], [1060, 450, 70, 90, '#7CC2A0'], [960, 520, 60, 40, '#F3E3CC'],
];

export default async function Image() {
  const [serif, sans] = await Promise.all([loadFont('Newsreader:opsz,wght@72,500', NAME + LINE), loadFont('Geist:wght@500', EYEBROW + FOOT)]);
  const display = serif ? 'Newsreader' : 'serif';
  const ui = sans ? 'Geist' : 'sans-serif';
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: PAPER, color: INK, position: 'relative' }}>
        <svg width={1200} height={630} viewBox="0 0 1200 630" style={{ position: 'absolute', left: 0, top: 0 }}>
          <path d="M640 600 L1200 330 L1200 630 Z" fill="#7FB2EE" />
          {BLOCKS.map(([x, y, w, h, c]) => (
            <g key={`${x}${y}`}>
              <path d={`M${x} ${y} L${x + w} ${y - w / 2} L${x + 2 * w} ${y} L${x + w} ${y + w / 2} Z`} fill={c} />
              <path d={`M${x} ${y} L${x + w} ${y + w / 2} L${x + w} ${y + w / 2 + h} L${x} ${y + h} Z`} fill={c} opacity={0.82} />
              <path d={`M${x + w} ${y + w / 2} L${x + 2 * w} ${y} L${x + 2 * w} ${y + h} L${x + w} ${y + w / 2 + h} Z`} fill={c} opacity={0.65} />
            </g>
          ))}
        </svg>
        <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '64px 72px 60px', width: 760 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <svg width={48} height={48} viewBox={MARK_VIEWBOX} fill="none" strokeWidth={3}>
              <path d={MARK_HI} stroke={INK} />
              <path d={MARK_AI} stroke={GOLD} />
            </svg>
            <div style={{ fontFamily: ui, fontSize: 22, color: GOLD_TEXT, letterSpacing: 3 }}>{EYEBROW}</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ fontFamily: display, fontSize: 96, lineHeight: 1, letterSpacing: -2.5 }}>{NAME}</div>
            <div style={{ fontFamily: display, fontSize: 40, color: MUTED }}>{LINE}</div>
          </div>
          <div style={{ display: 'flex', fontFamily: ui, fontSize: 22, color: MUTED }}>{FOOT}</div>
        </div>
      </div>
    ),
    { ...size, fonts: [...(serif ? [{ name: 'Newsreader', data: serif, weight: 500 as const }] : []), ...(sans ? [{ name: 'Geist', data: sans, weight: 500 as const }] : [])] },
  );
}
