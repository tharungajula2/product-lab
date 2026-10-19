import type { ArchStyle, CityLayout, LandmarkKind, LayoutBuilding, LayoutDistrict } from '@/lib/cities/layout';
import type { CityLook } from '@/lib/cities/types';

// The procedural architecture kit, as plain data (no three.js here). Every building, landmark,
// tree and lamp becomes a list of "parts": a unit geometry, a material family, a transform and a
// colour. The world then draws all parts of one geometry and material as a single instanced mesh,
// so the whole city costs a few dozen draw calls.
//
// Unit geometries have their origin at the bottom centre (base at y = 0, top at y = 1), so parts
// stack by their base height. Front of a building = local -z (it faces its landmark).

export type Geo = 'box' | 'rbox' | 'cyl' | 'cyl6' | 'cone' | 'cone4' | 'dome' | 'sphere' | 'gable' | 'arch' | 'torus' | 'disc';
export type Mat = 'solid' | 'glass' | 'metal' | 'glow' | 'water' | 'beam';

export interface Part {
  g: Geo;
  m: Mat;
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  rx: number;
  ry: number;
  rz: number;
  /** Colour (day colour for glow parts). */
  c: string;
  /** Night colour, glow parts only. */
  n?: string;
  /** Owner index into `CityParts.owners`, or -1 for scenery. */
  o: number;
}

/** spin: turns about y. wheel: turns about the local z axis. rock: swings about z. bob: floats. blink: flashes. */
export type AnimKind = 'spin' | 'wheel' | 'bob' | 'rock' | 'blink';

export interface AnimGroup {
  kind: AnimKind;
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  amp: number;
  phase: number;
  /** Parts in the group's own frame. */
  parts: Part[];
  /** Fades in with the night (light beams). */
  nightOnly?: boolean;
}

export interface CityParts {
  /** Clickable things: building keys and `d:<district>` for landmarks. */
  owners: string[];
  /** Buildings and landmarks (raycast for hover and click). */
  solid: Part[];
  /** Trees, lamps, plaza furniture (never raycast). */
  decor: Part[];
  anims: AnimGroup[];
}

// ─── colour helpers ─────────────────────────────────────────────────────────

function hex(c: string): [number, number, number] {
  let h = c.replace('#', '');
  if (h.length === 3) h = h.split('').map((x) => x + x).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function toHex([r, g, b]: [number, number, number]) {
  const f = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0');
  return `#${f(r)}${f(g)}${f(b)}`;
}
export function mix(a: string, b: string, t: number): string {
  const A = hex(a), B = hex(b);
  return toHex([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]);
}
const shade = (c: string, t: number) => (t < 0 ? mix(c, '#1b1a17', -t) : mix(c, '#ffffff', t));

// ─── seeded randomness ──────────────────────────────────────────────────────

function seeded(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let a = h >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    pick: <T,>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length) % xs.length],
    range: (lo: number, hi: number) => lo + next() * (hi - lo),
  };
}
type Rng = ReturnType<typeof seeded>;

// ─── the sink: places parts in a local frame ────────────────────────────────

interface Opts {
  m?: Mat;
  rx?: number;
  ry?: number;
  rz?: number;
  n?: string;
}

class Sink {
  constructor(
    private out: Part[],
    private owner: number,
    private ox = 0,
    private oz = 0,
    private yaw = 0,
    private oy = 0,
  ) {}
  /** Adds a part at local (lx, ly, lz) with size (sx, sy, sz). */
  add(g: Geo, lx: number, ly: number, lz: number, sx: number, sy: number, sz: number, c: string, o: Opts = {}) {
    const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw);
    this.out.push({
      g,
      m: o.m ?? 'solid',
      x: this.ox + lx * cos + lz * sin,
      y: this.oy + ly,
      z: this.oz - lx * sin + lz * cos,
      sx,
      sy,
      sz,
      rx: o.rx ?? 0,
      ry: this.yaw + (o.ry ?? 0),
      rz: o.rz ?? 0,
      c,
      n: o.n,
      o: this.owner,
    });
  }
  /** A child frame: offset and turned inside this one. */
  frame(lx: number, lz: number, yaw: number, ly = 0) {
    const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw);
    return new Sink(this.out, this.owner, this.ox + lx * cos + lz * sin, this.oz - lx * sin + lz * cos, this.yaw + yaw, this.oy + ly);
  }
  get world() {
    return { x: this.ox, z: this.oz, yaw: this.yaw, y: this.oy };
  }
}

// ─── windows ────────────────────────────────────────────────────────────────

const WIN_DAY = '#8DA2AC';
const WIN_LIT = ['#FFD27A', '#FFE2A0', '#FFC766', '#FFF0C8'];
const WIN_OFF = '#27323A';

function nightWindow(r: Rng) {
  return r.next() < 0.28 ? WIN_OFF : r.pick(WIN_LIT);
}

/** Windows on the four faces of a w × d volume between y0 and y1. */
function windows(s: Sink, r: Rng, w: number, d: number, y0: number, y1: number, opts: { tall?: boolean; step?: number; lite?: boolean; front?: boolean } = {}) {
  const wh = opts.tall ? 1.05 : 0.7;
  const step = opts.step ?? 1.45;
  let row = 0;
  for (let y = y0 + 0.9; y + wh < y1 - 0.35; y += step, row++) {
    if (opts.lite && row % 2 === 1) continue;
    for (const face of [0, 1, 2, 3]) {
      if (opts.front && face !== 0) continue;
      const len = face < 2 ? w : d;
      const count = Math.max(1, Math.floor((len - 0.7) / 1.3));
      const gap = len / count;
      for (let i = 0; i < count; i++) {
        const t = -len / 2 + gap * (i + 0.5);
        const n = nightWindow(r);
        if (face === 0) s.add('box', t, y, -d / 2 - 0.03, 0.56, wh, 0.08, WIN_DAY, { m: 'glow', n });
        else if (face === 1) s.add('box', t, y, d / 2 + 0.03, 0.56, wh, 0.08, WIN_DAY, { m: 'glow', n });
        else if (face === 2) s.add('box', -w / 2 - 0.03, y, t, 0.08, wh, 0.56, WIN_DAY, { m: 'glow', n });
        else s.add('box', w / 2 + 0.03, y, t, 0.08, wh, 0.56, WIN_DAY, { m: 'glow', n });
      }
    }
  }
}

// ─── district palettes ──────────────────────────────────────────────────────

interface Palette {
  walls: string[];
  roof: string;
  trim: string;
  accent: string;
  accentDark: string;
  accentLight: string;
}

const WALLS: Record<ArchStyle, string[]> = {
  gateway: ['#EADCC0', '#E3D1AE', '#F0E6D0', '#E6D6B8'],
  garden: ['#F4EFE3', '#ECE5D3', '#F1EBDD'],
  glass: ['#93B1C3', '#A3BFCD', '#8AA9BE', '#9FB9C9'],
  apothecary: ['#E8DDCC', '#DED0BA', '#EDE4D6'],
  souk: ['#E9D3B1', '#DFC59F', '#ECDABD', '#E3CBA6'],
  clinic: ['#F7F7F3', '#EFF2EF', '#F3F4F0'],
  industrial: ['#CFC6B8', '#BEB4A5', '#D8D0C2', '#C6BDB0'],
  treasury: ['#EBDFC6', '#E4D3B3', '#EFE6D3'],
  archive: ['#CFCBC4', '#C3BEB5', '#D9D5CE', '#C9C4BB'],
  civic: ['#EDE9E1', '#E3DED3', '#F0ECE5'],
  studio: ['#F7F4EE', '#EFEBE3', '#F4F1EA'],
  maritime: ['#E6DCCB', '#CFC2AB', '#DDD2BF', '#D6CAB4'],
  modern: ['#EDEAE3', '#DCD7CD', '#E6E2DA'],
  cottage: ['#F6F3EC', '#F1EBDD', '#FFFDF8', '#EFE7D6'],
};

const CREAM = '#F6F3EC';

function palette(style: ArchStyle, accent: string, look: CityLook): Palette {
  // The garden town washes every wall toward Trelis cream.
  const walls = look === 'garden' ? WALLS[style].map((w) => mix(w, CREAM, 0.4)) : WALLS[style];
  return {
    walls,
    roof: style === 'garden' ? '#6E9A68' : style === 'archive' ? '#5E666D' : mix(accent, '#2A2620', 0.35),
    trim: mix(walls[0], '#2A2620', 0.12),
    accent,
    accentDark: mix(accent, '#1F2A24', 0.4),
    accentLight: mix(accent, '#FFFFFF', 0.55),
  };
}

const STONE = '#D9D3C7';
const GREENS = ['#6E9A68', '#5E8C61', '#7FAE73', '#4F7F56', '#88B27A'];
const DOOR = '#4A3D30';
const FLOWERS = ['#E9A6B5', '#F2D06B', '#B9A6E9', '#F4A261', '#FFFDF8'];

// ─── ordinary buildings, one generator per style ────────────────────────────

type BuildingGen = (s: Sink, b: LayoutBuilding, P: Palette, r: Rng, lite: boolean) => void;

