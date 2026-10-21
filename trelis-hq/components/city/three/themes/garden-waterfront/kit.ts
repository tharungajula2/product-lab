import type { CityLayout } from '@/lib/cities/layout';
import { LAND, PLAN_YAW, SPECS, TREE, W, type Plot, type Spec, type WaterfrontExtras } from '@/lib/cities/themes/garden-waterfront';
import { mix, seeded, shade, Sink, WIN_DAY, WIN_LIT, WIN_OFF, type AnimGroup, type AnimKind, type CityParts, type Part, type Rng } from '../../parts';

// Theme "garden-waterfront" kit (Trelis): one architecture in three dialects.
//   Harbour: cream stone and timber, arcades on the ground floor, terracotta gables to the sea.
//   Garden: glass and timber, white floor slabs, a line of colour under every floor, green terraces.
//   Old Town: warm stucco and cream stone, shutters, hipped terracotta roofs, cypresses.
// Every building is a stack of storeys: an active building has one storey per floor (one note), each
// its own clickable owner with lit windows; a reserved one has dim windows and a "Coming soon" sign.
// Scenery: the plaza and its quay, the fountain, the lighthouse on its breakwater, bridges, the park
// and its pond, vineyard terraces, umbrella pines, round trees, cypresses, olives, lamps, benches.

const STONE = '#E4D9C2';
const STONE_D = '#CDBF9F';
const STONE_DD = '#B8A985';
const CREAM = ['#F3E9D3', '#EFE2C6', '#F5EDDC'];
const STUCCO = ['#EBD3A6', '#E6C795', '#EFDDB9', '#E2BC8A', '#F2E4C6'];
const TERRACOTTA = ['#B9653F', '#C27047', '#AD5B3A', '#B8693F'];
const TIMBER = '#9C6B44';
const TIMBER_D = '#7A5236';
const SLAB = '#F6F2EA';
const GLASS = '#A9C3C8';
const IRON = '#3A4440';
const PAVE = '#E3D8C0';
const PAVE_LINE = '#D3C6A9';
const GREENS = ['#6F9A4E', '#7FA85A', '#5E8A45', '#89AE62'];
const LEAF = ['#5E8A45', '#6B9650', '#7AA35A', '#557E40'];
const PINE = ['#4F7340', '#5A7E47', '#46683A'];
const CYPRESS = ['#3F5E3A', '#456641', '#3A5636'];
const OLIVE = ['#9AA97A', '#A7B38A', '#8C9C6E'];
const VINE = ['#6F8F48', '#7C9A4E', '#678642'];
const FLOWERS = ['#E9A6B5', '#F2D06B', '#B9A6E9', '#F4A261', '#FFFDF8', '#E76F51'];
const WATER = '#86B9C9';
const DIM_DAY = '#66757B';

// ─── shared bits ────────────────────────────────────────────────────────────

interface Ctx {
  r: Rng;
  lite: boolean;
  /** Active: lit windows. Reserved: dim. */
  lit: boolean;
  colour: string;
}

function pane(c: Ctx): { c: string; n: string } {
  if (c.lit) return { c: WIN_DAY, n: c.r.next() < 0.12 ? WIN_OFF : c.r.pick(WIN_LIT) };
  return { c: DIM_DAY, n: c.r.next() < 0.86 ? '#232A30' : '#6E5C3E' };
}

/** A window on a face. face 0 front (-z), 1 back, 2 left (-x), 3 right (+x); `t` is along the face. */
function win(s: Sink, c: Ctx, face: number, w: number, d: number, t: number, y: number, ww: number, wh: number, frame?: string) {
  const p = pane(c);
  const across = face < 2;
  const place = (k: number): [number, number] =>
    face === 0 ? [t, -d / 2 - k] : face === 1 ? [t, d / 2 + k] : face === 2 ? [-w / 2 - k, t] : [w / 2 + k, t];
  const [x, z] = place(0.05);
  s.add('box', x, y, z, across ? ww : 0.08, wh, across ? 0.08 : ww, p.c, { m: 'glow', n: p.n });
  if (frame) {
    const [fx, fz] = place(0.02);
    s.add('box', fx, y - 0.12, fz, across ? ww + 0.3 : 0.08, wh + 0.24, across ? 0.08 : ww + 0.3, frame);
  }
}

/** Evenly spaced windows on all four faces of a w × d storey. */
function ring(s: Sink, c: Ctx, w: number, d: number, y: number, ww: number, wh: number, step: number, frame?: string, skipFrontMiddle = false) {
  for (const face of [0, 1, 2, 3]) {
    const len = face < 2 ? w : d;
    const n = Math.max(1, Math.floor((len - 0.6) / step));
    const gap = len / n;
    for (let i = 0; i < n; i++) {
      if (skipFrontMiddle && face === 0 && n > 2 && i === Math.floor(n / 2)) continue;
      if (c.lite && face === 1 && i % 2) continue;
      win(s, c, face, w, d, -len / 2 + gap * (i + 0.5), y, ww, wh, frame);
    }
  }
}

function hippedRoof(s: Sink, y: number, w: number, d: number, c: string, z = 0) {
  s.add('box', 0, y, z, w + 0.6, 0.2, d + 0.6, shade(c, -0.14));
  s.add('cone4', 0, y + 0.2, z, w * 1.12, Math.min(2.6, 0.9 + Math.min(w, d) * 0.24), d * 1.12, c);
}

/** A gable roof with its ridge front-to-back, so the gable end faces the street. */
function frontGable(s: Sink, y: number, w: number, d: number, h: number, c: string, x = 0, z = 0) {
  s.add('box', x, y, z, w + 0.5, 0.2, d + 0.5, shade(c, -0.14));
  s.add('gable', x, y + 0.2, z, d * 1.08, h, w * 1.12, c, { ry: Math.PI / 2 });
}

