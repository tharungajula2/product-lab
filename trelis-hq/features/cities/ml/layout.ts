import type { CityLayout } from '../engine/types';
import { catmullRom, distToPolyline, type P2 } from '../engine/kit/path';
import { nextRandom, seedState } from '../engine/sim/rng';
import type { DistrictId } from './content/types';

// ML City on the ground: a river valley. The river (the data) runs west to east through the middle;
// the rail line carries batches from The Source to the Weather Station, crossing the river on bridges.
// The north row of districts faces south, the south row is turned round to face north, so every
// landmark looks onto the rail. The Dam and the Harbour stand on the river itself.
// Pure data, shared by the 3D world and the 2D map.

export const DISTRICT_POS: Record<DistrictId, { x: number; z: number; r: number }> = {
  source: { x: -66, z: -16, r: 5.5 },
  sorting: { x: -53, z: 13, r: 5.5 },
  lookout: { x: -40, z: -22, r: 5 },
  forge: { x: -27, z: 14, r: 6.5 },
  dam: { x: -14, z: -2, r: 5 },
  training: { x: -1, z: 14, r: 5.5 },
  arena: { x: 12, z: -22, r: 7 },
  balance: { x: 25, z: 14, r: 5.5 },
  test: { x: 38, z: -20, r: 6 },
  lighthouse: { x: 51, z: 14, r: 5 },
  harbour: { x: 64, z: -2, r: 6.5 },
  weather: { x: 76, z: -20, r: 5 },
};

/** Which way a district faces: 0 = towards +z (the south), PI = turned round to face north. */
export const FACE: Record<DistrictId, number> = {
  source: 0, sorting: Math.PI, lookout: 0, forge: Math.PI, dam: 0, training: Math.PI,
  arena: 0, balance: Math.PI, test: 0, lighthouse: Math.PI, harbour: 0, weather: 0,
};

/** Stations in pipeline order: the rail stops in front of each landmark (on the river for the Dam and the Harbour). */
export const ORDER: DistrictId[] = ['source', 'sorting', 'lookout', 'forge', 'dam', 'training', 'arena', 'balance', 'test', 'lighthouse', 'harbour', 'weather'];

const FRONT = 3.6;
export const STOPS: P2[] = ORDER.map((id) => {
  const p = DISTRICT_POS[id];
  if (id === 'dam' || id === 'harbour') return [p.x, p.z] as P2;
  return [p.x, p.z + (FACE[id] === 0 ? FRONT : -FRONT)] as P2;
});

/** The stations, in order (the rail's control points). */
export const RAIL: P2[] = STOPS;
/** The track as laid: gentle curves through every station. */
export const RAIL_LINE: P2[] = catmullRom(STOPS, 12);
export const RAIL_HALF = 0.9;

/** The river's centre line with its half width at each point (the lake at the head and the estuary at the mouth are wide). */
export const RIVER_PTS: [number, number, number][] = [
  [-78, 2, 6.5], [-66, 3, 5.5], [-54, 1, 3.4], [-40, -1, 3.2], [-27, -3, 3.2], [-14, -2, 3.4], [-1, 1, 3.2],
  [12, 0, 3.2], [25, -4, 3.2], [38, -1, 3.2], [51, -3, 5], [64, -2, 4.6], [74, -3, 7], [82, -4, 10],
];

const PER = 8;
/** The river smoothed into a centre line and a half width for each sample. */
export const RIVER: { line: P2[]; half: number[] } = (() => {
  const xy = catmullRom(RIVER_PTS.map((p) => [p[0], p[1]] as P2), PER);
  const w = catmullRom(RIVER_PTS.map((p) => [p[2], 0] as P2), PER).map((p) => p[0]);
  return { line: xy, half: w };
})();

/** Water as one closed polygon: the river's banks, left edge out and right edge back. */
export const WATER: P2[] = (() => {
  const left: P2[] = [], right: P2[] = [];
  const { line, half } = RIVER;
  for (let i = 0; i < line.length; i++) {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len, nz = dx / len;
    left.push([line[i][0] + nx * half[i], line[i][1] + nz * half[i]]);
    right.push([line[i][0] - nx * half[i], line[i][1] - nz * half[i]]);
  }
  return [...left, ...right.reverse()];
})();

export const BOUNDS = { minX: -82, maxX: 90, minZ: -44, maxZ: 42 };