const gateway: BuildingGen = (s, { w, d, h, v }, P, r, lite) => {
  const wall = r.pick(P.walls);
  s.add('rbox', 0, 0, 0, w, h, d, wall);
  s.add('box', 0, h, 0, w + 0.24, 0.38, d + 0.24, shade(wall, -0.07));
  // Crenellated parapet on the front edge
  for (let i = 0; i < 4; i++) s.add('box', -w / 2 + 0.5 + i * ((w - 1) / 3), h + 0.38, -d / 2 + 0.05, 0.42, 0.34, 0.24, shade(wall, -0.07));
  s.add('box', 0, 0, -d / 2 + 0.02, 1.0, 1.75, 0.12, DOOR);
  s.add('arch', 0, 0, -d / 2 - 0.05, 1.7, 2.3, 0.22, P.accentDark);
  if (v > 0.5) {
    // Wind tower (barjeel)
    const tx = w / 2 - 0.75, tz = d / 2 - 0.75;
    s.add('box', tx, h, tz, 1.25, 2.9, 1.25, shade(wall, 0.04));
    for (const f of [-1, 1]) s.add('box', tx, h + 1.9, tz + f * 0.64, 0.8, 0.85, 0.06, shade(wall, -0.3));
    s.add('box', tx, h + 2.9, tz, 1.5, 0.22, 1.5, P.accentDark);
  } else if (v < 0.3) {
    s.add('cyl', 0, h + 0.38, 0, 1.9, 0.5, 1.9, shade(wall, 0.05));
    s.add('dome', 0, h + 0.88, 0, 1.9, 1.15, 1.9, P.accentLight);
  }
  windows(s, r, w, d, 1.2, h, { lite, step: 1.7 });
};

const garden: BuildingGen = (s, { w, d, h, v }, P, r) => {
  const wall = r.pick(P.walls);
  const pw = w * 0.82, pd = d * 0.82;
  s.add('box', 0, 0, 0, w + 0.6, 0.18, d + 0.6, '#DCD4C2');
  s.add('rbox', 0, 0.18, 0, pw, h, pd, wall);
  const roof = r.pick(GREENS);
  if (v > 0.5) s.add('cone4', 0, h + 0.18, 0, pw * 1.18, 1.7, pd * 1.18, roof);
  else s.add('gable', 0, h + 0.18, 0, pw * 1.12, 1.6, pd * 1.16, roof);
  // Porch on the front
  for (const f of [-1, 1]) s.add('cyl', f * (pw / 2 - 0.2), 0.18, -pd / 2 - 0.9, 0.22, h * 0.85, 0.22, '#F4F0E6');
  s.add('box', 0, 0.18 + h * 0.85, -pd / 2 - 0.55, pw * 0.9, 0.16, 1.2, roof);
  s.add('box', 0, 0.18, -pd / 2 + 0.02, 0.9, 1.5, 0.1, DOOR);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + v * 3;
    s.add('sphere', Math.cos(a) * (w / 2 + 0.9), 0, Math.sin(a) * (d / 2 + 0.9), 1.1, 0.9, 1.1, r.pick(GREENS));
  }
  windows(s, r, pw, pd, 0.5, h, { step: 2 });
};

const glass: BuildingGen = (s, { w, d, h, v }, P, r) => {
  const pod = 1.5;
  s.add('rbox', 0, 0, 0, w, pod, d, STONE);
  s.add('box', 0, 0, -d / 2 - 0.03, w * 0.5, 1.1, 0.08, mix(P.accent, '#ffffff', 0.25), { m: 'glow', n: '#FFE7B0' });
  const tw = w * 0.82, td = d * 0.82, top = h * 1.05;
  const g = r.pick(P.walls);
  s.add('rbox', 0, pod, 0, tw, top - pod, td, g, { m: 'glass' });
  // Floor bands light up at night
  for (let y = pod + 1.2; y < top - 0.4; y += 1.5) s.add('box', 0, y, 0, tw + 0.05, 0.16, td + 0.05, '#E6ECEE', { m: 'glow', n: r.next() < 0.25 ? '#3A4650' : r.pick(WIN_LIT) });
  if (v > 0.45) {
    s.add('rbox', 0, top, 0, tw * 0.62, h * 0.32, td * 0.62, shade(g, 0.06), { m: 'glass' });
    s.add('box', 0, top + h * 0.32, 0, tw * 0.66, 0.35, td * 0.66, P.accent);
    s.add('cyl', 0, top + h * 0.32 + 0.35, 0, 0.12, 2.6, 0.12, '#C8CCCB');
    s.add('sphere', 0, top + h * 0.32 + 2.9, 0, 0.3, 0.3, 0.3, '#ff6b5e', { m: 'glow', n: '#ff4a3a' });
  } else {
    s.add('box', 0, top, 0, tw * 0.7, 0.55, td * 0.7, P.accent);
  }
};

const apothecary: BuildingGen = (s, { w, d, h, v }, P, r, lite) => {
  const wall = r.pick(P.walls);
  s.add('rbox', 0, 0, 0, w, h, d, wall);
  s.add('gable', 0, h, 0, w * 1.06, 1.9, d * 1.1, P.accentDark);
  s.add('box', w * 0.28, h + 0.6, d * 0.2, 0.55, 1.9, 0.55, shade(wall, -0.12));
  // Shopfront: lit display of jars under an awning
  s.add('box', 0, 0.35, -d / 2 - 0.04, w * 0.62, 1.15, 0.08, P.accentLight, { m: 'glow', n: mix(P.accent, '#FFD9A0', 0.45) });
  s.add('box', 0, 1.9, -d / 2 - 0.55, w * 0.78, 0.1, 1.1, P.accent, { rx: -0.32 });
  if (v > 0.6) s.add('dome', -w * 0.25, h + 0.3, 0, 1.3, 0.9, 1.3, P.accent);
  windows(s, r, w, d, 2.2, h, { lite, tall: true, step: 1.8 });
};

const souk: BuildingGen = (s, { w, d, h, v }, P, r) => {
  const wall = r.pick(P.walls);
  s.add('rbox', 0, 0, 0, w, h, d, wall);
  s.add('box', 0, h, 0, w + 0.2, 0.3, d + 0.2, shade(wall, -0.08));
  // Striped canopy over the stall front
  const third = (w * 0.96) / 3;
  for (let i = 0; i < 3; i++) s.add('box', -w * 0.48 + third * (i + 0.5), h * 0.62, -d / 2 - 0.75, third, 0.1, 1.5, i % 2 ? '#F4EBDD' : P.accent, { rx: -0.28 });
  s.add('box', 0, 0, -d / 2 - 0.02, w * 0.7, h * 0.55, 0.1, '#5A4636');
  // Produce crates
  for (let i = 0; i < 3; i++) s.add('box', -w * 0.3 + i * w * 0.3, 0, -d / 2 - 1.2, 0.7, 0.45, 0.6, r.pick(['#C9573C', '#E3A33B', '#7FAE73', '#D9C46A']));
  s.add('sphere', w * 0.4, h * 0.62 - 0.4, -d / 2 - 1.2, 0.28, 0.32, 0.28, '#F5E6C4', { m: 'glow', n: '#FFC766' });
  if (v > 0.5) s.add('dome', 0, h + 0.3, 0, 1.6, 1.0, 1.6, P.accentLight);
};

const clinic: BuildingGen = (s, { w, d, h }, P, r) => {
  const wall = r.pick(P.walls);
  s.add('rbox', 0, 0, 0, w, h, d, wall);
  s.add('box', 0, 1.0, 0, w + 0.06, 0.28, d + 0.06, P.accent);
  // Ribbon windows: one long lit band per floor on each face
  for (let y = 1.7; y < h - 0.6; y += 1.5) {
    const n = r.next() < 0.2 ? WIN_OFF : '#FFEBC0';
    s.add('box', 0, y, -d / 2 - 0.03, w * 0.86, 0.62, 0.07, '#9DB6C1', { m: 'glow', n });
    s.add('box', 0, y, d / 2 + 0.03, w * 0.86, 0.62, 0.07, '#9DB6C1', { m: 'glow', n });
    s.add('box', -w / 2 - 0.03, y, 0, 0.07, 0.62, d * 0.8, '#9DB6C1', { m: 'glow', n: r.next() < 0.3 ? WIN_OFF : '#FFEBC0' });
    s.add('box', w / 2 + 0.03, y, 0, 0.07, 0.62, d * 0.8, '#9DB6C1', { m: 'glow', n: r.next() < 0.3 ? WIN_OFF : '#FFEBC0' });
  }
  s.add('box', w * 0.2, h, d * 0.15, w * 0.35, 0.8, d * 0.35, '#DADDD8');
  s.add('box', 0, 0, -d / 2 - 0.02, 1.4, 1.6, 0.1, '#7FA7AE', { m: 'glass' });
  // A plus sign above the door
  s.add('box', 0, h - 0.95, -d / 2 - 0.08, 0.7, 0.2, 0.06, P.accent, { m: 'glow', n: P.accentLight });
  s.add('box', 0, h - 1.2, -d / 2 - 0.08, 0.2, 0.7, 0.06, P.accent, { m: 'glow', n: P.accentLight });
};

const industrial: BuildingGen = (s, { w, d, h, v }, P, r) => {
  const wall = r.pick(P.walls);
  const sh = Math.max(2.6, h * 0.75);
  s.add('rbox', 0, 0, 0, w, sh, d, wall);
  // Saw-tooth roof with north lights
  for (let i = 0; i < 3; i++) {
    const z = -d / 2 + (d / 3) * (i + 0.5);
    s.add('box', 0, sh + 0.35, z, w, 0.14, d / 3 + 0.12, shade(wall, -0.25), { rx: -0.42 });
    s.add('box', 0, sh, z + d / 6 - 0.05, w * 0.92, 0.7, 0.08, '#B9CBD2', { m: 'glow', n: '#FFD98F' });
  }
  s.add('box', 0, 0, -d / 2 - 0.03, w * 0.52, sh * 0.6, 0.08, P.accent);
  for (let i = 0; i < 4; i++) s.add('box', 0, 0.2 + i * (sh * 0.13), -d / 2 - 0.08, w * 0.5, 0.05, 0.05, shade(P.accent, -0.25));
  if (v > 0.35) {
    s.add('cyl', w / 2 - 0.6, 0, d / 2 - 0.6, 0.7, sh + 3, 0.7, '#A59E92');
    s.add('cyl', w / 2 - 0.6, sh + 2.3, d / 2 - 0.6, 0.78, 0.3, 0.78, P.accent);
  }
  windows(s, r, w, d, 0.6, sh, { front: true, step: 2 });
};