function shutters(s: Sink, c: Ctx, x: number, y: number, z: number, colour: string) {
  win(s, c, 0, 0, -z * 2, x, y, 0.66, 1.05);
  for (const f of [-1, 1]) s.add('box', x + f * 0.55, y, z - 0.07, 0.4, 1.1, 0.06, colour);
  s.add('box', x, y - 0.14, z - 0.12, 0.86, 0.1, 0.24, STONE);
}

function lamp(s: Sink, x: number, z: number, h = 3.4) {
  s.add('cyl', x, 0, z, 0.32, 0.3, 0.32, IRON);
  s.add('cyl', x, 0.3, z, 0.13, h - 0.3, 0.13, IRON);
  s.add('box', x, h - 0.05, z, 0.46, 0.58, 0.46, '#F6E7C4', { m: 'glow', n: '#FFC766' });
  s.add('cone4', x, h + 0.53, z, 0.62, 0.32, 0.62, IRON);
}

function shrubs(s: Sink, r: Rng, x: number, y: number, z: number, len: number, deep: number, n: number) {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : -len / 2 + (len * i) / (n - 1);
    const k = 0.6 + r.next() * 0.5;
    s.add('sphere', x + t, y, z + (r.next() - 0.5) * deep * 0.4, k * 1.3, k, k * 1.3, r.next() < 0.18 ? r.pick(FLOWERS) : r.pick(GREENS));
  }
}

// ─── storeys, per style ─────────────────────────────────────────────────────

type StoreyFn = (s: Sink, c: Ctx, i: number, n: number, y: number, sp: Spec, accent: string) => void;
type CapFn = (s: Sink, c: Ctx, n: number, top: number, sp: Spec, anim: AnimFn) => void;
type AnimFn = (s: Sink, kind: AnimKind, lx: number, ly: number, lz: number, o?: { speed?: number; amp?: number; phase?: number; nightOnly?: boolean }) => Sink;

/** Harbour: a stone ground floor with an arcade, cream storeys above with timber-framed windows. */
const harbourStorey: StoreyFn = (s, c, i, n, y, sp, accent) => {
  const { w, d, storey: h } = sp;
  const wall = i === 0 ? STONE : CREAM[(i + (c.lit ? 0 : 1)) % CREAM.length];
  s.add('box', 0, y, 0, w, h, d, wall);
  for (const fx of [-1, 1]) for (const fz of [-1, 1]) s.add('box', fx * (w / 2 - 0.22), y, fz * (d / 2 - 0.22), 0.5, h, 0.5, STONE_D);
  s.add('box', 0, y + h - 0.24, 0, w + 0.32, 0.24, d + 0.32, STONE_D);
  if (i === 0) {
    const arches = Math.max(2, Math.round(w / 3.2));
    for (let k = 0; k < arches; k++) {
      const x = -w / 2 + (w / arches) * (k + 0.5);
      s.add('arch', x, y, -d / 2 - 0.1, w / arches - 0.1, h - 0.3, 0.28, STONE_D);
      const p = pane(c);
      s.add('box', x, y, -d / 2 + 0.06, (w / arches) * 0.5, h * 0.62, 0.06, p.c, { m: 'glow', n: p.n });
    }
    ring(s, { ...c, lite: true }, w, d, y + 0.8, 0.8, 1.3, 2.6, TIMBER, true);
    // The name board over the arcade, in the building's colour
    if (c.lit) s.add('box', 0, y + h - 0.62, -d / 2 - 0.2, Math.min(w * 0.55, 6), 0.42, 0.1, accent);
  } else {
    ring(s, c, w, d, y + 0.75, 0.8, 1.45, 2.1, TIMBER);
    // A timber balcony on every other floor
    if (i % 2 === 0) {
      s.add('box', 0, y + 0.05, -d / 2 - 0.55, w * 0.42, 0.14, 1.1, TIMBER_D);
      s.add('box', 0, y + 0.19, -d / 2 - 1.08, w * 0.42, 0.85, 0.06, TIMBER);
      if (!c.lite) shrubs(s, c.r, 0, y + 0.2, -d / 2 - 0.95, w * 0.36, 0.3, 3);
    }
  }
};

const harbourCap = (hall: boolean): CapFn => (s, c, n, top, sp, anim) => {
  const { w, d } = sp;
  const roof = c.r.pick(TERRACOTTA);
  const gh = hall ? 3.8 : Math.min(3.2, 1.2 + w * 0.2);
  frontGable(s, top, w, d, gh, roof);
  // An oculus in the gable end
  const p = pane(c);
  s.add('cyl', 0, top + gh * 0.32, -d / 2 - 0.2, 1.1, 0.1, 1.1, p.c, { m: 'glow', n: p.n, rx: Math.PI / 2 });
  s.add('torus', 0, top + gh * 0.32 + 0.55, -d / 2 - 0.26, 1.3, 1.3, 1.3, STONE_D, { rx: Math.PI / 2 });
  if (hall) {
    // A lantern cupola on the ridge with a flag
    const cy = top + gh * 0.72;
    s.add('box', 0, cy, 0, 2.4, 2.2, 2.4, CREAM[0]);
    for (const k of [0, 1, 2, 3]) {
      const f = s.frame(0, 0, (k * Math.PI) / 2, cy + 0.3);
      const q = pane(c);
      f.add('box', 0, 0, -1.23, 1.1, 1.3, 0.06, q.c, { m: 'glow', n: q.n });
    }
    hippedRoof(s, cy + 2.2, 2.4, 2.4, shade(roof, 0.06));
    s.add('cyl', 0, cy + 4.2, 0, 0.08, 2.6, 0.08, IRON);
    const flag = anim(s, 'rock', 0, cy + 6.3, 0, { speed: 1.4, amp: 0.12 });
    flag.add('box', 0.75, -0.5, 0, 1.5, 0.9, 0.05, c.colour);
  } else {
    // A hoist beam under the gable, as on old warehouses
    s.add('box', 0, top + gh * 0.08, -d / 2 - 0.8, 0.22, 0.22, 1.6, TIMBER_D);
    s.add('box', 0, top + gh * 0.08 - 0.9, -d / 2 - 1.5, 0.04, 0.9, 0.04, IRON);
  }
};

