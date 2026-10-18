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

/** Harbour water: the sea east of the quay. */
export const WATER: P2[] = [[52, -42], [78, -42], [78, 40], [52, 40], [53.5, 24], [51.5, 8], [54, -8], [52, -26]];
export const BOUNDS = { minX: -66, maxX: 78, minZ: -42, maxZ: 40 };

export interface Shed { x: number; z: number; w: number; d: number; h: number; rot: number; tone: number }
export interface Lamp { x: number; z: number }
export interface Stack { x: number; z: number; n: number; tone: number }

function clear(p: P2, margin: number): boolean {
  for (const d of Object.values(DISTRICT_POS)) if (Math.hypot(p[0] - d.x, p[1] - d.z) < d.r + margin) return false;
  if (distToPolyline(p, BELT) < BELT_HALF + margin) return false;
  for (const s of STREETS) if (distToPolyline(p, s) < STREET_HALF + margin) return false;
  if (p[0] > 50) return false;
  return true;
}

const inBounds = (p: P2, m: number) => p[0] > BOUNDS.minX + m && p[0] < BOUNDS.maxX - m && p[1] > BOUNDS.minZ + m && p[1] < BOUNDS.maxZ - m;

/** Seeded filler: low sheds, container stacks near the quay and lamp posts along the lines. */
export function buildFiller(seed = 11) {
  let s = seedState(seed);
  const r = () => {
    const [v, n] = nextRandom(s);
    s = n;
    return v;
  };
  const sheds: Shed[] = [];
  const stacks: Stack[] = [];
  for (let x = BOUNDS.minX + 3; x < 50; x += 6) {
    for (let z = BOUNDS.minZ + 3; z < BOUNDS.maxZ - 3; z += 6) {
      const p: P2 = [x + (r() - 0.5) * 2.4, z + (r() - 0.5) * 2.4];
      if (!inBounds(p, 2) || !clear(p, 2.8)) continue;
      const roll = r();
      if (p[0] > 30 && roll < 0.45) stacks.push({ x: p[0], z: p[1], n: 1 + Math.floor(r() * 3), tone: Math.floor(r() * 4) });
      else if (roll < 0.5) sheds.push({ x: p[0], z: p[1], w: 2.8 + r() * 2.2, d: 2.6 + r() * 1.8, h: 1.4 + r() * 2.2, rot: Math.round(r() * 3) * (Math.PI / 2), tone: Math.floor(r() * 4) });
    }
  }
  const lamps: Lamp[] = [];
  for (let x = -44; x <= 56; x += 6) lamps.push({ x, z: BELT_Z - BELT_HALF - 1.1 });
  for (let z = -18; z <= 24; z += 8) lamps.push({ x: -44.5 + STREET_HALF + 1.1, z });
  return { sheds, stacks, lamps };
}

export const AI_LAYOUT: CityLayout = {
  bounds: BOUNDS,
  districts: DISTRICT_POS,
  water: WATER,
  road: BELT,
  centre: [-4, -4],
};