const treasury: BuildingGen = (s, { w, d, h, v }, P, r, lite) => {
  const wall = r.pick(P.walls);
  s.add('rbox', 0, 0, 0, w, h, d, wall);
  s.add('box', 0, h, 0, w + 0.3, 0.3, d + 0.3, shade(wall, 0.06));
  const dia = Math.min(w, d) * 0.62;
  s.add('cyl', 0, h + 0.3, 0, dia, 0.8, dia, shade(wall, 0.04));
  s.add('dome', 0, h + 1.1, 0, dia * 0.98, dia * 0.6, dia * 0.98, mix(P.accent, '#E9C46A', 0.4), { m: 'metal' });
  s.add('sphere', 0, h + 1.1 + dia * 0.58, 0, 0.32, 0.32, 0.32, '#E9C46A', { m: 'metal' });
  // Portico
  const cols = v > 0.5 ? 4 : 3;
  for (let i = 0; i < cols; i++) s.add('cyl', -w * 0.36 + (w * 0.72 * i) / (cols - 1), 0, -d / 2 - 0.75, 0.38, h * 0.82, 0.38, '#F3EDE0');
  s.add('box', 0, h * 0.82, -d / 2 - 0.7, w * 0.86, 0.38, 1.3, '#F3EDE0');
  windows(s, r, w, d, 1.2, h, { lite, tall: true, step: 1.9 });
};

const archive: BuildingGen = (s, { w, d, h, v }, P, r, lite) => {
  const wall = r.pick(P.walls);
  s.add('rbox', 0, 0, 0, w, h, d, wall);
  s.add('box', 0, 0, 0, w + 0.3, 0.5, d + 0.3, shade(wall, -0.1));
  s.add('cone4', 0, h, 0, w * 1.05, 1.8, d * 1.05, P.roof);
  for (const f of [-1, 1]) s.add('box', f * (w / 2 + 0.18), 0, 0, 0.36, h * 0.8, d * 0.5, shade(wall, -0.06));
  s.add('arch', 0, 0, -d / 2 - 0.04, 1.4, 2.2, 0.16, shade(wall, -0.18));
  s.add('box', 0, 0, -d / 2 + 0.02, 0.85, 1.65, 0.1, DOOR);
  if (v > 0.65) {
    s.add('cyl', w / 2 - 0.5, h, -d / 2 + 0.5, 1.1, 1.8, 1.1, wall);
    s.add('cone', w / 2 - 0.5, h + 1.8, -d / 2 + 0.5, 1.3, 1.5, 1.3, P.roof);
  }
  windows(s, r, w, d, 1.6, h, { lite, tall: true, step: 1.9 });
};

const civic: BuildingGen = (s, { w, d, h, v }, P, r, lite) => {
  const wall = r.pick(P.walls);
  s.add('box', 0, 0, 0, w + 0.8, 0.45, d + 1.6, STONE);
  s.add('rbox', 0, 0.45, 0.3, w, h, d - 0.6, wall);
  s.add('gable', 0, h + 0.45, 0, d * 1.2, 1.4, w * 1.08, shade(wall, 0.05), { ry: Math.PI / 2 });
  s.add('box', 0, h + 0.2, -d / 2 - 0.15, w * 1.02, 0.3, 1.1, shade(wall, 0.05));
  const cols = v > 0.5 ? 5 : 4;
  for (let i = 0; i < cols; i++) s.add('cyl', -w * 0.42 + (w * 0.84 * i) / (cols - 1), 0.45, -d / 2 - 0.15, 0.34, h - 0.25, 0.34, '#F6F2EA');
  s.add('box', 0, h + 0.62, -d / 2 - 0.66, 0.9, 0.5, 0.06, P.accent);
  windows(s, r, w, d - 0.6, 1.4, h, { lite, tall: true, step: 1.9 });
};

const studio: BuildingGen = (s, { w, d, h }, P, r) => {
  const wall = r.pick(P.walls);
  s.add('rbox', 0, 0, 0, w, h, d, wall);
  s.add('box', 0, 0.3, -d / 2 - 0.05, w * 0.88, h * 0.78, 0.1, '#A9C1CC', { m: 'glow', n: '#FFE6B5' });
  // Sticky notes on the glass
  for (let i = 0; i < 6; i++) s.add('box', -w * 0.34 + (i % 3) * w * 0.34, 1.1 + Math.floor(i / 3) * 0.9, -d / 2 - 0.12, 0.42, 0.42, 0.04, r.pick([P.accent, '#F2D06B', '#9AD0C2', '#F4A6A0']));
  for (let i = 0; i < 3; i++) s.add('box', 0, h + 0.3, -d / 2 + (d / 3) * (i + 0.5), w, 0.1, d / 3 + 0.1, '#BCD0D8', { m: 'glass', rx: -0.38 });
  for (let i = 0; i < 3; i++) s.add('box', w / 2 + 0.06, 0, -d / 3 + i * (d / 3), 0.14, h, 0.3, P.accent);
};

const maritime: BuildingGen = (s, { w, d, h }, P, r) => {
  const wall = r.pick(P.walls);
  s.add('rbox', 0, 0, 0, w, h, d, wall);
  s.add('gable', 0, h, 0, w * 1.05, 2.1, d * 1.1, P.accentDark);
  s.add('box', 0, 0, -d / 2 - 0.03, w * 0.42, h * 0.72, 0.08, shade(P.accent, 0.15));
  for (let i = 0; i < 3; i++) s.add('box', w / 2 + 0.9, i * 0.75, -d * 0.2 + (i % 2) * 0.3, 1.1, 0.72, 1.0, r.pick(['#C9573C', '#3B6E8F', '#D9A441', '#2A9D8F']));
  windows(s, r, w, d, h * 0.55, h, { step: 2 });
};

const modern: BuildingGen = (s, { w, d, h, v }, P, r) => {
  const wall = r.pick(P.walls);
  s.add('rbox', 0, 0, 0, w, h * 0.6, d, wall);
  s.add('rbox', v > 0.5 ? 0.5 : -0.5, h * 0.6, 0.3, w * 0.72, h * 0.4, d * 0.78, shade(wall, 0.05));
  s.add('box', 0, h * 0.6 - 0.5, -d / 2 - 0.03, w * 0.9, 0.5, 0.06, '#9EB4BE', { m: 'glow', n: '#FFE1A0' });
  s.add('box', w / 2 + 0.05, 0, 0, 0.12, h, 0.5, P.accent);
  windows(s, r, w, d, 0.4, h * 0.6, { step: 1.6 });
};

const cottage: BuildingGen = (s, { w, d, h, v }, P, r) => {
  const wall = r.pick(P.walls);
  s.add('box', 0, 0, 0, w + 0.3, 0.3, d + 0.3, '#D8D0BE');
  s.add('rbox', 0, 0.3, 0, w, h, d, wall);
  s.add('gable', 0, h + 0.3, 0, w * 1.12, Math.min(2.6, 1.2 + w * 0.25), d * 1.16, P.roof);
  s.add('box', w * 0.28, h + 0.3, d * 0.18, 0.5, 2.0, 0.5, shade(wall, -0.18));
  // Door under a little porch roof
  s.add('box', 0, 0.3, -d / 2 + 0.02, 0.9, 1.55, 0.1, P.accentDark);
  s.add('box', 0, 2.0, -d / 2 - 0.4, 1.6, 0.14, 0.9, P.roof);
  // Windows with flower boxes
  const wy = 0.3 + Math.max(0.6, h * 0.42);
  for (const f of [-1, 1]) {
    s.add('box', f * w * 0.3, wy, -d / 2 - 0.03, 0.7, 0.75, 0.08, WIN_DAY, { m: 'glow', n: nightWindow(r) });
    s.add('box', f * w * 0.3, wy - 0.2, -d / 2 - 0.18, 0.84, 0.18, 0.3, '#8B6B4A');
    s.add('sphere', f * w * 0.3, wy - 0.1, -d / 2 - 0.2, 0.8, 0.32, 0.32, r.pick(FLOWERS));
  }
  // A low hedge round the front garden, open at the path
  for (const f of [-1, 1]) {
    s.add('rbox', f * (w / 4 + 0.4), 0, -d / 2 - 1.7, w / 2 - 0.5, 0.75, 0.55, r.pick(GREENS));
    s.add('rbox', f * (w / 2 + 0.1), 0, -d / 2 - 0.95, 0.55, 0.75, 1.5, r.pick(GREENS));
  }
  if (v > 0.55) {
    // A trellis on the side wall with a flowering vine
    const x = w / 2 + 0.35;
    for (const z of [-d * 0.3, d * 0.3]) s.add('cyl', x, 0.3, z, 0.12, h * 0.85, 0.12, CREAM);
    for (let i = 1; i <= 3; i++) s.add('box', x, 0.3 + (h * 0.85 * i) / 3.4, 0, 0.08, 0.08, d * 0.66, CREAM);
    for (let i = 0; i < 5; i++) s.add('sphere', x + 0.1, 0.5 + i * (h * 0.17), -d * 0.25 + (i % 2) * d * 0.4, 0.75, 0.75, 0.75, i === 4 ? r.pick(FLOWERS) : r.pick(GREENS));
  }
};