/** Garden: a white floor slab, glass between timber fins, a line of colour under the slab. */
const gardenStorey: StoreyFn = (s, c, i, n, y, sp, accent) => {
  const tower = sp === SPECS['garden-tower'];
  const inset = tower ? (i >= Math.ceil(n * 0.8) && n > 4 ? 1.6 : i >= Math.ceil(n * 0.5) && n > 3 ? 0.8 : 0) : 0;
  const w = sp.w - inset * 2, d = sp.d - inset * 2, h = sp.storey;
  s.add('box', 0, y, 0, w + 0.6, 0.36, d + 0.6, SLAB);
  s.add('box', 0, y + 0.02, 0, w + 0.64, 0.12, d + 0.64, accent);
  s.add('box', 0, y + 0.36, 0, w - 0.3, h - 0.36, d - 0.3, GLASS, { m: 'glass' });
  const step = 1.55;
  for (const face of [0, 1, 2, 3]) {
    const len = face < 2 ? w : d;
    const k = Math.max(2, Math.floor(len / step));
    const gap = len / k;
    for (let j = 0; j < k; j++) {
      const t = -len / 2 + gap * (j + 0.5);
      win(s, c, face, w - 0.3, d - 0.3, t, y + 0.62, gap - 0.42, h - 1.0);
      if (c.lite && j % 2) continue;
      // Timber fins between the panes
      const ft = -len / 2 + gap * j;
      if (j === 0) continue;
      if (face === 0) s.add('box', ft, y + 0.36, -d / 2 + 0.1, 0.16, h - 0.36, 0.55, TIMBER);
      else if (face === 1) s.add('box', ft, y + 0.36, d / 2 - 0.1, 0.16, h - 0.36, 0.55, TIMBER);
      else if (face === 2) s.add('box', -w / 2 + 0.1, y + 0.36, ft, 0.55, h - 0.36, 0.16, TIMBER);
      else s.add('box', w / 2 - 0.1, y + 0.36, ft, 0.55, h - 0.36, 0.16, TIMBER);
    }
  }
  // Green terraces: on the ledge where the tower steps back, and planters every third floor.
  const prevInset = tower ? (i - 1 >= Math.ceil(n * 0.8) && n > 4 ? 1.6 : i - 1 >= Math.ceil(n * 0.5) && n > 3 ? 0.8 : 0) : 0;
  if (i > 0 && inset > prevInset) {
    for (const f of [-1, 1]) {
      s.add('box', 0, y, f * (d / 2 + 0.75), w + 1.2, 0.5, 0.7, '#D9D2C0');
      shrubs(s, c.r, 0, y + 0.45, f * (d / 2 + 0.75), w, 0.5, c.lite ? 3 : 6);
    }
  } else if (i % 3 === 1 && !c.lite) {
    s.add('box', -w / 2 + 1.4, y + 0.36, -d / 2 - 0.55, 2.4, 0.45, 0.6, '#D9D2C0');
    shrubs(s, c.r, -w / 2 + 1.4, y + 0.75, -d / 2 - 0.55, 2.0, 0.4, 3);
  }
};

const gardenCap = (tower: boolean): CapFn => (s, c, n, top, sp, anim) => {
  const inset = tower && n > 4 ? 1.6 : tower && n > 3 ? 0.8 : 0;
  const w = sp.w - inset * 2, d = sp.d - inset * 2;
  // The roof garden
  s.add('box', 0, top, 0, w + 0.6, 0.4, d + 0.6, SLAB);
  s.add('box', 0, top + 0.4, 0, w - 0.4, 0.35, d - 0.4, '#7E9E58');
  if (!tower) {
    shrubs(s, c.r, 0, top + 0.7, -d / 4, w * 0.7, 0.4, 3);
    s.add('cyl', w * 0.22, top + 0.75, d * 0.18, 0.28, 0.9, 0.28, TIMBER_D);
    s.add('sphere', w * 0.22, top + 1.4, d * 0.18, 2.0, 1.8, 2.0, c.r.pick(LEAF));
    s.add('box', -w * 0.25, top + 0.75, d * 0.2, 2.2, 1.6, 2.0, '#E9E3D3');
    return;
  }
  for (const [x, z] of [[-w * 0.26, -d * 0.24], [w * 0.24, d * 0.22], [-w * 0.2, d * 0.26]]) {
    s.add('cyl', x, top + 0.75, z, 0.3, 1.3, 0.3, TIMBER_D);
    s.add('sphere', x, top + 1.6, z, 2.4, 2.1, 2.4, c.r.pick(LEAF));
  }
  // A timber lattice crown: four posts and rings of beams, lit from inside at night
  const ch = sp.roof - 3.4;
  const cw = w - 1.6;
  for (const fx of [-1, 1]) for (const fz of [-1, 1]) s.add('box', fx * cw / 2, top + 0.75, fz * cw / 2, 0.42, ch, 0.42, TIMBER);
  for (let k = 1; k <= 4; k++) {
    const yy = top + 0.75 + (ch * k) / 4 - 0.2;
    for (const f of [-1, 1]) {
      s.add('box', 0, yy, f * cw / 2, cw, 0.22, 0.26, TIMBER);
      s.add('box', f * cw / 2, yy, 0, 0.26, 0.22, cw, TIMBER);
    }
  }
  s.add('box', 0, top + 0.75, 0, cw * 0.5, ch * 0.62, cw * 0.5, '#F3E2B5', { m: 'glow', n: '#FFD27A' });
  s.add('cyl', 0, top + 0.75 + ch * 0.62, 0, 0.5, ch * 0.38 + 2.2, 0.5, SLAB);
  s.add('cone', 0, top + 0.75 + ch + 2.2, 0, 0.5, 1.4, 0.5, SLAB);
  const tip = anim(s, 'blink', 0, top + 0.75 + ch + 3.6, 0, { speed: 0.8 });
  tip.add('sphere', 0, 0, 0, 0.6, 0.6, 0.6, '#FF8A73', { m: 'glow', n: '#FF5A4A' });
};