/** Half width of the river nearest to a point (for keeping filler out of the water). */
export function riverHalfNear(p: P2): number {
  let best = Infinity, w = 0;
  for (let i = 0; i < RIVER.line.length; i++) {
    const d = Math.hypot(p[0] - RIVER.line[i][0], p[1] - RIVER.line[i][1]);
    if (d < best) {
      best = d;
      w = RIVER.half[i];
    }
  }
  return w;
}

export interface Tree { x: number; z: number; s: number; tone: number }
export interface House { x: number; z: number; w: number; d: number; h: number; rot: number; tone: number }
/** Terraced farmland: 0 crop rows, 1 orchard, 2 hay meadow. */
export interface Terrace { x: number; z: number; w: number; d: number; h: number; tone: number; kind: 0 | 1 | 2 }

function clear(p: P2, margin: number): boolean {
  for (const d of Object.values(DISTRICT_POS)) if (Math.hypot(p[0] - d.x, p[1] - d.z) < d.r + margin) return false;
  if (distToPolyline(p, RAIL_LINE) < RAIL_HALF + margin) return false;
  if (distToPolyline(p, RIVER.line) < riverHalfNear(p) + margin) return false;
  return true;
}

const inBounds = (p: P2, m: number) => p[0] > BOUNDS.minX + m && p[0] < BOUNDS.maxX - m && p[1] > BOUNDS.minZ + m && p[1] < BOUNDS.maxZ - m;

/** Seeded filler: trees and farm houses on the valley floor, stepped terraces up both slopes. */
export function buildFiller(seed = 17) {
  let s = seedState(seed);
  const r = () => {
    const [v, n] = nextRandom(s);
    s = n;
    return v;
  };
  const trees: Tree[] = [];
  const houses: House[] = [];
  for (let x = BOUNDS.minX + 3; x < BOUNDS.maxX - 3; x += 4.5) {
    for (let z = BOUNDS.minZ + 3; z < BOUNDS.maxZ - 3; z += 4.5) {
      const p: P2 = [x + (r() - 0.5) * 3.2, z + (r() - 0.5) * 3.2];
      if (!inBounds(p, 2) || !clear(p, 2.6)) continue;
      const roll = r();
      if (roll < 0.34) trees.push({ x: p[0], z: p[1], s: 0.8 + r() * 0.7, tone: Math.floor(r() * 3) });
      else if (roll < 0.375 && p[1] > -29 && p[1] < 28) houses.push({ x: p[0], z: p[1], w: 2.2 + r() * 1.4, d: 1.8 + r() * 1.2, h: 1.2 + r() * 0.8, rot: Math.round(r() * 3) * (Math.PI / 2), tone: Math.floor(r() * 3) });
    }
  }
  // Terraces: stepped farmland up the north and south slopes (crop rows, orchards, hay meadows).
  const terraces: Terrace[] = [];
  const bands: { z: number; d: number; h: number }[] = [
    { z: -34, d: 3.4, h: 0.8 }, { z: -37.4, d: 3.4, h: 1.6 }, { z: -40.8, d: 3.4, h: 2.4 }, { z: -43, d: 2, h: 3.2 },
    { z: 26, d: 3.4, h: 0.7 }, { z: 29.4, d: 3.4, h: 1.4 }, { z: 32.8, d: 3.4, h: 2.1 }, { z: 36.2, d: 3.4, h: 2.8 }, { z: 39.6, d: 3.4, h: 3.5 },
  ];
  for (const b of bands) {
    let x = BOUNDS.minX + 1;
    while (x < BOUNDS.maxX - 2) {
      const w = 7 + r() * 6;
      const cx = x + w / 2;
      if (clear([cx, b.z], 0.5) || b.z < -30 || b.z > 24) terraces.push({ x: Math.min(cx, BOUNDS.maxX - w / 2), z: b.z, w, d: b.d, h: b.h, tone: Math.floor(r() * 3), kind: (r() < 0.5 ? 0 : r() < 0.6 ? 1 : 2) as Terrace['kind'] });
      x += w + 0.2;
    }
  }
  return { trees, houses, terraces };
}

export const ML_LAYOUT: CityLayout = {
  bounds: BOUNDS,
  districts: DISTRICT_POS,
  water: WATER,
  road: RAIL,
  centre: [-2, -2],
};