const BUILDINGS: Record<ArchStyle, BuildingGen> = {
  gateway, garden, glass, apothecary, souk, clinic, industrial, treasury, archive, civic, studio, maritime, modern, cottage,
};

// ─── landmarks: one hero per kind ───────────────────────────────────────────

interface LandmarkCtx {
  s: Sink;
  d: LayoutDistrict;
  P: Palette;
  r: Rng;
  lite: boolean;
  look: CityLook;
  anim: (kind: AnimKind, lx: number, ly: number, lz: number, o?: { speed?: number; amp?: number; phase?: number; nightOnly?: boolean }) => Sink;
}

function plazaPaving(s: Sink, rad: number, c: string) {
  s.add('cyl', 0, 0, 0, rad * 2, 0.12, rad * 2, c);
  s.add('torus', 0, 0.13, 0, rad * 1.5, 1, rad * 1.5, shade(c, -0.1));
}

const LANDMARKS: Record<LandmarkKind, (c: LandmarkCtx) => void> = {
  // A tall arch, lit like a lantern, over a paved plaza with a fountain.
  arch: ({ s, d, P, r, anim, look }) => {
    const H = d.landmark.h, R = d.landmark.r;
    const garden = look === 'garden';
    plazaPaving(s, R + 3.5, garden ? '#EFEBDD' : '#EFE7D6');
    const sand = garden ? '#F1EADA' : '#E8D8B6';
    s.add('arch', 0, 0.12, 0, R * 1.9, H * 0.8, 2.6, sand);
    s.add('rbox', 0, 0.12 + H * 0.8, 0, R * 2.1, H * 0.14, 3.0, shade(sand, -0.04));
    for (let i = 0; i < 7; i++) s.add('box', -R * 0.95 + i * ((R * 1.9) / 6), 0.12 + H * 0.94, -1.3, 0.55, 0.6, 0.4, shade(sand, -0.04));
    s.add('box', 0, 0.12 + H * 0.84, -1.54, R * 1.2, 0.5, 0.08, P.accent, { m: 'glow', n: '#FFD27A' });
    // Inner glow of the arch: the lantern
    s.add('arch', 0, 0.12, 0, R * 1.2, H * 0.62, 2.7, mix(P.accent, '#FFF3D6', 0.5), { m: 'glow', n: '#FFC45E' });
    const lantern = anim('rock', 0, 0.12 + H * 0.62, 0, { speed: 0.9, amp: 0.05 });
    lantern.add('cyl', 0, -1.2, 0, 0.06, 1.2, 0.06, '#5A4A36');
    lantern.add('cone4', 0, -2.4, 0, 1.0, 1.2, 1.0, '#FFE7B0', { m: 'glow', n: '#FFC45E' });
    for (const f of [-1, 1]) s.add('cyl', f * R * 1.05, 0.12, 0, 0.9, H * 0.92, 0.9, shade(sand, 0.05));
    // Fountain in front
    s.add('cyl', 0, 0.12, R + 1.5, 3.4, 0.45, 3.4, '#E2D6BE');
    s.add('cyl', 0, 0.5, R + 1.5, 3.0, 0.1, 3.0, '#7FB6C8', { m: 'water' });
    s.add('cyl', 0, 0.5, R + 1.5, 0.35, 1.4, 0.35, '#E2D6BE');
    if (garden) {
      // A young vine climbing the posts and starting across the top
      for (const f of [-1, 1]) {
        for (let i = 0; i < 9; i++) {
          const a = i * 1.3 + (f > 0 ? 0.6 : 0);
          s.add('sphere', f * R * 1.05 + Math.cos(a) * 0.55, 0.6 + i * (H * 0.1), Math.sin(a) * 0.55, 0.9, 0.8, 0.9, GREENS[i % GREENS.length]);
        }
        s.add('sphere', f * R * 0.7, 0.12 + H * 0.94, -1.0, 1.0, 0.8, 1.0, '#7FAE73');
        s.add('sphere', f * R * 1.05, 0.5 + H * 0.82, 0.6, 0.6, 0.6, 0.6, r.pick(FLOWERS));
      }
      // Garden beds either side of the fountain
      for (const f of [-1, 1]) s.add('rbox', f * (R + 0.5), 0.12, R + 1.5, 2.6, 0.5, 2.0, '#6E9A68');
    }
  },

  // A park of gardens, one bed per body system, round a domed pavilion and a pond.
  garden: ({ s, d, r }) => {
    const R = d.landmark.r + 2.5;
    s.add('cyl', 0, 0, 0, R * 2, 0.14, R * 2, '#A9C79A');
    const beds = 6;
    for (let i = 0; i < beds; i++) {
      const a = (i / beds) * Math.PI * 2;
      s.add('cyl', Math.cos(a) * R * 0.62, 0.14, Math.sin(a) * R * 0.62, R * 0.62, 0.2, R * 0.62, GREENS[i % GREENS.length]);
      s.add('sphere', Math.cos(a) * R * 0.62, 0.3, Math.sin(a) * R * 0.62, 1.0, 0.8, 1.0, r.pick(['#E9A6B5', '#F2D06B', '#B9A6E9', '#F4A261']));
    }
    s.add('torus', 0, 0.16, 0, R * 1.9, 1, R * 1.9, '#E8DFC9');
    s.add('cyl', R * 0.25, 0.14, R * 0.35, 3.4, 0.12, 2.6, '#7FB6C8', { m: 'water' });
    // Domed pavilion on columns
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      s.add('cyl', Math.cos(a) * 1.6, 0.34, Math.sin(a) * 1.6, 0.26, 3.4, 0.26, '#F6F1E6');
    }
    s.add('cyl', 0, 0.34, 0, 4.0, 0.3, 4.0, '#EFE8D8');
    s.add('cyl', 0, 3.74, 0, 4.0, 0.35, 4.0, '#F6F1E6');
    s.add('dome', 0, 4.09, 0, 3.8, 2.6, 3.8, '#5E8C61');
    s.add('sphere', 0, 6.6, 0, 0.5, 0.5, 0.5, '#F2D06B', { m: 'glow', n: '#FFD27A' });
    s.add('cyl', 0, 0.34, 0, 0.8, 1.4, 0.8, '#F6F1E6');
    s.add('sphere', 0, 1.74, 0, 1.3, 1.3, 1.3, '#E07A8F');
  },

  // A glass laboratory tower with a spiral of glowing sample tubes.
  tower: ({ s, d, P, anim, lite }) => {
    const H = d.landmark.h, R = d.landmark.r;
    plazaPaving(s, R + 2, '#E8ECEC');
    s.add('cyl', 0, 0.12, 0, R * 1.6, 2.2, R * 1.6, STONE);
    s.add('cyl', 0, 2.3, 0, R * 1.15, H - 2.3, R * 1.15, '#9DC0D6', { m: 'glass' });
    for (let y = 3.4; y < H - 0.5; y += 1.7) s.add('cyl', 0, y, 0, R * 1.18, 0.16, R * 1.18, '#EAF0F2', { m: 'glow', n: '#CFE6FF' });
    s.add('cyl', 0, H, 0, R * 0.8, 1.2, R * 0.8, P.accent);
    s.add('cyl', 0, H + 1.2, 0, 0.18, 4.5, 0.18, '#D6DADB');
    s.add('sphere', 0, H + 5.6, 0, 0.5, 0.5, 0.5, '#9BD1FF', { m: 'glow', n: '#9BD1FF' });
    const spiral = anim('spin', 0, 2.3, 0, { speed: 0.18 });
    const n = lite ? 18 : 30;
    const tubes = ['#3B7DD8', '#4CC9A4', '#E07A8F', '#F2D06B', '#9B5DE5'];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 * 2.2;
      const y = 0.4 + (i / n) * (H - 4);
      const c = tubes[i % tubes.length];
      spiral.add('cyl', Math.cos(a) * (R * 0.82), y, Math.sin(a) * (R * 0.82), 0.42, 1.25, 0.42, mix(c, '#ffffff', 0.35), { m: 'glow', n: c });
    }
  },

  // An old-style pharmacy hall with tall shelves of glowing jars.
  hall: ({ s, d, P, r, look }) => {
    const books = look === 'garden';
    const R = d.landmark.r, H = d.landmark.h;
    const w = R * 2.3, dp = R * 1.5;
    plazaPaving(s, R + 2.5, '#EDE5D8');
    s.add('rbox', 0, 0.12, 0, w, H * 0.62, dp, '#EADFCB');
    s.add('gable', 0, 0.12 + H * 0.62, 0, w * 1.06, H * 0.36, dp * 1.12, P.accentDark);
    for (const f of [-1, 1]) {
      s.add('cyl', f * (w / 2 - 0.4), 0.12 + H * 0.62, -dp / 2 + 0.4, 1.4, 0.6, 1.4, '#EADFCB');
      s.add('dome', f * (w / 2 - 0.4), 0.72 + H * 0.62, -dp / 2 + 0.4, 1.4, 1.2, 1.4, P.accent);
    }
    // Shelves of jars across the glazed front
    const rows = 4, cols = 9;
    s.add('box', 0, 0.9, -dp / 2 - 0.06, w * 0.86, H * 0.46, 0.08, '#3A2F45');
    for (let i = 0; i < rows; i++) {
      const y = 1.1 + i * ((H * 0.42) / rows);
      s.add('box', 0, y - 0.1, -dp / 2 - 0.22, w * 0.84, 0.08, 0.3, '#8B6B4A');
      for (let j = 0; j < cols; j++) {
        const c = r.pick(['#9B5DE5', '#E3A33B', '#4CC9A4', '#E07A8F', '#7FB6E8']);
        const x = -w * 0.4 + (j * w * 0.8) / (cols - 1);
        if (books) s.add('box', x, y, -dp / 2 - 0.22, 0.7, 0.5 + r.next() * 0.25, 0.3, mix(c, '#ffffff', 0.2), { m: 'glow', n: mix(c, '#FFE2A0', 0.4) });
        else s.add('cyl', x, y, -dp / 2 - 0.22, 0.42, 0.62, 0.42, mix(c, '#ffffff', 0.4), { m: 'glow', n: c });
      }
    }
    s.add('arch', 0, 0.12, -dp / 2 - 0.1, 2.4, 3.2, 0.3, P.accentDark);
    if (books) {
      // The red emergency lantern by the door
      s.add('cyl', 1.9, 0.12, -dp / 2 - 1.0, 0.14, 3.0, 0.14, '#4A3D30');
      s.add('cone4', 1.9, 2.5, -dp / 2 - 1.0, 0.7, 0.8, 0.7, '#E5533C', { m: 'glow', n: '#FF4A3A' });
    }
  },

  // A covered souk: tented stalls by food group round a small dome.
  souk: ({ s, d, P, r, anim }) => {
    const R = d.landmark.r;
    plazaPaving(s, R + 2.5, '#EEDFC6');
    const stripes = [P.accent, '#F4EBDD', mix(P.accent, '#E9C46A', 0.5)];
    let k = 0;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++) {
        if (i === 0 && j === 0) continue;
        const x = i * 3.6, z = j * 3.6;
        s.add('box', x, 0.12, z, 2.6, 1.3, 2.6, '#E3CBA6');
        for (const fx of [-1, 1]) for (const fz of [-1, 1]) s.add('cyl', x + fx * 1.4, 0.12, z + fz * 1.4, 0.16, 2.6, 0.16, '#8B6B4A');
        s.add('cone4', x, 2.72, z, 3.5, 1.8, 3.5, stripes[k++ % 3]);
        for (let c = 0; c < 3; c++) s.add('box', x - 0.8 + c * 0.8, 1.42, z - 1.0, 0.6, 0.3, 0.5, r.pick(['#C9573C', '#E3A33B', '#7FAE73', '#D9C46A', '#F4A261']));
      }
    s.add('cyl', 0, 0.12, 0, 2.8, 3.4, 2.8, '#EAD7B6');
    s.add('dome', 0, 3.52, 0, 2.9, 2.4, 2.9, P.accent);
    s.add('sphere', 0, 5.85, 0, 0.4, 0.4, 0.4, '#F2D06B', { m: 'metal' });
    // Strings of lanterns sway between the tents
    const lanterns = anim('rock', 0, 4.6, 0, { speed: 0.7, amp: 0.03 });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      lanterns.add('sphere', Math.cos(a) * 5.4, -0.3 * Math.abs(Math.sin(a * 2)), Math.sin(a) * 5.4, 0.36, 0.42, 0.36, '#F5E6C4', { m: 'glow', n: i % 2 ? '#FFC766' : '#FF9F5A' });
    }
  },

  // A calm white clinic with an ambulance bay and a rooftop helipad.
  clinic: ({ s, d, P, anim }) => {
    const R = d.landmark.r, H = d.landmark.h;
    plazaPaving(s, R + 2.5, '#EEF1EE');
    const w = R * 2.2, dp = R * 1.6;
    s.add('rbox', 0, 0.12, 0.4, w, H * 0.72, dp, '#F8F8F5');
    s.add('rbox', -w * 0.18, 0.12, -dp / 2 - 0.4, w * 0.5, H * 0.45, 2.4, '#A9CBD0', { m: 'glass' });
    s.add('box', 0, 0.12 + H * 0.15, 0.4, w + 0.06, 0.32, dp + 0.06, P.accent);
    for (let y = 2.4; y < H * 0.72 - 0.5; y += 1.6) {
      s.add('box', 0, 0.12 + y, 0.4 - dp / 2 - 0.03, w * 0.88, 0.7, 0.07, '#A2BCC6', { m: 'glow', n: '#FFEBC0' });
      s.add('box', 0, 0.12 + y, 0.4 + dp / 2 + 0.03, w * 0.88, 0.7, 0.07, '#A2BCC6', { m: 'glow', n: '#FFEBC0' });
    }
    // Helipad
    const top = 0.12 + H * 0.72;
    s.add('cyl', 0, top, 0.4, dp * 0.9, 0.2, dp * 0.9, '#3E4A4C');
    s.add('torus', 0, top + 0.21, 0.4, dp * 0.78, 1, dp * 0.78, '#F4F1EA');
    s.add('box', -0.7, top + 0.21, 0.4, 0.28, 0.04, 2.2, '#F4F1EA');
    s.add('box', 0.7, top + 0.21, 0.4, 0.28, 0.04, 2.2, '#F4F1EA');
    s.add('box', 0, top + 0.21, 0.4, 1.4, 0.04, 0.28, '#F4F1EA');
    const blink = anim('blink', 0, top + 0.2, 0.4, { speed: 1.4 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      blink.add('sphere', Math.cos(a) * dp * 0.45, 0, Math.sin(a) * dp * 0.45, 0.22, 0.22, 0.22, '#7CF0B0', { m: 'glow', n: '#7CF0B0' });
    }
    // Ambulance bay
    s.add('box', w * 0.32, 0.12 + 2.6, -dp / 2 - 1.6, w * 0.4, 0.2, 3.6, '#F8F8F5');
    for (const f of [-1, 1]) s.add('cyl', w * 0.32 + f * w * 0.18, 0.12, -dp / 2 - 3.2, 0.22, 2.6, 0.22, '#D8DBD8');
    s.add('rbox', w * 0.32, 0.12, -dp / 2 - 2.0, 1.5, 1.4, 2.8, '#FBFBF8');
    s.add('box', w * 0.32, 0.62, -dp / 2 - 2.0, 1.54, 0.25, 2.84, P.accent);
    s.add('box', w * 0.32, 1.55, -dp / 2 - 1.6, 0.5, 0.18, 0.3, '#5BB8FF', { m: 'glow', n: '#5BB8FF' });
  },

  // A dispatch tower over a busy depot of vans and scooters, with a live map wall.
  depot: ({ s, d, P, r, anim, look }) => {
    const R = d.landmark.r, H = d.landmark.h;
    plazaPaving(s, R + 3, '#DCD8D0');
    // Depot shed
    s.add('rbox', 0, 0.12, 2.2, R * 2.2, 3.4, R * 1.1, '#CFC7BA');
    for (let i = 0; i < 4; i++) s.add('box', -R * 0.82 + i * (R * 0.55), 3.9, 2.2, R * 0.55, 0.14, R * 1.15, '#8E877C', { rz: 0.38 });
    for (let i = 0; i < 4; i++) s.add('box', -R * 0.82 + i * (R * 0.55), 0.12, 2.2 - R * 0.55 - 0.04, R * 0.4, 2.4, 0.08, P.accent);
    // Dispatch tower with its map wall
    s.add('rbox', -R * 0.55, 0.12, -1.8, 2.6, H * 0.78, 2.6, '#D9D3C7');
    s.add('rbox', -R * 0.55, 0.12 + H * 0.78, -1.8, 4.2, 2.4, 4.2, '#9FC0CF', { m: 'glass' });
    s.add('box', -R * 0.55, 0.12 + H * 0.78 + 2.4, -1.8, 4.6, 0.35, 4.6, P.accent);
    s.add('cyl', -R * 0.55, 0.47 + H * 0.78 + 2.4, -1.8, 0.14, 2.6, 0.14, '#D6DADB');
    s.add('box', -R * 0.55, H * 0.3, -1.8 - 1.34, 2.3, H * 0.4, 0.08, '#2B3A44', { m: 'glow', n: '#203039' });
    for (let i = 0; i < 9; i++) s.add('sphere', -R * 0.55 - 0.9 + (i % 3) * 0.9, H * 0.36 + Math.floor(i / 3) * (H * 0.1), -1.8 - 1.4, 0.22, 0.22, 0.12, r.pick([P.accent, '#F2D06B', '#4CC9A4']), { m: 'glow', n: r.pick(['#FF6B5E', '#FFD27A', '#6BF0C0']) });
    // Parked vans and scooters
    for (let i = 0; i < 5; i++) {
      const x = R * 0.1 + i * 1.7, z = -R * 0.55;
      s.add('rbox', x, 0.12, z, 1.3, 1.25, 2.4, '#F4F1EA');
      s.add('box', x, 0.62, z, 1.34, 0.22, 2.44, P.accent);
      s.add('box', x, 0.72, z - 1.22, 1.1, 0.4, 0.04, '#5E7480', { m: 'glass' });
    }
    for (let i = 0; i < 4; i++) s.add('rbox', R * 0.3 + i * 1.1, 0.12, -R * 0.55 - 2.4, 0.45, 0.6, 1.0, r.pick([P.accent, '#2F5A3C', '#F2D06B']));
    if (look === 'garden') {
      // One big green "all good" light on the tower
      s.add('sphere', -R * 0.55, 0.47 + H * 0.78 + 2.6, -1.8, 1.4, 1.4, 1.4, '#6BD08A', { m: 'glow', n: '#5CF08A' });
    } else {
      const beacon = anim('spin', -R * 0.55, 0.12 + H * 0.78 + 5.2, -1.8, { speed: 1.6 });
      beacon.add('sphere', 0.4, 0, 0, 0.36, 0.36, 0.36, '#FF6B5E', { m: 'glow', n: '#FF4A3A' });
    }
  },

  // A domed counting house with a great brass scale at its centre.
  dome: ({ s, d, P, anim }) => {
    const R = d.landmark.r, H = d.landmark.h;
    plazaPaving(s, R + 3, '#EFE6D0');
    s.add('cyl', 0, 0.12, 0, R * 2.1, 1.0, R * 2.1, '#E2D4B6');
    s.add('cyl', 0, 1.12, 0, R * 1.8, H * 0.32, R * 1.8, '#EEE3CC');
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      s.add('cyl', Math.cos(a) * R * 0.98, 1.12, Math.sin(a) * R * 0.98, 0.42, H * 0.32, 0.42, '#F7F0E0');
    }
    s.add('cyl', 0, 1.12 + H * 0.32, 0, R * 2.0, 0.5, R * 2.0, '#F7F0E0');
    s.add('dome', 0, 1.62 + H * 0.32, 0, R * 1.85, R * 1.1, R * 1.85, mix(P.accent, '#E9C46A', 0.3), { m: 'metal' });
    s.add('cyl', 0, 1.62 + H * 0.32 + R * 1.05, 0, 0.9, 1.2, 0.9, '#F7F0E0');
    s.add('sphere', 0, 2.8 + H * 0.32 + R * 1.05, 0, 0.6, 0.6, 0.6, '#FFE08A', { m: 'glow', n: '#FFD27A' });
    // The great scale, in front, gently weighing
    const sx = 0, sz = -R - 2.6;
    s.add('cyl', sx, 0.12, sz, 1.6, 0.4, 1.6, '#B98A2E', { m: 'metal' });
    s.add('cyl', sx, 0.52, sz, 0.3, 5.2, 0.3, '#C89B3C', { m: 'metal' });
    const beam = anim('rock', sx, 5.7, sz, { speed: 0.45, amp: 0.09 });
    beam.add('box', 0, -0.12, 0, 6.4, 0.24, 0.3, '#C89B3C', { m: 'metal' });
    for (const f of [-1, 1]) {
      beam.add('cyl', f * 3.0, -2.3, 0, 0.05, 2.2, 0.05, '#8D6A28');
      beam.add('cyl', f * 3.0, -2.45, 0, 1.6, 0.16, 1.6, '#D4A74A', { m: 'metal' });
    }
  },

  // A stone archive with a clock tower that strikes at every filing deadline.
  clock: ({ s, d, P, anim, look }) => {
    const R = d.landmark.r, H = d.landmark.h;
    plazaPaving(s, R + 2.5, '#E3E0DA');
    s.add('rbox', 0, 0.12, 1.5, R * 2.3, 4.6, R * 1.2, '#CFCBC4');
    s.add('cone4', 0, 4.72, 1.5, R * 2.36, 2.2, R * 1.26, '#5E666D');
    for (let i = 0; i < 6; i++) s.add('box', -R + 0.4 + i * ((R * 2 - 0.8) / 5), 1.2, 1.5 - R * 0.6 - 0.04, 0.55, 2.2, 0.08, '#8DA2AC', { m: 'glow', n: '#FFD98F' });
    // Tower
    const tx = 0, tz = -1.2;
    s.add('rbox', tx, 0.12, tz, 3.2, H * 0.78, 3.2, '#D6D2CA');
    s.add('box', tx, 0.12 + H * 0.78, tz, 3.7, 0.4, 3.7, '#B9B4AA');
    s.add('rbox', tx, 0.52 + H * 0.78, tz, 3.0, 3.0, 3.0, '#D6D2CA');
    if (look === 'garden') {
      // An open belfry above the clock: four posts, a bell that swings softly, a roof in the district colour
      const by = 3.52 + H * 0.78;
      for (const fx of [-1, 1]) for (const fz of [-1, 1]) s.add('box', tx + fx * 1.25, by, tz + fz * 1.25, 0.4, 2.6, 0.4, '#D6D2CA');
      const bell = anim('rock', tx, by + 2.4, tz, { speed: 0.8, amp: 0.16 });
      bell.add('cyl', 0, -0.4, 0, 0.1, 0.4, 0.1, '#5A4A36');
      bell.add('cone', 0, -1.7, 0, 1.5, 1.4, 1.5, '#C89B3C', { m: 'metal' });
      bell.add('sphere', 0, -1.85, 0, 0.3, 0.3, 0.3, '#8D6A28', { m: 'metal' });
      s.add('cone4', tx, by + 2.6, tz, 3.8, 3.4, 3.8, P.accentDark);
    } else {
      s.add('cone4', tx, 3.52 + H * 0.78, tz, 3.6, 3.8, 3.6, '#5E666D');
    }
    const cy = 2.0 + H * 0.78;
    // Clock faces: discs turned to face out of each side of the tower
    s.add('cyl', tx, cy, tz - 1.5, 2.2, 0.08, 2.2, '#FFF8E8', { m: 'glow', n: '#FFE9B8', rx: Math.PI / 2 });
    s.add('cyl', tx, cy, tz + 1.5, 2.2, 0.08, 2.2, '#FFF8E8', { m: 'glow', n: '#FFE9B8', rx: -Math.PI / 2 });
    s.add('cyl', tx - 1.5, cy, tz, 2.2, 0.08, 2.2, '#FFF8E8', { m: 'glow', n: '#FFE9B8', rz: Math.PI / 2 });
    s.add('cyl', tx + 1.5, cy, tz, 2.2, 0.08, 2.2, '#FFF8E8', { m: 'glow', n: '#FFE9B8', rz: -Math.PI / 2 });
    const hand = anim('wheel', tx, cy, tz - 1.6, { speed: 0.35 });
    hand.add('box', 0, 0, 0, 0.12, 0.95, 0.06, '#2C2A26');
    const hand2 = anim('wheel', tx, cy, tz + 1.6, { speed: 0.35 });
    hand2.add('box', 0, 0, 0, 0.12, 0.95, 0.06, '#2C2A26');
    s.add('box', tx, cy, tz - 1.62, 0.12, 0.7, 0.05, '#2C2A26', { rz: 1.1 });
    s.add('box', tx, cy, tz + 1.62, 0.12, 0.7, 0.05, '#2C2A26', { rz: -1.1 });
  },

  // A columned courthouse with a flag for each country on its steps.
  columns: ({ s, d, P, anim }) => {
    const R = d.landmark.r, H = d.landmark.h;
    plazaPaving(s, R + 2.5, '#E8E6E0');
    const w = R * 2.4, dp = R * 1.7;
    for (let i = 0; i < 3; i++) s.add('box', 0, 0.12 + i * 0.4, -i * 0.35, w + 1.6 - i * 0.5, 0.4, dp + 2.2 - i * 0.7, '#E2DED6');
    const base = 1.32;
    s.add('rbox', 0, base, 0.5, w * 0.9, H * 0.62, dp * 0.8, '#ECE8E0');
    const cols = 8;
    for (let i = 0; i < cols; i++) s.add('cyl', -w * 0.45 + (i * w * 0.9) / (cols - 1), base, -dp / 2 + 0.3, 0.62, H * 0.66, 0.62, '#F7F4EE');
    for (let i = 1; i < 4; i++) for (const f of [-1, 1]) s.add('cyl', f * w * 0.45, base, -dp / 2 + 0.3 + i * (dp * 0.28), 0.62, H * 0.66, 0.62, '#F7F4EE');
    s.add('box', 0, base + H * 0.66, 0.2, w * 0.98, 0.7, dp * 0.98, '#F2EEE6');
    s.add('gable', 0, base + H * 0.66 + 0.7, 0.2, dp * 1.0, H * 0.2, w * 1.0, '#F2EEE6', { ry: Math.PI / 2 });
    s.add('box', 0, base + H * 0.66 + 0.8, -dp / 2 - 0.3, w * 0.4, 0.5, 0.06, P.accent, { m: 'glow', n: P.accentLight });
    s.add('cyl', 0, base + H * 0.66 + 0.7, 0.8, 2.6, 1.0, 2.6, '#ECE8E0');
    s.add('dome', 0, base + H * 0.66 + 1.7, 0.8, 2.6, 1.6, 2.6, P.accent);
    // Flags on the steps
    const flags = [['#00732F', '#FFFFFF', '#000000'], ['#006C35', '#FFFFFF', '#006C35'], ['#8A1538', '#FFFFFF', '#8A1538'], ['#007A3D', '#FFFFFF', '#CE1126'], ['#FF9933', '#FFFFFF', '#138808']];
    flags.forEach((f, i) => {
      const x = -w * 0.5 + (i * w) / (flags.length - 1);
      s.add('cyl', x, 0.12, -dp / 2 - 1.9, 0.12, 6.2, 0.12, '#D8D8D4');
      const fl = anim('rock', x, 5.6, -dp / 2 - 1.9, { speed: 1.4 + i * 0.13, amp: 0.08, phase: i });
      for (let k = 0; k < 3; k++) fl.add('box', 0.85, -k * 0.34, 0, 1.6, 0.34, 0.04, f[k]);
    });
  },

  // A glass workshop with whiteboards for walls and a roadmap mural.
  studio: ({ s, d, P, r, anim, look }) => {
    const R = d.landmark.r, H = d.landmark.h;
    plazaPaving(s, R + 2.5, '#F1EDE5');
    const w = R * 2.3, dp = R * 1.6;
    s.add('box', 0, 0.12, 0, w + 0.4, 0.3, dp + 0.4, '#E6E1D8');
    s.add('rbox', 0, 0.42, 0, w, H * 0.6, dp, '#B8CFD8', { m: 'glass' });
    for (let i = 0; i <= 6; i++) s.add('box', -w / 2 + (i * w) / 6, 0.42, -dp / 2 - 0.05, 0.16, H * 0.6, 0.16, '#3E4A4C');
    s.add('box', 0, 0.42 + H * 0.6, 0, w + 0.5, 0.45, dp + 0.5, '#F7F4EE');
    for (let i = 0; i < 4; i++) s.add('box', -w * 0.36 + i * (w * 0.24), 0.9 + H * 0.6, 0, w * 0.2, 0.12, dp * 0.9, '#C9DCE3', { m: 'glass', rz: 0.4 });
    // Whiteboard walls with sticky notes, inside the glass
    for (const f of [-1, 1]) {
      s.add('box', f * (w / 2 - 0.4), 0.42, 0, 0.12, H * 0.5, dp * 0.8, '#FFFFFF', { m: 'glow', n: '#FFF4DC' });
      for (let k = 0; k < 8; k++) s.add('box', f * (w / 2 - 0.48), 1.2 + (k % 4) * 0.9, -dp * 0.3 + Math.floor(k / 4) * dp * 0.4, 0.04, 0.5, 0.5, r.pick([P.accent, '#F2D06B', '#9AD0C2', '#F4A6A0', '#9B5DE5']));
    }
    // The roadmap mural along the back: lanes of coloured bars
    s.add('box', 0, 0.42, dp / 2 + 0.08, w * 0.94, H * 0.5, 0.1, '#F7F4EE');
    for (let lane = 0; lane < 4; lane++)
      for (let k = 0; k < 3; k++) {
        const len = 1.2 + r.next() * 2.4;
        s.add('box', -w * 0.4 + k * (w * 0.3) + len / 2, 1.0 + lane * (H * 0.1), dp / 2 + 0.16, len, 0.42, 0.05, [P.accent, '#2A9D8F', '#E9C46A', '#264653'][lane], { m: 'glow', n: [P.accentLight, '#7FE0D4', '#FFE7A0', '#9FC4E6'][lane] });
      }
    if (look === 'garden') {
      // Gears turning quietly behind the glass front
      const gears: [number, number, number][] = [[-w * 0.18, 2.2, 0.5], [w * 0.16, 1.5, -0.75]];
      gears.forEach(([gx, rad, speed], i) => {
        const c = i ? '#C89B3C' : P.accent;
        const g = anim('wheel', gx, 0.6 + H * 0.3, -dp / 2 + 0.6, { speed, phase: i });
        g.add('cyl', 0, 0, -0.1, rad * 2, 0.2, rad * 2, c, { m: 'metal', rx: Math.PI / 2 });
        const teeth = Math.round(rad * 5);
        for (let k = 0; k < teeth; k++) {
          const a = (k / teeth) * Math.PI * 2;
          g.add('box', Math.cos(a) * rad, Math.sin(a) * rad - 0.25, -0.1, 0.5, 0.5, 0.2, c, { m: 'metal', rz: a });
        }
      });
    }
  },

  // A harbour with ships setting sail to each country, and the founder's lighthouse above it.
  harbour: ({ s, d, P, anim, lite }) => {
    const R = d.landmark.r, H = d.landmark.h;
    // The basin
    s.add('cyl', 0, 0, 0, (R + 4) * 2, 0.1, (R + 4) * 2, '#CDBF9F');
    s.add('cyl', 0, 0.1, 0, (R + 3.2) * 2, 0.1, (R + 3.2) * 2, '#5E9FBF', { m: 'water' });
    // Piers
    for (const a of [-0.5, 0.5]) s.add('box', Math.sin(a) * R * 0.7, 0.12, -Math.cos(a) * R * 0.7 + R * 0.3, 1.2, 0.35, R * 1.5, '#A88A64', { ry: a });
    // Ships, each bobbing at its mooring
    const hulls = [P.accent, '#C9573C', '#2A9D8F', '#E9C46A'];
    hulls.slice(0, lite ? 3 : 4).forEach((c, i) => {
      const a = -1.1 + i * 0.75;
      const boat = anim('bob', Math.sin(a) * R * 1.05, 0.2, Math.cos(a) * R * 1.05, { speed: 0.9 + i * 0.17, amp: 0.12, phase: i * 1.7 });
      boat.add('rbox', 0, 0, 0, 1.6, 0.9, 4.2, c);
      boat.add('box', 0, 0.9, 0.4, 1.2, 0.9, 1.5, '#F4F1EA');
      boat.add('cyl', 0, 0.9, -0.5, 0.12, 3.6, 0.12, '#8B6B4A');
      boat.add('gable', 0.1, 1.5, -0.6, 0.06, 2.6, 2.0, '#FBF8F0', { ry: Math.PI / 2 });
      boat.add('sphere', 0, 4.5, -0.5, 0.2, 0.2, 0.2, '#FFE29A', { m: 'glow', n: '#FFD27A' });
    });
    // The founder's lighthouse on a rock above the harbour
    const lx = R * 0.2, lz = R * 0.15;
    s.add('cyl6', lx, 0.1, lz, 5.2, 1.6, 5.2, '#9C9282');
    const bands = 6;
    for (let i = 0; i < bands; i++) {
      const t0 = i / bands;
      const dia = 2.6 - t0 * 0.9;
      s.add('cyl', lx, 1.7 + t0 * (H - 6), lz, dia, (H - 6) / bands + 0.02, dia, i % 2 ? '#F7F4EE' : P.accent);
    }
    const top = 1.7 + H - 6;
    s.add('cyl', lx, top, lz, 2.4, 0.3, 2.4, '#3E4A4C');
    s.add('cyl', lx, top + 0.3, lz, 1.5, 1.6, 1.5, '#FFF2C8', { m: 'glow', n: '#FFE08A' });
    s.add('cone', lx, top + 1.9, lz, 1.9, 1.4, 1.9, P.accentDark);
    const beam = anim('spin', lx, top + 1.05, lz, { speed: 0.55, nightOnly: true });
    // Apex at the lamp, opening outward
    beam.add('cone', 14, 0, 0, 3.4, 14, 3.4, '#FFF2C0', { m: 'beam', rz: Math.PI / 2 });
  },

  // A courtyard house: a room for each family member, each with its own door, round a shared garden.
  courtyard: ({ s, d, P, r }) => {
    const R = d.landmark.r + 1.5, H = d.landmark.h;
    plazaPaving(s, R + 2.5, '#EFEBDD');
    const t = 2.8, rh = H * 0.42;
    const wall = mix(r.pick(P.walls), CREAM, 0.3);
    const doors = [P.accent, '#3E7B4F', '#D4A24C', '#8A6BBE'];
    for (let i = 0; i < 4; i++) {
      const f = s.frame(0, 0, (i * Math.PI) / 2);
      const z = R - t / 2;
      if (i === 2) {
        // The front wing opens onto the street through a gateway
        for (const fx of [-1, 1]) {
          f.add('rbox', fx * (R * 0.55 + 0.4), 0.12, z, R * 0.9 - 0.8, rh, t, wall);
          f.add('gable', fx * (R * 0.55 + 0.4), 0.12 + rh, z, R * 0.9 - 0.6, 1.6, t * 1.15, P.roof);
        }
        f.add('arch', 0, 0.12, z, 2.6, rh + 0.6, t * 0.9, P.accentDark);
      } else {
        f.add('rbox', 0, 0.12, z, R * 2, rh, t, wall);
        f.add('gable', 0, 0.12 + rh, z, R * 2.08, 1.8, t * 1.18, P.roof);
        // Its room's door and window face the shared garden
        f.add('box', 0, 0.12, z - t / 2 - 0.03, 0.9, 1.6, 0.08, doors[i]);
        f.add('box', R * 0.45, 1.0, z - t / 2 - 0.03, 0.8, 0.8, 0.08, WIN_DAY, { m: 'glow', n: r.pick(WIN_LIT) });
        f.add('box', -R * 0.45, 1.0, z - t / 2 - 0.03, 0.8, 0.8, 0.08, WIN_DAY, { m: 'glow', n: r.pick(WIN_LIT) });
      }
    }
    // The shared garden: lawn, four flower beds, a tree in the middle and a bench
    const inner = R - t;
    s.add('cyl', 0, 0.12, 0, inner * 2, 0.12, inner * 2, '#9DBE8C');
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      s.add('sphere', Math.cos(a) * inner * 0.65, 0.2, Math.sin(a) * inner * 0.65, 1.2, 0.6, 1.2, FLOWERS[i]);
    }
    s.add('cyl', 0, 0.24, 0, 0.4, 2.4, 0.4, '#8B6B4A');
    s.add('sphere', 0, 2.2, 0, 3.0, 2.6, 3.0, '#5E8C61');
    s.add('box', 0, 0.24, -inner * 0.6, 1.8, 0.45, 0.5, '#A88A64');
  },

  // A sunny playground: a giant puzzle-piece fountain, swings, a slide and a vine-covered pergola.
  playground: ({ s, d, P, r, anim }) => {
    const R = d.landmark.r + 1;
    plazaPaving(s, R + 3, '#F1E6CC');
    s.add('cyl', 0, 0.12, 0, R * 2, 0.08, R * 2, mix(P.accent, '#FFFFFF', 0.7));
    // The fountain: four puzzle pieces, slowly turning, over a pool
    s.add('cyl', 0, 0.12, 0, 6.4, 0.5, 6.4, '#E2D6BE');
    s.add('cyl', 0, 0.55, 0, 5.8, 0.1, 5.8, '#7FB6C8', { m: 'water' });
    const puzzle = anim('spin', 0, 1.0, 0, { speed: 0.2 });
    const cols = [P.accent, '#3E7B4F', '#D4A24C', '#4A6FA5'];
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const cx = Math.cos(a + Math.PI / 4) * 1.15, cz = Math.sin(a + Math.PI / 4) * 1.15;
      puzzle.add('box', cx, 0, cz, 1.6, 1.6, 1.6, cols[i]);
      // The knob that locks into the next piece
      puzzle.add('cyl', cx + Math.cos(a + Math.PI / 2 + Math.PI / 4) * 0.9 * 0.7, 0.4, cz + Math.sin(a + Math.PI / 2 + Math.PI / 4) * 0.9 * 0.7, 0.7, 0.8, 0.7, cols[i]);
    }
    puzzle.add('cyl', 0, 1.6, 0, 0.3, 1.4, 0.3, '#BFE3EE', { m: 'glow', n: '#9BD1FF' });
    // Pergola along the back, covered in vine
    const pz = R * 0.75;
    for (let i = 0; i < 4; i++) for (const f of [-1, 1]) s.add('cyl', -R * 0.6 + i * (R * 0.4), 0.12, pz + f * 1.3, 0.24, 3.4, 0.24, CREAM);
    for (let i = 0; i < 7; i++) s.add('box', -R * 0.65 + i * (R * 0.217), 3.5, pz, 0.18, 0.18, 3.2, CREAM);
    for (let i = 0; i < 9; i++) s.add('sphere', -R * 0.62 + i * (R * 0.155), 3.6, pz + (i % 2 ? 0.6 : -0.6), 1.1, 0.7, 1.1, i % 3 === 2 ? r.pick(FLOWERS) : r.pick(GREENS));
    // Swings, swaying
    const sx = -R * 0.7;
    for (const f of [-1, 1]) s.add('cyl', sx + f * 1.6, 0.12, -R * 0.2, 0.18, 3.4, 0.18, '#5A4A36');
    s.add('box', sx, 3.5, -R * 0.2, 3.6, 0.18, 0.18, '#5A4A36');
    const swing = anim('rock', sx, 3.5, -R * 0.2, { speed: 0.9, amp: 0.25 });
    for (const f of [-0.7, 0.7]) {
      swing.add('box', f, -2.6, 0, 0.05, 2.6, 0.05, '#5A4A36');
      swing.add('box', f, -2.6, 0, 0.7, 0.1, 0.4, cols[f > 0 ? 2 : 0]);
    }
    // A slide on the other side
    const lx = R * 0.7;
    s.add('box', lx, 0.12, -R * 0.15, 1.4, 2.6, 1.4, '#D4A24C');
    s.add('box', lx, 2.72, -R * 0.15, 1.6, 0.18, 1.6, CREAM);
    s.add('box', lx, 1.3, -R * 0.15 - 1.9, 1.0, 0.14, 3.6, P.accent, { rx: 0.62 });
  },

  // Fallback hero: a slender modern spire.
  spire: ({ s, d, P }) => {
    const R = d.landmark.r, H = d.landmark.h;
    plazaPaving(s, R + 2, '#ECE9E2');
    s.add('rbox', 0, 0.12, 0, R * 1.4, H * 0.3, R * 1.4, '#E4E0D8');
    s.add('rbox', 0, 0.12 + H * 0.3, 0, R * 0.9, H * 0.45, R * 0.9, '#9DB8C8', { m: 'glass' });
    s.add('cone4', 0, 0.12 + H * 0.75, 0, R * 0.9, H * 0.25, R * 0.9, P.accent);
  },
};