/** Old Town: warm stucco on a stone ground floor, shuttered windows, a cornice between floors. */
const oldTownStorey: StoreyFn = (s, c, i, n, y, sp, accent) => {
  const { w, d, storey: h } = sp;
  const wall = i === 0 ? '#DCCFB4' : STUCCO[(i * 2 + (c.lit ? 1 : 3)) % STUCCO.length];
  s.add('box', 0, y, 0, w, h, d, wall);
  for (const fx of [-1, 1]) for (const fz of [-1, 1]) s.add('box', fx * (w / 2 - 0.14), y, fz * (d / 2 - 0.14), 0.32, h, 0.32, shade(wall, -0.09));
  if (i > 0) s.add('box', 0, y - 0.08, 0, w + 0.2, 0.18, d + 0.2, STONE);
  const shutter = mix(accent, '#6B7A58', 0.3);
  const cols = Math.max(2, Math.floor(w / 2.6));
  for (let k = 0; k < cols; k++) {
    const x = -w / 2 + (w / cols) * (k + 0.5);
    if (i === 0 && k === Math.floor(cols / 2)) {
      s.add('arch', x, y, -d / 2 - 0.05, 1.7, 2.4, 0.18, STONE_D);
      s.add('box', x, y, -d / 2 + 0.02, 1.0, 1.9, 0.08, '#5A3E2B');
      continue;
    }
    shutters(s, c, x, y + h * 0.42, -d / 2, shutter);
  }
  // Side and back windows
  for (const face of [1, 2, 3]) {
    const len = face === 1 ? w : d;
    const k = Math.max(1, Math.floor(len / 3));
    for (let j = 0; j < k; j++) if (!(c.lite && j % 2)) win(s, c, face, w, d, -len / 2 + (len / k) * (j + 0.5), y + h * 0.42, 0.62, 0.95);
  }
  if (i > 0 && i % 2 === 1 && c.lit) {
    s.add('box', 0, y + 0.02, -d / 2 - 0.45, 2.2, 0.12, 0.9, STONE);
    s.add('box', 0, y + 0.14, -d / 2 - 0.88, 2.2, 0.75, 0.05, IRON);
  }
};

const oldTownCap: CapFn = (s, c, n, top, sp) => {
  const { w, d } = sp;
  const roof = c.r.pick(TERRACOTTA);
  hippedRoof(s, top, w, d, roof);
  s.add('box', w * 0.26, top, d * 0.18, 0.5, 1.9, 0.5, '#CDBF9F');
  s.add('box', w * 0.26, top + 1.9, d * 0.18, 0.7, 0.14, 0.7, roof);
  for (const f of [-1, 1]) {
    s.add('cyl', f * 1.3, 0, -d / 2 - 0.7, 0.55, 0.5, 0.55, '#B8693F');
    s.add('sphere', f * 1.3, 0.45, -d / 2 - 0.7, 0.66, 0.6, 0.66, c.r.pick(FLOWERS));
  }
};

/** The villa's courtyard, wings, belvedere, cypresses and pergola: the Old Town's landmark. */
function villaGrounds(s: Sink, c: Ctx, n: number, top: number, sp: Spec, anim: AnimFn) {
  const { w, d } = sp;
  const roof = TERRACOTTA[0];
  hippedRoof(s, top, w, d, roof);
  // Belvedere on the roof
  const by = top + 1.6;
  s.add('box', 0, by, 0.6, 3.6, 2.6, 3.6, '#EBCB98');
  for (const k of [0, 1, 2, 3]) {
    const f = s.frame(0, 0.6, (k * Math.PI) / 2, by + 0.3);
    f.add('arch', 0, 0, -1.83, 2.4, 2.0, 0.1, '#F3E4C4');
    const p = pane(c);
    f.add('box', 0, 0, -1.76, 1.2, 1.3, 0.05, p.c, { m: 'glow', n: p.n });
  }
  hippedRoof(s, by + 2.6, 3.6, 3.6, TERRACOTTA[2], 0.6);
  s.add('cyl', 0, by + 4.9, 0.6, 0.07, 1.8, 0.07, IRON);
  const flag = anim(s, 'rock', 0, by + 6.5, 0.6, { speed: 1.2, amp: 0.12 });
  flag.add('box', 0.6, -0.45, 0, 1.2, 0.75, 0.05, c.colour);
  // Two wings forward round the courtyard
  const wy = 0.9 + 2 * 3.3;
  for (const f of [-1, 1]) {
    const x = f * (w / 2 + 1.7);
    s.add('box', x, 0, -d / 2 - 2.0, 3.4, wy, 9.5, '#E9CE9F');
    s.add('box', x, 0, -d / 2 - 2.0, 3.6, 0.9, 9.7, '#DCCFB4');
    s.add('gable', x, wy, -d / 2 - 2.0, 9.9, 1.6, 3.9, TERRACOTTA[1], { ry: Math.PI / 2 });
    for (let k = 0; k < 3; k++) {
      const z = -d / 2 + 2.0 - k * 3.0;
      for (const yy of [2.3, 5.5]) {
        const p = pane(c);
        s.add('box', x - f * 1.74, yy, z, 0.08, 1.0, 0.66, p.c, { m: 'glow', n: p.n });
        s.add('box', x - f * 1.77, yy, z - 0.55, 0.06, 1.05, 0.38, mix(c.colour, '#6B7A58', 0.3));
        s.add('box', x - f * 1.77, yy, z + 0.55, 0.06, 1.05, 0.38, mix(c.colour, '#6B7A58', 0.3));
      }
    }
  }
  // The courtyard: paving, a small fountain, lemon trees in pots, the gate in a low wall
  const cz = -d / 2 - 3.6;
  s.add('box', 0, 0, cz, w + 0.2, 0.14, 7.0, PAVE);
  s.add('cyl6', 0, 0.14, cz, 2.6, 0.55, 2.6, STONE);
  s.add('cyl', 0, 0.62, cz, 2.2, 0.06, 2.2, WATER, { m: 'water' });
  s.add('cyl', 0, 0.14, cz, 0.4, 1.4, 0.4, STONE);
  for (const [x, z] of [[-w * 0.32, cz - 1.8], [w * 0.32, cz - 1.8], [-w * 0.32, cz + 2.0], [w * 0.32, cz + 2.0]]) {
    s.add('cyl', x, 0.14, z, 0.9, 0.75, 0.9, '#B8693F');
    s.add('sphere', x, 0.85, z, 1.4, 1.3, 1.4, '#5E8A45');
    s.add('sphere', x + 0.25, 1.5, z - 0.3, 0.28, 0.28, 0.28, '#F2D06B');
  }
  const gz = -d / 2 - 7.2;
  for (const f of [-1, 1]) s.add('box', f * (w / 4 + 1.0), 0, gz, w / 2 - 2.0, 1.5, 0.6, '#DCCFB4');
  s.add('arch', 0, 0, gz, 3.2, 3.4, 0.7, STONE_D);
  for (const f of [-1, 1]) cypress(s, f * 3.0, gz - 1.6, 1.05);
  // A pergola with vines along one side, barrels by the cellar door
  const px = -w / 2 - 5.2;
  for (const z of [-2.5, 0.5, 3.5]) for (const f of [-1, 1]) s.add('cyl', px + f * 1.2, 0, z, 0.18, 2.6, 0.18, TIMBER);
  for (let k = 0; k < 4; k++) s.add('box', px, 2.6, -2.6 + k * 2.1, 3.0, 0.12, 0.14, TIMBER);
  if (!c.lite) for (let k = 0; k < 6; k++) s.add('sphere', px - 0.6 + (k % 2) * 1.2, 2.5, -2.6 + k * 1.25, 1.3, 0.6, 1.2, c.r.pick(VINE));
  for (let k = 0; k < 3; k++) s.add('cyl', w / 2 + 4.4, 0.55, -1 + k * 1.15, 1.0, 1.1, 1.0, '#8A5A36', { rz: Math.PI / 2 });
}

