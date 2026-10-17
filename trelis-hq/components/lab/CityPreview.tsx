import type { CSSProperties } from 'react';
import { Box, Cyl, Flat, Roof, Tree, WindowsX, WindowsY, alongX, iso, pts } from './iso';

// 2D isometric previews of the three cities: one static server-rendered SVG each, moving
// only through CSS (transform, opacity, dash offset), frozen under reduced motion.
// No three.js. Used on the home page now and the Lab page in Session 3.
export type CitySlug = 'credit-risk-city' | 'ai-city' | 'ml-city';

const VIEWBOX = '-150 -96 330 282';

function travel(units: number, dur: number, delay: number): CSSProperties {
  const { dx, dy } = alongX(units);
  return { '--dx': `${dx}px`, '--dy': `${dy}px`, animationDuration: `${dur}s`, animationDelay: `${delay}s` } as CSSProperties;
}

function Coin({ x, y, z, style }: { x: number; y: number; z: number; style: CSSProperties }) {
  const [cx, cy] = iso(x, y, z);
  return (
    <g className="tg-travel" style={style}>
      <ellipse cx={cx} cy={cy} rx={4} ry={3} fill="#E3B04B" stroke="#8F6110" strokeWidth={1} />
    </g>
  );
}

function CreditRiskCity() {
  const ground = '#ECE2CF';
  const road = '#D6C8AC';
  const [r0x, r0y] = iso(0, 5.2, 0);
  const [r1x, r1y] = iso(12, 5.2, 0);
  return (
    <>
      <rect x={-150} y={-96} width={330} height={282} fill="#F7F0E3" />
      <Box x={0} y={0} z={-0.6} w={12} d={10} h={0.6} c="#E3D5BB" top={ground} />
      <Flat x={0} y={4.6} w={12} d={1.2} c={road} />
      <Flat x={5.4} y={0} w={1.2} d={10} c={road} />
      <line x1={r0x} y1={r0y} x2={r1x} y2={r1y} stroke="#F7F0E3" strokeWidth={1} strokeDasharray="5 6" />

      <Tree x={0.6} y={0.6} c="#A7BB8C" />
      {/* Credit bureau tower */}
      <Box x={1.2} y={1} w={2.2} d={2.2} h={4.4} c="#EADBC0" />
      <WindowsX x={3.4} y={1} d={2.2} h={4.4} rows={5} cols={2} c="#C98F2A" className="tg-blink" />
      <WindowsY x={1.2} y={3.2} w={2.2} h={4.4} rows={5} cols={2} c="#B58028" />
      <Box x={1.1} y={0.9} z={4.4} w={2.4} d={2.4} h={0.25} c="#D9A441" />
      <Tree x={4.4} y={2.4} c="#9DB384" />

      {/* The bank: plinth, hall, columns, gold pediment */}
      <Box x={7.3} y={0.6} w={4} d={3.6} h={0.3} c="#E9DDC6" />
      <Box x={7.5} y={0.8} z={0.3} w={3.6} d={3} h={2} c="#F3E9D6" />
      {[7.9, 8.8, 9.7, 10.6].map((cx) => (
        <Cyl key={cx} x={cx} y={4.0} z={0.3} r={0.16} h={1.95} c="#FBF6EC" />
      ))}
      <Box x={7.4} y={0.7} z={2.3} w={3.8} d={3.5} h={0.22} c="#EFE3CC" />
      <Roof x={7.4} y={0.7} z={2.52} w={3.8} d={3.5} h={0.9} c="#D9A441" />

      <Tree x={0.6} y={3.6} c="#A7BB8C" r={6} />
      {/* Homes and a shop: where the loans start */}
      <Box x={0.8} y={6.8} w={2} d={1.8} h={1.3} c="#F1E4CC" />
      <Roof x={0.7} y={6.7} z={1.3} w={2.2} d={2} h={0.8} c="#C9764F" />
      <Box x={3.2} y={7.3} w={1.6} d={1.6} h={1.1} c="#F4E8D2" />
      <Roof x={3.1} y={7.2} z={1.1} w={1.8} d={1.8} h={0.7} c="#B9694A" />
      <Box x={7.4} y={6.6} w={2.6} d={2} h={1.6} c="#EFDFC4" />
      <WindowsY x={7.4} y={8.6} w={2.6} h={1.6} rows={1} cols={2} c="#C98F2A" className="tg-blink" />
      <Box x={7.3} y={6.5} z={1.6} w={2.8} d={2.2} h={0.18} c="#D9A441" />
      <Tree x={11.2} y={6.6} c="#9DB384" />
      <Tree x={4.8} y={9.3} c="#A7BB8C" r={6} />
      <Tree x={10.8} y={9.2} c="#9DB384" r={6} />

      {/* Repayments travelling to the bank */}
      <Coin x={0.4} y={5.2} z={0.3} style={travel(5.4, 4.5, 0)} />
      <Coin x={0.4} y={5.2} z={0.3} style={travel(5.4, 4.5, 1.5)} />
      <Coin x={0.4} y={5.2} z={0.3} style={travel(5.4, 4.5, 3)} />
    </>
  );
}

