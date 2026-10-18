import type { CityLayout } from '../engine/types';
import { distToPolyline, type P2 } from '../engine/kit/path';
import { nextRandom, seedState } from '../engine/sim/rng';
import type { DistrictId } from './content/types';

// AI City on the ground: a harbour-foundry by day. The Build Line (a conveyor road) runs west to
// east through the Drafting Room, the Workshop and the QC Lab to the Shipping Dock on the harbour.
// Support districts sit on side streets off the line. Pure data, shared by the 3D world and the 2D map.

export const BELT_Z = 0.5;

export const DISTRICT_POS: Record<DistrictId, { x: number; z: number; r: number }> = {
  power: { x: -54, z: -20, r: 5.5 },
  library: { x: -54, z: 2, r: 6 },
  drafting: { x: -36, z: -6, r: 5.5 },
  workshop: { x: -12, z: -6, r: 8.5 },
  ports: { x: -12, z: 16, r: 5.5 },
  guild: { x: -32, z: 16, r: 5.5 },
  archive: { x: -50, z: 24, r: 5.5 },
  qclab: { x: 14, z: -6, r: 7 },
  gatehouse: { x: 14, z: 16, r: 5.5 },
  dock: { x: 42, z: -6, r: 7.5 },
  tower: { x: 36, z: 20, r: 5 },
  studio: { x: -12, z: -28, r: 7 },
};

/** The Build Line, west to east, then out along the quay. */
export const BELT: P2[] = [[-46, BELT_Z], [-30, BELT_Z], [-12, BELT_Z], [4, BELT_Z], [14, BELT_Z], [30, BELT_Z], [48, BELT_Z], [58, BELT_Z]];

/** Side streets off the Build Line (and the western avenue). */
export const STREETS: P2[][] = [
  [[-44.5, -20], [-44.5, 25]],
  [[-48.5, -20], [-44.5, -20]],
  [[-48, 2], [-44.5, 2]],
  [[-12, BELT_Z], [-12, 10.5]],
  [[14, BELT_Z], [14, 10.5]],
  [[-32, BELT_Z], [-32, 10.5]],
  [[36, BELT_Z], [36, 15]],
  [[-4, BELT_Z], [-4, -22], [-8.5, -24]],
];

export const BELT_HALF = 1.6;
export const STREET_HALF = 1.5;

/** The quay edge: land to the west, harbour water to the east. */
export const QUAY_X = 52;

/** Harbour water: the sea east of the quay. */
export const WATER: P2[] = [[QUAY_X, -42], [78, -42], [78, 40], [QUAY_X, 40]];
export const BOUNDS = { minX: -66, maxX: 78, minZ: -42, maxZ: 40 };

export interface Shed { x: number; z: number; w: number; d: number; h: number; rot: number; tone: number }
export interface Lamp { x: number; z: number }
export interface Stack { x: number; z: number; n: number; tone: number }
export interface Tree { x: number; z: number; s: number; tone: number }
export interface Yard { x: number; z: number; w: number; d: number; rot: number }

function clear(p: P2, margin: number): boolean {
  for (const d of Object.values(DISTRICT_POS)) if (Math.hypot(p[0] - d.x, p[1] - d.z) < d.r + margin) return false;
  if (distToPolyline(p, BELT) < BELT_HALF + margin) return false;
  for (const s of STREETS) if (distToPolyline(p, s) < STREET_HALF + margin) return false;
  if (p[0] > QUAY_X - margin) return false;
  return true;
}

const inBounds = (p: P2, m: number) => p[0] > BOUNDS.minX + m && p[0] < BOUNDS.maxX - m && p[1] > BOUNDS.minZ + m && p[1] < BOUNDS.maxZ - m;

/** Three shed sizes: small workshops, mid sheds, long warehouses. */
const SIZES = [
  { w: 4.2, d: 3.4, h: 2.4 },
  { w: 6.2, d: 4.2, h: 3.2 },
  { w: 8.8, d: 5, h: 3.8 },
];

/**
 * Seeded backdrop, kept sparse so the twelve landmarks stand out: sheds of three sizes on a grid
 * fronting the Build Line and the side streets, with gaps left as tree clumps and small yards; a
 * thinner back row along the edge, container stacks on the quay apron, lamps along the lines.
 */
