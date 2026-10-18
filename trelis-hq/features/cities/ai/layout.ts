import type { CityLayout } from '../engine/types';
import { distToPolyline, type P2 } from '../engine/kit/path';
import { nextRandom, seedState } from '../engine/sim/rng';
import type { DistrictId } from './content/types';

// AI City on the ground: a harbour-foundry at night. The Build Line (a conveyor road) runs west to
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

function clear(p: P2, margin: number): boolean {
  for (const d of Object.values(DISTRICT_POS)) if (Math.hypot(p[0] - d.x, p[1] - d.z) < d.r + margin) return false;
  if (distToPolyline(p, BELT) < BELT_HALF + margin) return false;
  for (const s of STREETS) if (distToPolyline(p, s) < STREET_HALF + margin) return false;
  if (p[0] > QUAY_X - margin) return false;
  return true;
}

const inBounds = (p: P2, m: number) => p[0] > BOUNDS.minX + m && p[0] < BOUNDS.maxX - m && p[1] > BOUNDS.minZ + m && p[1] < BOUNDS.maxZ - m;

/**
 * Seeded backdrop: warehouses and sheds set on a grid, fronting the Build Line and the side
 * streets (parallel to the road they face), a back row along the city edge, container stacks on
 * the quay apron and lamp posts along the lines. Coherent rows, not scatter.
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
  const taken: { x: number; z: number; rad: number }[] = [];
  const free = (x: number, z: number, rad: number) => taken.every((t) => Math.hypot(t.x - x, t.z - z) > t.rad + rad + 0.8);
  const put = (x: number, z: number, along: 'x' | 'z', big: boolean) => {
    const w = big ? 6.5 + r() * 2.5 : 4.2 + r() * 1.6;
    const d = big ? 4.2 + r() * 1.2 : 3.2 + r() * 0.8;
    const rad = Math.hypot(w, d) / 2;
    const p: P2 = [x, z];
    if (!inBounds(p, rad) || !clear(p, rad * 0.75 + 0.6) || !free(x, z, rad)) return;
    taken.push({ x, z, rad });
    sheds.push({ x, z, w, d, h: big ? 3 + r() * 1.6 : 2 + r() * 1.2, rot: along === 'x' ? 0 : Math.PI / 2, tone: Math.floor(r() * 4) });
  };
  // Fronting the Build Line, both sides.
  for (let x = -60; x < QUAY_X - 4; x += 9) for (const side of [-1, 1]) put(x, BELT_Z + side * (BELT_HALF + 5.2), 'x', true);
  // Fronting the side streets.
  for (const st of STREETS) {
    const [a, b] = [st[0], st[st.length - 1]];
    const vertical = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = 4; t < len - 2; t += 6.5) {
      const x = a[0] + ((b[0] - a[0]) * t) / len, z = a[1] + ((b[1] - a[1]) * t) / len;
      for (const side of [-1, 1]) {
        if (vertical) put(x + side * (STREET_HALF + 3.4), z, 'z', false);
        else put(x, z + side * (STREET_HALF + 3.4), 'x', false);
      }
    }
  }
  // Back rows along the north and south edges and the west end.
  for (let x = -60; x < QUAY_X - 6; x += 8.5) {
    put(x, BOUNDS.minZ + 5, 'x', true);
    put(x, BOUNDS.maxZ - 5, 'x', true);
  }
  for (let z = -34; z < 36; z += 8) put(BOUNDS.minX + 4.5, z, 'z', false);
  // Container stacks on the quay apron, in rows.
  for (let z = -38; z < 37; z += 3.2) {
    for (const x of [QUAY_X - 7, QUAY_X - 9.9]) {
      const p: P2 = [x, z];
      if (!clear(p, 1.2) || r() < 0.25) continue;
      stacks.push({ x, z, n: 1 + Math.floor(r() * 3), tone: Math.floor(r() * 4) });
    }
  }
  const lamps: Lamp[] = [];
  for (let x = -44; x <= 50; x += 6) lamps.push({ x, z: BELT_Z - BELT_HALF - 1.1 });
  for (let x = -41; x <= 50; x += 12) lamps.push({ x, z: BELT_Z + BELT_HALF + 1.1 });
  for (let z = -18; z <= 24; z += 8) lamps.push({ x: -44.5 + STREET_HALF + 1.1, z });
  for (let z = -36; z <= 36; z += 9) lamps.push({ x: QUAY_X - 0.5, z });
  return { sheds, stacks, lamps };
}

export const AI_LAYOUT: CityLayout = {
  bounds: BOUNDS,
  districts: DISTRICT_POS,
  water: WATER,
  road: BELT,
  centre: [-4, -4],
};