function AiCity() {
  const cable1 = [iso(2.6, 2.3, 2.9), iso(4.8, 1.6, 4.2), iso(7, 1.8, 4.6)];
  const cable2 = [iso(7, 1.8, 4.6), iso(9.4, 2.6, 3.2), iso(10.2, 3.3, 1.7)];
  const cable3 = [iso(5, 4.5, 0.9), iso(5, 6.5, 0.4), iso(4, 7.4, 0.5)];
  const [ax, ay] = iso(7, 1.8, 5.2);
  return (
    <>
      <rect x={-150} y={-96} width={330} height={282} fill="#100E26" />
      {[[-120, -70], [-60, -84], [20, -78], [120, -66], [150, -20], [-140, -10]].map(([sx, sy], i) => (
        <circle key={i} cx={sx} cy={sy} r={1.1} fill="#C9C3FF" className="tg-blink" style={{ animationDelay: `${i * 0.6}s` }} />
      ))}
      <Box x={0} y={0} z={-0.6} w={12} d={7} h={0.6} c="#1A1838" top="#211E44" />
      <Flat x={0} y={7} z={-0.6} w={12} d={3} c="#16224A" />
      {[7.8, 8.6, 9.4].map((yy, i) => {
        const [a1, b1] = iso(0.5, yy, -0.6);
        const [a2, b2] = iso(11.5, yy, -0.6);
        return <line key={yy} x1={a1} y1={b1} x2={a2} y2={b2} stroke="#3B4F9A" strokeWidth={1} strokeDasharray="3 9" className="tg-flow" style={{ animationDelay: `${i * 0.4}s` }} />;
      })}

      {/* Foundry hall */}
      <Box x={1} y={1} w={3.2} d={2.6} h={2} c="#2A2655" />
      <WindowsX x={4.2} y={1} d={2.6} h={2} rows={2} cols={3} c="#9488FF" className="tg-blink" />
      <WindowsY x={1} y={3.6} w={3.2} h={2} rows={2} cols={3} c="#7C6FF0" />
      <Roof x={0.9} y={0.9} z={2} w={3.4} d={2.8} h={0.9} c="#3A3383" />

      {/* Model lab tower with a neon sign and an antenna */}
      <Box x={6} y={0.8} w={2} d={2} h={4.6} c="#262250" />
      <WindowsX x={8} y={0.8} d={2} h={4.6} rows={6} cols={2} c="#6EE7F9" className="tg-blink" />
      <WindowsY x={6} y={2.8} w={2} h={4.6} rows={6} cols={2} c="#5847D6" />
      <polygon points={pts(iso(8.01, 1.1, 1.2), iso(8.01, 2.5, 1.2), iso(8.01, 2.5, 1.9), iso(8.01, 1.1, 1.9))} fill="#FF7BD1" className="tg-neon" />
      <line x1={ax} y1={ay} x2={ax} y2={ay - 16} stroke="#8C86C9" strokeWidth={1.2} />
      <circle cx={ax} cy={ay - 17} r={2.4} fill="#FF7B72" className="tg-blink" />

      {/* Workshop and server racks */}
      <Box x={9} y={2} w={2.4} d={2.6} h={1.6} c="#2C285C" />
      <WindowsX x={11.4} y={2} d={2.6} h={1.6} rows={1} cols={3} c="#B49AF5" className="tg-blink" />
      <Box x={8.9} y={1.9} z={1.6} w={2.6} d={2.8} h={0.15} c="#433C96" />
      {[0, 1, 2].map((k) => (
        <Box key={k} x={4.6 + k * 1.1} y={4.2} w={0.8} d={0.8} h={0.9} c="#2F2A66" top="#4B44A8" />
      ))}

      {/* Data on the move */}
      {[cable1, cable2, cable3].map((c, i) => (
        <polyline key={i} points={pts(...c)} fill="none" stroke={i === 2 ? '#6EE7F9' : '#9488FF'} strokeWidth={1.4} strokeDasharray="4 6" className="tg-flow" />
      ))}

      {/* Quay lamps and a boat */}
      {[1, 4, 7, 10].map((xx) => {
        const [lx, ly] = iso(xx, 6.8, 0);
        return (
          <g key={xx}>
            <line x1={lx} y1={ly} x2={lx} y2={ly - 10} stroke="#5A5490" strokeWidth={1} />
            <circle cx={lx} cy={ly - 11} r={2} fill="#FFD27A" />
          </g>
        );
      })}
      <g className="tg-bob">
        <Box x={3} y={8.1} z={-0.6} w={2.4} d={0.9} h={0.45} c="#3A3470" />
        <Box x={3.4} y={8.25} z={-0.15} w={0.9} d={0.6} h={0.45} c="#4B44A8" />
        <circle cx={iso(4.1, 8.5, 0.4)[0]} cy={iso(4.1, 8.5, 0.4)[1]} r={1.4} fill="#6EE7F9" />
      </g>
    </>
  );
}

