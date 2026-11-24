import type { CityLayout } from '@/lib/cities/layout';

// The procedural architecture kit's shared half, as plain data (no three.js here). Every theme's
// kit (themes/<theme>/kit.ts) turns buildings, landmarks, trees and lamps into lists of "parts": a unit geometry, a material family, a transform and a
// colour. The world then draws all parts of one geometry and material as a single instanced mesh,
// so the whole city costs a few dozen draw calls.
//
// Unit geometries have their origin at the bottom centre (base at y = 0, top at y = 1), so parts
// stack by their base height. Front of a building = local -z (it faces its landmark).

export type Geo = 'box' | 'rbox' | 'cyl' | 'cyl6' | 'cone' | 'cone4' | 'dome' | 'sphere' | 'gable' | 'arch' | 'torus' | 'disc' | 'shell' | 'wedge' | 'hoop' | 'hoopWide' | 'bowl' | 'tier' | 'band';
/** solid2: double-sided (open surfaces such as sail roofs, and smooth curved shells). leaf: foliage, swaying gently. */
export type Mat = 'solid' | 'solid2' | 'leaf' | 'glass' | 'metal' | 'glow' | 'water' | 'beam';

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
  /** Cluster (a district). Kept for the themes that set it; batching no longer splits on it. */
  k?: string;
  /** Fine detail: hidden when the camera is zoomed far out (the level of detail for an orthographic view). */
  lod?: 1;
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
export const shade = (c: string, t: number) => (t < 0 ? mix(c, '#1b1a17', -t) : mix(c, '#ffffff', t));

// ─── seeded randomness ──────────────────────────────────────────────────────

export function seeded(s: string) {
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
export type Rng = ReturnType<typeof seeded>;

// ─── the sink: places parts in a local frame ────────────────────────────────

interface Opts {
  m?: Mat;
  rx?: number;
  ry?: number;
  rz?: number;
  n?: string;
  lod?: 1;
}

export class Sink {
  constructor(
    private out: Part[],
    private owner: number,
    private ox = 0,
    private oz = 0,
    private yaw = 0,
    private oy = 0,
    /** Cluster of every part added through this sink (and its child frames). */
    public k?: string,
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
      ...(this.k ? { k: this.k } : {}),
      ...(o.lod ? { lod: o.lod } : {}),
    });
  }
  /** A child frame: offset and turned inside this one. */
  frame(lx: number, lz: number, yaw: number, ly = 0) {
    const cos = Math.cos(this.yaw), sin = Math.sin(this.yaw);
    return new Sink(this.out, this.owner, this.ox + lx * cos + lz * sin, this.oz - lx * sin + lz * cos, this.yaw + yaw, this.oy + ly, this.k);
  }
  get world() {
    return { x: this.ox, z: this.oz, yaw: this.yaw, y: this.oy };
  }
}

// ─── windows ────────────────────────────────────────────────────────────────

export const WIN_DAY = '#8DA2AC';
export const WIN_LIT = ['#FFD27A', '#FFE2A0', '#FFC766', '#FFF0C8'];
export const WIN_OFF = '#27323A';

export function nightWindow(r: Rng) {
  return r.next() < 0.28 ? WIN_OFF : r.pick(WIN_LIT);
}

/** Windows on the four faces of a w × d volume between y0 and y1. */
export function windows(s: Sink, r: Rng, w: number, d: number, y0: number, y1: number, opts: { tall?: boolean; step?: number; lite?: boolean; front?: boolean } = {}) {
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

/** Where a name pill floats: above a building's roof or a landmark's top. */
export function labelAnchor(layout: CityLayout, id: string): [number, number, number] {
  const b = layout.buildings[id];
  if (b) return b.label ?? [b.x, b.y + b.h + 2.4, b.z];
  const d = layout.districts[id];
  return d ? [d.x, d.y + d.landmark.h + 4, d.z] : [0, 0, 0];
}