function cypress(s: Sink, x: number, z: number, k: number, c = CYPRESS[0]) {
  s.add('cyl', x, 0, z, 0.26 * k, 0.7 * k, 0.26 * k, TIMBER_D);
  s.add('cone', x, 0.5 * k, z, 1.4 * k, 5.4 * k, 1.4 * k, c);
  s.add('cone', x, 0.2 * k, z, 1.6 * k, 2.6 * k, 1.6 * k, c);
}

const STOREYS: Record<Plot['style'], StoreyFn> = {
  'harbour-hall': harbourStorey,
  harbour: harbourStorey,
  'garden-tower': gardenStorey,
  garden: gardenStorey,
  villa: oldTownStorey,
  'old-town': oldTownStorey,
};

const CAPS: Record<Plot['style'], CapFn> = {
  'harbour-hall': harbourCap(true),
  harbour: harbourCap(false),
  'garden-tower': gardenCap(true),
  garden: gardenCap(false),
  villa: villaGrounds,
  'old-town': oldTownCap,
};

/** Where a reserved building's "Coming soon" sign stands: world x, z, ground y, yaw. Shared with the sign faces. */
export function signPose(p: Plot): { x: number; y: number; z: number; yaw: number } {
  const sp = SPECS[p.style];
  const yaw = PLAN_YAW + p.facing + Math.PI;
  const lx = sp.w / 2 + 1.9, lz = -sp.d / 2 + 0.9;
  const [ox, oz] = W(p.u, p.v);
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  return { x: ox + lx * cos + lz * sin, y: p.y, z: oz - lx * sin + lz * cos, yaw };
}
/** Board size and height of the sign face (the posts and frame are parts). */
export const SIGN = { w: 3.0, h: 0.95, y: 1.75 };

// ─── scenery ────────────────────────────────────────────────────────────────

function tree(out: Part[], x: number, y: number, z: number, k: number, kind: number, r: Rng) {
  const s = new Sink(out, -1, x, z, r.next() * Math.PI * 2, y);
  if (kind === TREE.cypress) {
    cypress(s, 0, 0, k, r.pick(CYPRESS));
  } else if (kind === TREE.olive) {
    s.add('cyl', 0, 0, 0, 0.42 * k, 1.3 * k, 0.42 * k, '#7C6A55', { rz: 0.18 });
    s.add('sphere', 0, 1.2 * k, 0, 2.6 * k, 1.4 * k, 2.4 * k, r.pick(OLIVE));
    s.add('sphere', 0.6 * k, 1.8 * k, 0.3 * k, 1.7 * k, 1.0 * k, 1.6 * k, r.pick(OLIVE));
  } else if (kind === TREE.pine) {
    // An umbrella pine: a tall leaning trunk and a flat, wide crown
    s.add('cyl', 0, 0, 0, 0.42 * k, 4.6 * k, 0.42 * k, '#7A5A40', { rz: 0.1 });
    s.add('sphere', 0.35 * k, 4.2 * k, 0, 5.4 * k, 1.5 * k, 5.0 * k, r.pick(PINE));
    s.add('sphere', 0.9 * k, 4.9 * k, 0.4 * k, 3.4 * k, 1.1 * k, 3.2 * k, r.pick(PINE));
  } else {
    s.add('cyl', 0, 0, 0, 0.36 * k, 1.6 * k, 0.36 * k, '#7A5A40');
    s.add('sphere', 0, 1.2 * k, 0, 3.2 * k, 2.8 * k, 3.2 * k, r.pick(LEAF));
    s.add('sphere', 0.5 * k, 2.4 * k, 0.3 * k, 2.0 * k, 1.8 * k, 2.0 * k, r.pick(LEAF));
  }
}