function MlCity() {
  const rail = (yy: number) => {
    const [a, b] = iso(0, yy, 0.02);
    const [c, d] = iso(12, yy, 0.02);
    return <line x1={a} y1={b} x2={c} y2={d} stroke="#7A6450" strokeWidth={1.1} />;
  };
  return (
    <>
      <defs>
        <linearGradient id="ml-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F8DDBA" />
          <stop offset="1" stopColor="#FBF0DF" />
        </linearGradient>
      </defs>
      <rect x={-150} y={-96} width={330} height={282} fill="url(#ml-sky)" />
      <circle cx={128} cy={-58} r={30} fill="#FF8A73" opacity={0.22} className="tg-glow" />
      <circle cx={128} cy={-58} r={17} fill="#FF8A73" opacity={0.9} />

      <Box x={0} y={0} z={-0.6} w={12} d={10} h={0.6} c="#B9CFA4" top="#CFE0BC" />
      {/* Terraces stepping down to the valley */}
      <Box x={0} y={0} w={12} d={1.5} h={2.4} c="#5FAE8C" top="#86C7A6" />
      <Box x={0} y={1.5} w={12} d={1.5} h={1.6} c="#6DB896" top="#94D0B1" />
      <Box x={0} y={3} w={12} d={1.5} h={0.8} c="#7CC2A0" top="#A3D8BC" />
      {[0.5, 2, 3.5].map((yy, i) => {
        const z = [2.4, 1.6, 0.8][i];
        return [0.25, 0.75].map((f) => {
          const [a, b] = iso(0.3, yy + f, z);
          const [c, d] = iso(11.7, yy + f, z);
          return <line key={`${yy}-${f}`} x1={a} y1={b} x2={c} y2={d} stroke="#1C7A60" strokeOpacity={0.35} strokeWidth={1} />;
        });
      })}

      {/* Station */}
      <Box x={8} y={4.7} w={2.2} d={0.8} h={0.9} c="#F3E3CC" />
      <Roof x={7.9} y={4.6} z={0.9} w={2.4} d={1} h={0.5} c="#B94832" />

      {/* Rail line and a train carrying data down the valley */}
      <Flat x={0} y={5.6} w={12} d={0.9} c="#CDB99A" />
      {rail(5.8)}
      {rail(6.3)}
      <g className="tg-travel" style={travel(15, 9, 0)}>
        <Box x={-3.2} y={5.75} z={0.05} w={1.1} d={0.6} h={0.6} c="#4CC9A4" />
        <Box x={-2} y={5.75} z={0.05} w={1.1} d={0.6} h={0.6} c="#4CC9A4" />
        <Box x={-0.8} y={5.75} z={0.05} w={1.3} d={0.6} h={0.75} c="#FF8A73" />
      </g>

      {/* The river, shimmering */}
      <Flat x={0} y={7.6} w={12} d={1.3} c="#7FB2EE" />
      {[8, 8.5].map((yy, i) => {
        const [a, b] = iso(0.3, yy, 0.01);
        const [c, d] = iso(11.7, yy, 0.01);
        return <line key={yy} x1={a} y1={b} x2={c} y2={d} stroke="#E6F1FF" strokeWidth={1} strokeDasharray="4 10" className="tg-flow" style={{ animationDelay: `${i * 0.5}s` }} />;
      })}
      <Tree x={2} y={9.5} c="#4CC9A4" r={6} />
      <Tree x={6.5} y={9.6} c="#3FB592" r={6} />
      <Tree x={10.5} y={9.4} c="#4CC9A4" r={6} />
      <Tree x={11.4} y={7.2} c="#3FB592" r={5} />
    </>
  );
}

const SCENES: Record<CitySlug, { label: string; Scene: () => React.ReactNode }> = {
  'credit-risk-city': { label: 'Credit Risk City: a sunlit town where repayments roll down the road to a gold-roofed bank.', Scene: CreditRiskCity },
  'ai-city': { label: 'AI City: a night harbour-foundry with glowing workshops and data pulsing between towers.', Scene: AiCity },
  'ml-city': { label: 'ML City: terraces above a river valley at golden hour, with a train running along the rail line.', Scene: MlCity },
};

export function CityPreview({ city, className }: { city: CitySlug; className?: string }) {
  const { label, Scene } = SCENES[city];
  return (
    <svg viewBox={VIEWBOX} role="img" aria-label={label} className={className} preserveAspectRatio="xMidYMid slice">
      <Scene />
    </svg>
  );
}