// ─── scenery ────────────────────────────────────────────────────────────────

function tree(out: Part[], x: number, z: number, k: number, r: Rng, look: CityLook) {
  const s = new Sink(out, -1, x, z, r.next() * Math.PI);
  const trunk = '#8B6B4A';
  const kind = r.next();
  if (kind < 0.45) {
    // Rounded broadleaf
    s.add('cyl', 0, 0, 0, 0.3 * k, 1.3 * k, 0.3 * k, trunk);
    s.add('sphere', 0, 1.0 * k, 0, 2.0 * k, 1.9 * k, 2.0 * k, r.pick(GREENS));
  } else if (kind < 0.8 && look === 'garden') {
    // Blossom tree
    s.add('cyl', 0, 0, 0, 0.26 * k, 1.5 * k, 0.26 * k, trunk);
    s.add('sphere', 0, 1.1 * k, 0, 2.1 * k, 1.8 * k, 2.1 * k, r.pick(GREENS));
    s.add('sphere', 0.5 * k, 2.0 * k, 0.3 * k, 1.1 * k, 0.9 * k, 1.1 * k, r.pick(['#F2C4CE', '#FFFDF8', '#F6D7A7']));
  } else if (kind < 0.8) {
    // Date palm
    s.add('cyl', 0, 0, 0, 0.26 * k, 3.4 * k, 0.26 * k, '#9C7A55', { rz: 0.06 });
    for (let i = 0; i < 6; i++) s.add('box', 0, 3.3 * k, 0, 2.6 * k, 0.1, 0.5 * k, r.pick(['#5E8C61', '#6E9A68', '#4F7F56']), { ry: (i / 6) * Math.PI, rz: 0.32 * (i % 2 ? 1 : -1) });
  } else {
    // Cypress
    s.add('cyl', 0, 0, 0, 0.24 * k, 0.6 * k, 0.24 * k, trunk);
    s.add('cone', 0, 0.4 * k, 0, 1.3 * k, 3.2 * k, 1.3 * k, '#4F7F56');
  }
}