function fountain(s: Sink, k: number, anim: AnimFn) {
  s.add('cyl6', 0, 0, 0, 7.2 * k, 0.7, 7.2 * k, STONE);
  s.add('cyl', 0, 0.7, 0, 6.4 * k, 0.08, 6.4 * k, WATER, { m: 'water' });
  s.add('cyl', 0, 0, 0, 0.9 * k, 2.8 * k, 0.9 * k, STONE);
  s.add('cyl', 0, 2.8 * k, 0, 2.8 * k, 0.4, 2.8 * k, STONE);
  s.add('cyl', 0, 2.8 * k + 0.4, 0, 2.4 * k, 0.06, 2.4 * k, WATER, { m: 'water' });
  s.add('cyl', 0, 2.8 * k + 0.4, 0, 0.4 * k, 1.3 * k, 0.4 * k, STONE);
  s.add('sphere', 0, 4.1 * k + 0.4, 0, 0.6 * k, 0.6 * k, 0.6 * k, STONE_D);
  const jet = anim(s, 'bob', 0, 2.8 * k + 0.5, 0, { speed: 1.6, amp: 0.04 });
  jet.add('cone', 0, 0, 0, 1.2 * k, 1.5 * k, 1.2 * k, '#CFE6EE', { m: 'glow', n: '#9BC9DA' });
}

function boat(s: Sink, r: Rng, sail: boolean) {
  const hull = r.pick(['#F4F1EA', '#2F5A3C', '#B5533C', '#4A6FA5', '#E9D7B0']);
  s.add('rbox', 0, 0, 0, 1.5, 0.8, 4.0, hull);
  s.add('box', 0, 0.62, 0, 1.25, 0.12, 3.6, '#B48A5E');
  if (sail) {
    s.add('cyl', 0, 0.7, -0.3, 0.1, 4.2, 0.1, TIMBER_D);
    s.add('gable', 0, 1.0, 0.2, 0.06, 3.4, 2.2, '#FBF8F0');
  } else {
    s.add('box', 0, 0.7, 0.6, 1.0, 0.8, 1.2, '#F4F1EA');
  }
}

