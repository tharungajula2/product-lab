// A tiny isometric drawing kit for zero-JS SVG dioramas (home and Lab city previews).
// Grid units in, SVG px out. x runs down-right, y runs down-left, z is up.
export const S = 15;
const CX = 0.866 * S;
const CY = 0.5 * S;

export type Pt = [number, number];

export const iso = (x: number, y: number, z = 0): Pt => [(x - y) * CX, (x + y) * CY - z * S];
export const pts = (...p: Pt[]) => p.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ');
export const shade = (c: string, k: number) => `color-mix(in srgb, ${c}, black ${k}%)`;
export const tint = (c: string, k: number) => `color-mix(in srgb, ${c}, white ${k}%)`;

/** Screen offset for moving `units` along the x axis (for CSS travel animations). */
export const alongX = (units: number) => ({ dx: units * CX, dy: units * CY });
export const alongY = (units: number) => ({ dx: -units * CX, dy: units * CY });

interface BoxProps {
  x: number;
  y: number;
  z?: number;
  w: number;
  d: number;
  h: number;
  c: string;
  top?: string;
  className?: string;
}

/** Box with its three visible faces: front-left (+y), front-right (+x) and top. */
export function Box({ x, y, z = 0, w, d, h, c, top, className }: BoxProps) {
  return (
    <g className={className}>
      <polygon points={pts(iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x, y + d, z + h))} fill={shade(c, 8)} />
      <polygon points={pts(iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x + w, y, z + h))} fill={shade(c, 20)} />
      <polygon points={pts(iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h))} fill={top ?? c} />
    </g>
  );
}

/** A flat shape lying on the ground (roads, water, fields). */
export function Flat({ x, y, z = 0, w, d, c, className }: { x: number; y: number; z?: number; w: number; d: number; c: string; className?: string }) {
  return <polygon className={className} points={pts(iso(x, y, z), iso(x + w, y, z), iso(x + w, y + d, z), iso(x, y + d, z))} fill={c} />;
}

/** Gabled roof running along x. */
export function Roof({ x, y, z, w, d, h, c }: { x: number; y: number; z: number; w: number; d: number; h: number; c: string }) {
  const m = y + d / 2;
  return (
    <g>
      <polygon points={pts(iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, m, z + h), iso(x, m, z + h))} fill={c} />
      <polygon points={pts(iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, m, z + h))} fill={shade(c, 22)} />
    </g>
  );
}

/** Upright cylinder (towers, tanks, silos). */
export function Cyl({ x, y, z = 0, r, h, c, top }: { x: number; y: number; z?: number; r: number; h: number; c: string; top?: string }) {
  const [bx, by] = iso(x, y, z);
  const [, ty] = iso(x, y, z + h);
  const rx = r * S * 1.2247;
  const ry = r * S * 0.7071;
  return (
    <g>
      <ellipse cx={bx} cy={by} rx={rx} ry={ry} fill={shade(c, 20)} />
      <rect x={bx - rx} y={ty} width={rx * 2} height={by - ty} fill={shade(c, 12)} />
      <ellipse cx={bx} cy={ty} rx={rx} ry={ry} fill={top ?? c} />
    </g>
  );
}

/** Rows of small window squares on the +x face of a box. */
export function WindowsX({ x, y, z = 0, d, h, rows, cols, c, className }: { x: number; y: number; z?: number; d: number; h: number; rows: number; cols: number; c: string; className?: string }) {
  const out: React.ReactNode[] = [];
  const pw = d / (cols * 2 + 1);
  const ph = h / (rows * 2 + 1);
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const yy = y + pw * (k * 2 + 1);
      const zz = z + h - ph * (r * 2 + 2);
      out.push(
        <polygon
          key={`${r}-${k}`}
          className={className}
          style={className ? { animationDelay: `${((r * 7 + k * 3) % 9) * 0.45}s` } : undefined}
          points={pts(iso(x, yy, zz), iso(x, yy + pw, zz), iso(x, yy + pw, zz + ph), iso(x, yy, zz + ph))}
          fill={c}
        />,
      );
    }
  }
  return <g>{out}</g>;
}

/** Rows of small window squares on the +y face of a box. */
export function WindowsY({ x, y, z = 0, w, h, rows, cols, c, className }: { x: number; y: number; z?: number; w: number; h: number; rows: number; cols: number; c: string; className?: string }) {
  const out: React.ReactNode[] = [];
  const pw = w / (cols * 2 + 1);
  const ph = h / (rows * 2 + 1);
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const xx = x + pw * (k * 2 + 1);
      const zz = z + h - ph * (r * 2 + 2);
      out.push(
        <polygon
          key={`${r}-${k}`}
          className={className}
          style={className ? { animationDelay: `${((r * 5 + k * 4) % 9) * 0.4}s` } : undefined}
          points={pts(iso(xx, y, zz), iso(xx + pw, y, zz), iso(xx + pw, y, zz + ph), iso(xx, y, zz + ph))}
          fill={c}
        />,
      );
    }
  }
  return <g>{out}</g>;
}

export function Tree({ x, y, c, trunk = '#6B5440', r = 7 }: { x: number; y: number; c: string; trunk?: string; r?: number }) {
  const [tx, ty] = iso(x, y, 0);
  return (
    <g>
      <ellipse cx={tx} cy={ty} rx={r * 0.8} ry={r * 0.35} fill="rgb(0 0 0 / 0.12)" />
      <rect x={tx - 1} y={ty - r * 1.4} width={2} height={r * 1.4} fill={trunk} />
      <circle cx={tx} cy={ty - r * 1.9} r={r} fill={c} />
      <circle cx={tx - r * 0.35} cy={ty - r * 2.2} r={r * 0.4} fill="rgb(255 255 255 / 0.22)" />
    </g>
  );
}