export function buildFiller(seed = 11) {
  let s = seedState(seed);
  const r = () => {
    const [v, n] = nextRandom(s);
    s = n;
    return v;
  };
  const sheds: Shed[] = [];
  const stacks: Stack[] = [];
  const trees: Tree[] = [];
  const yards: Yard[] = [];
  const taken: { x: number; z: number; rad: number }[] = [];
  const free = (x: number, z: number, rad: number) => taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.rad + rad + 1.2);
  const clump = (x: number, z: number) => {
    const n = 2 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const p: P2 = [x + (r() - 0.5) * 4, z + (r() - 0.5) * 3];
      if (inBounds(p, 1.5) && clear(p, 1) && free(p[0], p[1], 0.8)) trees.push({ x: p[0], z: p[1], s: 0.8 + r() * 0.6, tone: Math.floor(r() * 3) });
    }
  };
  const put = (x: number, z: number, along: 'x' | 'z', maxSize: number) => {
    const roll = r();
    if (roll < 0.3) return clump(x, z);
    const k = SIZES[Math.min(maxSize, Math.floor(r() * (maxSize + 1)))];
    const w = k.w * (0.92 + r() * 0.16), d = k.d * (0.92 + r() * 0.16);
    const rad = Math.hypot(w, d) / 2;
    const p: P2 = [x, z];
    if (!inBounds(p, rad) || !clear(p, rad * 0.75 + 0.8) || !free(x, z, rad)) return clump(x, z);
    taken.push({ x, z, rad });
    const rot = along === 'x' ? 0 : Math.PI / 2;
    sheds.push({ x, z, w, d, h: k.h * (0.9 + r() * 0.25), rot, tone: Math.floor(r() * 20) });
    // Some sheds get a small paved yard beside them.
    if (roll > 0.75) {
      const off = w / 2 + 2.2;
      const yx = along === 'x' ? x + off : x, yz = along === 'x' ? z : z - off;
      if (inBounds([yx, yz], 2) && clear([yx, yz], 2) && free(yx, yz, 1.8)) {
        yards.push({ x: yx, z: yz, w: 3.6, d: d * 0.9, rot });
        taken.push({ x: yx, z: yz, rad: 1.8 });
      }
    }
  };
  // Fronting the Build Line, both sides, every other slot left open.
  for (let x = -60; x < QUAY_X - 4; x += 11) for (const side of [-1, 1]) put(x + (side > 0 ? 5 : 0), BELT_Z + side * (BELT_HALF + 5.6), 'x', 2);
  // Fronting the side streets.
  for (const st of STREETS) {
    const [a, b] = [st[0], st[st.length - 1]];
    const vertical = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = 4; t < len - 2; t += 8) {
      const x = a[0] + ((b[0] - a[0]) * t) / len, z = a[1] + ((b[1] - a[1]) * t) / len;
      for (const side of [-1, 1]) {
        if (vertical) put(x + side * (STREET_HALF + 3.6), z, 'z', 1);
        else put(x, z + side * (STREET_HALF + 3.6), 'x', 1);
      }
    }
  }
  // A thinner back row along the north and south edges.
  for (let x = -58; x < QUAY_X - 6; x += 12) {
    put(x, BOUNDS.minZ + 5.5, 'x', 2);
    put(x + 5, BOUNDS.maxZ - 5.5, 'x', 2);
  }
  // Container stacks on the quay apron, in rows.
  for (let z = -38; z < 37; z += 3.2) {
    for (const x of [QUAY_X - 7, QUAY_X - 9.9]) {
      const p: P2 = [x, z];
      if (!clear(p, 1.2) || r() < 0.35) continue;
      stacks.push({ x, z, n: 1 + Math.floor(r() * 3), tone: Math.floor(r() * 4) });
    }
  }
  const lamps: Lamp[] = [];
  for (let x = -44; x <= 50; x += 8) lamps.push({ x, z: BELT_Z - BELT_HALF - 1.1 });
  for (let z = -18; z <= 24; z += 10) lamps.push({ x: -44.5 + STREET_HALF + 1.1, z });
  for (let z = -36; z <= 36; z += 12) lamps.push({ x: QUAY_X - 0.5, z });
  return { sheds, stacks, lamps, trees, yards };
}

export const AI_LAYOUT: CityLayout = {
  bounds: BOUNDS,
  districts: DISTRICT_POS,
  water: WATER,
  road: BELT,
  centre: [-4, -4],
};