/** Builds the whole city as parts. `lite` (phones) trims windows, trees and detail. */
export function buildWaterfrontParts(layout: CityLayout, lite: boolean): CityParts {
  const owners: string[] = [];
  const solid: Part[] = [];
  const decor: Part[] = [];
  const anims: AnimGroup[] = [];
  const H = layout.height;
  const ex = layout.extras as unknown as WaterfrontExtras;

  const anim: AnimFn = (s, kind, lx, ly, lz, o = {}) => {
    const w = s.world;
    const cos = Math.cos(w.yaw), sin = Math.sin(w.yaw);
    const g: AnimGroup = {
      kind,
      x: w.x + lx * cos + lz * sin,
      y: w.y + ly,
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

  // ── buildings ──
  for (const p of ex.plots) {
    const sp = SPECS[p.style];
    const [x, z] = W(p.u, p.v);
    const yaw = PLAN_YAW + p.facing + Math.PI;
    const r = seeded(`plot:${p.id}`);
    const c: Ctx = { r, lite, lit: p.active, colour: p.colour };
    const out = p.active ? solid : decor;
    const landmark = p.active ? owners.push(`d:${p.id}`) - 1 : -1;
    const base = new Sink(out, landmark, x, z, yaw, p.y);
    // Plinth and steps
    const plinthC = p.style.startsWith('garden') ? '#E6E0D2' : STONE_D;
    base.add('box', 0, -0.4, 0, sp.w + (p.style === 'garden-tower' ? 3.4 : 0.9), sp.base + 0.4, sp.d + (p.style === 'garden-tower' ? 3.4 : 0.9), plinthC);
    base.add('box', 0, -0.4, -sp.d / 2 - (p.style === 'garden-tower' ? 2.1 : 0.85), Math.min(sp.w * 0.5, 4.5), sp.base * 0.55 + 0.4, 0.9, plinthC);
    if (p.style === 'garden-tower') {
      // The podium's planters and the entrance canopy
      for (const f of [-1, 1]) {
        base.add('box', f * (sp.w / 2 + 1.1), sp.base, 0, 0.9, 0.6, sp.d + 1.4, '#D9D2C0');
        shrubs(base, r, f * (sp.w / 2 + 1.1), sp.base + 0.55, 0, sp.d, 0.5, lite ? 3 : 6);
      }
      base.add('box', 0, sp.base + 3.0, -sp.d / 2 - 1.2, 5.2, 0.24, 2.4, TIMBER);
    }
    for (let i = 0; i < p.storeys; i++) {
      const owner = p.active ? owners.push(p.floors[i]) - 1 : -1;
      const s = new Sink(out, owner, x, z, yaw, p.y);
      STOREYS[p.style](s, c, i, p.storeys, sp.base + i * sp.storey, sp, p.accents[i] ?? p.colour);
    }
    CAPS[p.style](base, c, p.storeys, sp.base + p.storeys * sp.storey, sp, anim);
    if (!p.active) {
      // The "Coming soon" sign: posts and a frame (the lettered face is drawn by the ground)
      const sg = signPose(p);
      const s = new Sink(decor, -1, sg.x, sg.z, sg.yaw, sg.y);
      for (const f of [-1, 1]) s.add('cyl', f * (SIGN.w / 2 - 0.15), 0, 0, 0.14, SIGN.y + SIGN.h / 2 + 0.15, 0.14, TIMBER_D);
      s.add('box', 0, SIGN.y - SIGN.h / 2 - 0.08, 0, SIGN.w + 0.16, SIGN.h + 0.16, 0.1, TIMBER);
    }
  }

  // ── the plan frame: the plaza, quay, fountain, lighthouse, bridges, park ──
  const plan = new Sink(decor, -1, 0, 0, PLAN_YAW, 0);
  const pz = ex.plaza;
  const pw = pz.u1 - pz.u0, pd = pz.v1 - pz.v0;
  plan.add('box', (pz.u0 + pz.u1) / 2, LAND - 0.14, (pz.v0 + pz.v1) / 2, pw, 0.2, pd, PAVE);
  for (let u = pz.u0 + 8; u < pz.u1 - 2; u += 8) plan.add('box', u, LAND + 0.06, (pz.v0 + pz.v1) / 2, 0.28, 0.01, pd, PAVE_LINE);
  for (let v = pz.v0 + 7.5; v < pz.v1 - 2; v += 7.5) plan.add('box', (pz.u0 + pz.u1) / 2, LAND + 0.06, v, pw, 0.01, 0.28, PAVE_LINE);
  // The quay wall, its edge stones and bollards
  plan.add('box', (pz.u0 + pz.u1) / 2, -2.6, pz.v1 + 0.15, pw + 1, LAND + 2.66, 1.3, STONE_D);
  plan.add('box', (pz.u0 + pz.u1) / 2, LAND + 0.06, pz.v1 + 0.15, pw + 1.2, 0.18, 1.5, STONE);
  for (let u = pz.u0 + 3; u < pz.u1; u += 6.5) {
    if (Math.abs(u - 50.6) < 8) continue;
    plan.add('cyl', u, LAND + 0.2, pz.v1 - 0.3, 0.42, 0.6, 0.42, IRON);
  }
  // Moored boats along the quay
  const br = seeded('boats');
  for (let k = 0; k < (lite ? 4 : 7); k++) {
    const u = pz.u0 + 6 + k * ((pw - 12) / 6);
    const [bx, bz] = W(u, pz.v1 + 3.4);
    const b = anim(new Sink(decor, -1, bx, bz, PLAN_YAW + Math.PI / 2 + (br.next() - 0.5) * 0.2, 0), 'bob', 0, 0.05, 0, { speed: 0.8 + k * 0.13, amp: 0.08, phase: k * 1.3 });
    boat(b, br, k % 3 !== 1);
  }
  // Café umbrellas by the Quay House
  for (let k = 0; k < 4; k++) {
    const u = 30 + (k % 2) * 5, v = 29.5 + Math.floor(k / 2) * 3.6;
    const s = plan.frame(u, v, 0, LAND + 0.06);
    s.add('cyl', 0, 0, 0, 1.4, 0.75, 1.4, '#F6F2EA');
    s.add('cyl', 0, 0, 0, 0.1, 2.6, 0.1, IRON);
    s.add('cone', 0, 2.2, 0, 3.4, 0.8, 3.4, ['#2F5A3C', '#E9D7B0', '#B5533C', '#F6F2EA'][k]);
  }
  // The fountain
  const f = ex.fountain;
  fountain(plan.frame(f.u, f.v, 0, LAND + 0.06), 1.1, anim);
  // The lighthouse on its breakwater
  const lh = ex.lighthouse;
  const bwA = [-41, pz.v1 + 0.5], bwB = [lh.u, lh.v];
  const bwLen = Math.hypot(bwB[0] - bwA[0], bwB[1] - bwA[1]);
  const bwYaw = Math.atan2(bwB[0] - bwA[0], bwB[1] - bwA[1]);
  const bw = plan.frame((bwA[0] + bwB[0]) / 2, (bwA[1] + bwB[1]) / 2, bwYaw);
  bw.add('box', 0, -2.4, 0, 4.2, 3.5, bwLen, STONE_DD);
  bw.add('box', 0, 1.1, 0, 3.2, 0.14, bwLen - 1, STONE);
  for (let k = 0; k < 5; k++) bw.add('sphere', (k % 2 ? 1 : -1) * 2.4, -0.8, -bwLen / 2 + 3 + k * (bwLen / 5), 2.4, 1.6, 2.2, '#9C9483');
  const L = plan.frame(lh.u, lh.v, 0);
  L.add('cyl', 0, -2.4, 0, 9, 3.4, 9, STONE_DD);
  for (let k = 0; k < 6; k++) L.add('sphere', Math.cos(k) * 4.4, -1.6, Math.sin(k) * 4.4, 3.0, 2.0, 2.6, '#A59C8A');
  L.add('box', 2.6, 1.0, 1.8, 3.0, 2.4, 3.0, CREAM[0]);
  L.add('gable', 2.6, 3.4, 1.8, 3.4, 1.2, 3.4, TERRACOTTA[0]);
  const stripes = 6, th = 16;
  for (let k = 0; k < stripes; k++) {
    const d0 = 3.4 - (k / stripes) * 1.0;
    L.add('cyl', 0, 1.0 + (k * th) / stripes, 0, d0, th / stripes + 0.02, d0, k % 2 ? '#C0503A' : '#F6F2EA');
  }
  const lt = 1.0 + th;
  L.add('cyl', 0, lt, 0, 3.6, 0.3, 3.6, IRON);
  L.add('torus', 0, lt + 0.9, 0, 3.4, 3.4, 3.4, IRON);
  L.add('cyl', 0, lt + 0.3, 0, 2.0, 1.8, 2.0, '#FFF3D0', { m: 'glow', n: '#FFE08A' });
  L.add('dome', 0, lt + 2.1, 0, 2.4, 1.4, 2.4, '#C0503A');
  L.add('cyl', 0, lt + 3.5, 0, 0.1, 0.9, 0.1, IRON);
  const beam = anim(L, 'spin', 0, lt + 1.2, 0, { speed: 0.55, nightOnly: true });
  for (const sgn of [1, -1]) beam.add('cone', sgn * 13, 0, 0, 3.6, 26, 3.6, '#FFF2C0', { m: 'beam', rz: (sgn * Math.PI) / 2 });

  // Bridges: an arched stone span with parapets
  for (const b of ex.bridges) {
    const s = plan.frame(b.u, b.v, b.dir + Math.PI / 2);
    s.add('arch', 0, -2.0, 0, b.len, 3.2, 4.8, STONE_D);
    s.add('box', 0, 1.2, 0, b.len + 0.4, 0.14, 4.6, PAVE);
    for (const sd of [-1, 1]) {
      s.add('box', 0, 1.34, sd * 2.25, b.len + 0.4, 0.7, 0.36, STONE);
      s.add('box', 0, 2.04, sd * 2.25, b.len + 0.6, 0.12, 0.5, STONE_D);
    }
    // Ramps down to the lanes at either end
    for (const e of [-1, 1]) s.add('box', e * (b.len / 2 + 1.2), 0.5, 0, 2.6, 0.78, 4.4, PAVE);
  }

  // The park: a pond with a stone rim, a round pavilion, flower beds
  const pk = ex.park;
  const P = plan.frame(pk.u, pk.v, 0, LAND - 0.05);
  P.add('cyl', 0, 0, 0, pk.r * 2 - 1.6, 0.16, pk.r * 2 - 1.6, WATER, { m: 'water' });
  P.add('torus', 0, 0.12, 0, pk.r * 2 - 1.4, 6, pk.r * 2 - 1.4, STONE);
  P.add('sphere', -2, 0.06, 1.4, 4.2, 0.5, 3.2, '#8FB46A');
  const gx = pk.r * 0.42, gz = -pk.r * 0.32;
  P.add('cyl', gx, 0.1, gz, 4.4, 0.4, 4.4, STONE);
  for (let k = 0; k < 6; k++) P.add('cyl', gx + Math.cos((k / 6) * Math.PI * 2) * 1.8, 0.5, gz + Math.sin((k / 6) * Math.PI * 2) * 1.8, 0.2, 2.6, 0.2, SLAB);
  P.add('dome', gx, 3.1, gz, 4.6, 1.6, 4.6, '#6F8F7A');
  P.add('cyl', gx, 4.6, gz, 0.1, 0.8, 0.1, IRON);

  // Flower beds and hedges
  const fr = seeded('beds');
  for (let k = 0; k < ex.beds.length; k += 4) {
    const [u, v, sz, kind] = [ex.beds[k], ex.beds[k + 1], ex.beds[k + 2], ex.beds[k + 3]];
    const [bx, bz] = W(u, v);
    const s = plan.frame(u, v, 0, H(bx, bz));
    if (kind === 1) s.add('rbox', 0, 0, 0, sz * 2.2, 0.9, 0.9, '#5E8A45');
    else {
      s.add('cyl', 0, 0, 0, sz * 2, 0.35, sz * 2, '#B9A27E');
      for (let j = 0; j < (lite ? 4 : 8); j++) {
        const a = (j / 8) * Math.PI * 2;
        s.add('sphere', Math.cos(a) * sz * 0.55, 0.25, Math.sin(a) * sz * 0.55, 0.9, 0.6, 0.9, fr.pick(FLOWERS));
      }
      s.add('sphere', 0, 0.3, 0, 1.4, 1.0, 1.4, fr.pick(GREENS));
    }
  }

  // Vineyard terraces: vine rows on posts, dry-stone walls
  const vr = seeded('vines');
  for (let k = 0; k < ex.vines.length; k += 3 * (lite ? 2 : 1)) {
    const [u, v, len] = [ex.vines[k], ex.vines[k + 1], ex.vines[k + 2]];
    const [vx, vz] = W(u, v);
    const s = new Sink(decor, -1, vx, vz, PLAN_YAW, H(vx, vz));
    s.add('box', 0, 0.3, 0, len, 0.85, 0.6, vr.pick(VINE));
    if (!lite) {
      for (const e of [-1, 1]) s.add('cyl', e * (len / 2 + 0.1), 0, 0, 0.12, 1.4, 0.12, TIMBER_D);
      if (vr.next() < 0.35) s.add('sphere', (vr.next() - 0.5) * len, 0.25, -0.34, 0.32, 0.4, 0.22, '#5B3A5E');
    }
  }
  for (let k = 0; k < ex.walls.length; k += 3) {
    const [u, v, len] = [ex.walls[k], ex.walls[k + 1], ex.walls[k + 2]];
    const [wx, wz] = W(u, v);
    new Sink(decor, -1, wx, wz, PLAN_YAW, H(wx, wz) - 0.3).add('box', 0, 0, 0, len + 0.05, 0.9, 0.55, k % 2 ? STONE_D : shade(STONE_D, -0.06));
  }

  // Benches
  for (let k = 0; k < ex.benches.length; k += 3) {
    const [u, v, a] = [ex.benches[k], ex.benches[k + 1], ex.benches[k + 2]];
    const [bx, bz] = W(u, v);
    const s = new Sink(decor, -1, bx, bz, PLAN_YAW + a + Math.PI, Math.max(H(bx, bz), LAND));
    s.add('box', 0, 0.42, 0, 1.9, 0.12, 0.62, TIMBER);
    s.add('box', 0, 0.54, 0.3, 1.9, 0.55, 0.1, TIMBER);
    for (const e of [-1, 1]) s.add('box', e * 0.8, 0, 0, 0.12, 0.42, 0.55, IRON);
  }

  // Trees and lamps
  const tr = seeded('trees');
  const nTrees = lite ? Math.round(layout.trees.length * 0.55) : layout.trees.length;
  for (let k = 0; k < nTrees; k++) {
    const [x, z, s] = layout.trees[k];
    tree(decor, x, H(x, z), z, s, ex.treeKinds[k] ?? TREE.round, tr);
  }
  for (const [x, z] of lite ? layout.lamps.filter((_, k) => k % 2 === 0) : layout.lamps) {
    lamp(new Sink(decor, -1, x, z, 0, Math.max(H(x, z), LAND)), 0, 0);
  }

  return { owners, solid, decor, anims };
}