function lamp(out: Part[], x: number, z: number) {
  const s = new Sink(out, -1, x, z, 0);
  s.add('cyl', 0, 0, 0, 0.14, 2.6, 0.14, '#5B6660');
  s.add('sphere', 0, 2.55, 0, 0.42, 0.42, 0.42, '#F1ECE0', { m: 'glow', n: '#FFD08A' });
}

// ─── the whole city ─────────────────────────────────────────────────────────

/** Turns a layout into parts. `lite` (phones) trims windows, trees and spiral detail. */
export function buildCityParts(layout: CityLayout, lite: boolean): CityParts {
  const owners: string[] = [];
  const solid: Part[] = [];
  const decor: Part[] = [];
  const anims: AnimGroup[] = [];

  for (const id of layout.order) {
    const d = layout.districts[id];
    const P = palette(d.style, d.colour, layout.look);
    // Landmark faces the hub (the hub's faces the default camera).
    const yaw = d.hub ? -0.75 * Math.PI : Math.PI / 2 - d.angle;
    const owner = owners.push(`d:${id}`) - 1;
    const s = new Sink(solid, owner, d.x, d.z, yaw);
    const r = seeded(`landmark:${id}`);
    const anim: LandmarkCtx['anim'] = (kind, lx, ly, lz, o = {}) => {
      const w = s.world;
      const cos = Math.cos(w.yaw), sin = Math.sin(w.yaw);
      const g: AnimGroup = {
        kind,
        x: w.x + lx * cos + lz * sin,
        y: ly,
        z: w.z - lx * sin + lz * cos,
        yaw: w.yaw,
        speed: o.speed ?? 1,
        amp: o.amp ?? 0.1,
        phase: o.phase ?? 0,
        parts: [],
        nightOnly: o.nightOnly,
      };
      anims.push(g);
      return new Sink(g.parts, -1, 0, 0, 0);
    };
    LANDMARKS[d.kind]({ s, d, P, r, lite, look: layout.look, anim });
  }

  for (const b of Object.values(layout.buildings)) {
    const d = layout.districts[b.districtId];
    const P = palette(d.style, d.colour, layout.look);
    const owner = owners.push(b.key) - 1;
    const s = new Sink(solid, owner, b.x, b.z, b.rot);
    BUILDINGS[d.style](s, b, P, seeded(b.key), lite);
  }

  const tr = seeded('trees');
  const trees = lite ? layout.trees.slice(0, Math.round(layout.trees.length * 0.55)) : layout.trees;
  for (const [x, z, k] of trees) tree(decor, x, z, k, tr, layout.look);
  if (layout.look === 'garden') {
    // Clumps of flowers under every third tree
    const fr = seeded('flowers');
    trees.forEach(([x, z], i) => {
      if (i % 3) return;
      const a = fr.next() * Math.PI * 2;
      for (let k = 0; k < 3; k++) decor.push({ g: 'sphere', m: 'solid', x: x + Math.cos(a + k) * 1.6, y: 0, z: z + Math.sin(a + k) * 1.6, sx: 0.7, sy: 0.45, sz: 0.7, rx: 0, ry: 0, rz: 0, c: fr.pick(FLOWERS), o: -1 });
    });
  }
  for (const [x, z] of lite ? layout.lamps.filter((_, i) => i % 2 === 0) : layout.lamps) lamp(decor, x, z);

  return { owners, solid, decor, anims };
}

/** Where a name pill floats: above a building's roof or a landmark's top. */
export function labelAnchor(layout: CityLayout, id: string): [number, number, number] {
  const b = layout.buildings[id];
  if (b) return [b.x, b.h + 2.4, b.z];
  const d = layout.districts[id];
  return d ? [d.x, d.landmark.h + 4, d.z] : [0, 0, 0];
}
