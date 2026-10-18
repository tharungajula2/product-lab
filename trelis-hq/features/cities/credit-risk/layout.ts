import type { CityLayout } from '../engine/types';
import { catmullRom, distToPolyline, ribbon, type P2 } from '../engine/kit/path';
import { nextRandom, seedState } from '../engine/sim/rng';
import type { DistrictId } from './content/types';

// Credit Risk City on the ground: a small city on a river bend. The Loan Loop runs past every
// district's frontage in lifecycle order; BA Studio is the plaza at the centre where the
// spokes meet. Pure data, shared by the 3D world and the 2D map.

export const PLAZA: P2 = [0, 4];
export const PLAZA_R = 9;

export const DISTRICT_POS: Record<DistrictId, { x: number; z: number; r: number }> = {
  mint: { x: -44, z: 26, r: 6 },
  market: { x: -50, z: 9, r: 7 },
  branch: { x: -46, z: -8, r: 5.5 },
  registry: { x: -35, z: -21, r: 5.5 },
  watchtower: { x: -19, z: -26, r: 4.5 },
  recovery: { x: -2, z: -31, r: 6.5 },
  observatory: { x: 15, z: -26, r: 5 },
  modellab: { x: 30, z: -21, r: 5 },
  trading: { x: 42, z: -9, r: 5.5 },
  vault: { x: 42, z: 6, r: 5.5 },
  fortress: { x: 39, z: 22, r: 7.5 },
  storm: { x: 25, z: 41, r: 5 },
  port: { x: 50, z: 40, r: 6 },
  reporting: { x: 11.5, z: 42, r: 5 },
  engineroom: { x: -2, z: 39, r: 6 },
  townhall: { x: -17, z: 38, r: 5.5 },
  embassy: { x: -32, z: 40, r: 7 },
  studio: { x: PLAZA[0], z: PLAZA[1], r: PLAZA_R },
};

export const LOOP_ORDER: DistrictId[] = [
  'mint', 'market', 'branch', 'registry', 'watchtower', 'recovery', 'observatory', 'modellab', 'trading',
  'vault', 'fortress', 'storm', 'port', 'reporting', 'engineroom', 'townhall', 'embassy',
];

/** The point on the Loan Loop in front of a district: its pad edge plus a verge, towards the plaza. */
export function frontage(id: DistrictId): P2 {
  const p = DISTRICT_POS[id];
  const dx = PLAZA[0] - p.x, dz = PLAZA[1] - p.z;
  const L = Math.hypot(dx, dz);
  const k = (p.r + 4.2) / L;
  return [p.x + dx * k, p.z + dz * k];
}

export const ROAD_CONTROL: P2[] = LOOP_ORDER.map(frontage);
export const ROAD: P2[] = catmullRom(ROAD_CONTROL, 10, true);
export const ROAD_HALF = 2.4;

/** Straight streets from the plaza out to the loop. */
export const SPOKES: [P2, P2][] = (['market', 'recovery', 'vault', 'engineroom'] as DistrictId[]).map((id) => {
  const f = frontage(id);
  const dx = f[0] - PLAZA[0], dz = f[1] - PLAZA[1];
  const L = Math.hypot(dx, dz);
  return [[PLAZA[0] + (dx / L) * PLAZA_R, PLAZA[1] + (dz / L) * PLAZA_R], f];
});

/** Footpaths radiating from BA Studio between the four streets, out to the Loop. */
export const PATHS: [P2, P2][] = [0.3, 1.9, 3.5, 5.1].map((a) => [
  [PLAZA[0] + Math.cos(a) * PLAZA_R, PLAZA[1] + Math.sin(a) * PLAZA_R],
  [PLAZA[0] + Math.cos(a) * 24, PLAZA[1] + Math.sin(a) * 24],
]);

export const RIVER_CENTRE: P2[] = catmullRom(
  [[-64, -42], [-50, -41], [-20, -42], [10, -41], [35, -38], [52, -30], [60, -14], [61, 6], [61, 26], [62, 46], [62.5, 54]],
  8,
);
export const RIVER_HALF = 6.5;
export const RIVER: P2[] = ribbon(RIVER_CENTRE, RIVER_HALF);

export const BOUNDS = { minX: -64, maxX: 70, minZ: -52, maxZ: 54 };

/** Roof: 0 gable, 1 flat with a parapet, 2 hipped (four-sided). */
export interface House { x: number; z: number; w: number; d: number; h: number; rot: number; tone: number; roof: 0 | 1 | 2 }
export interface Plaza { x: number; z: number; r: number }
export interface Tree { x: number; z: number; s: number; tone: number }
export interface Lamp { x: number; z: number }

function clear(p: P2, margin: number): boolean {
  for (const d of Object.values(DISTRICT_POS)) if (Math.hypot(p[0] - d.x, p[1] - d.z) < d.r + margin) return false;
  if (distToPolyline(p, ROAD, true) < ROAD_HALF + margin) return false;
  for (const [a, b] of SPOKES) if (distToPolyline(p, [a, b]) < 1.8 + margin) return false;
  for (const [a, b] of PATHS) if (distToPolyline(p, [a, b]) < 0.9 + margin * 0.6) return false;
  if (distToPolyline(p, RIVER_CENTRE) < RIVER_HALF + margin) return false;
  return true;
}

const inBounds = (p: P2, m: number) => p[0] > BOUNDS.minX + m && p[0] < BOUNDS.maxX - m && p[1] > BOUNDS.minZ + m && p[1] < BOUNDS.maxZ - m;

/**
 * Seeded filler: a looser town inside the loop (about a third fewer houses than before, of mixed
 * heights and roofs), small pocket plazas with a tree, trees everywhere else, lamps along the road.
 */
export function buildFiller(seed = 7) {
  let s = seedState(seed);
  const r = () => {
    const [v, n] = nextRandom(s);
    s = n;
    return v;
  };
  const houses: House[] = [];
  const trees: Tree[] = [];
  const plazas: Plaza[] = [];
  const taken: P2[] = [];
  for (let x = BOUNDS.minX + 3; x < BOUNDS.maxX - 3; x += 5.2) {
    for (let z = BOUNDS.minZ + 3; z < BOUNDS.maxZ - 3; z += 5.2) {
      const p: P2 = [x + (r() - 0.5) * 2.2, z + (r() - 0.5) * 2.2];
      if (!inBounds(p, 2) || !clear(p, 2.6)) continue;
      const fromPlaza = Math.hypot(p[0] - PLAZA[0], p[1] - PLAZA[1]);
      const inner = fromPlaza < 30;
      const roll = r();
      if (inner && fromPlaza > PLAZA_R + 3 && roll < 0.68) {
        const w = 2.6 + r() * 1.8, d = 2.4 + r() * 1.5;
        const tall = r() < 0.15;
        const h = tall ? 4.6 + r() * 2.2 : 1.6 + r() * 2.4;
        const rr = r();
        houses.push({ x: p[0], z: p[1], w, d, h, rot: Math.round(r() * 3) * (Math.PI / 2) + (r() - 0.5) * 0.12, tone: Math.floor(r() * 6), roof: tall || rr < 0.3 ? 1 : rr < 0.7 ? 0 : 2 });
        taken.push(p);
      } else if (inner && fromPlaza > PLAZA_R + 5 && roll < 0.82 && plazas.every((q) => Math.hypot(q.x - p[0], q.z - p[1]) > 14)) {
        plazas.push({ x: p[0], z: p[1], r: 2.2 });
        trees.push({ x: p[0], z: p[1], s: 1.25, tone: 1 });
      } else if (roll < (inner ? 0.9 : 0.55)) {
        trees.push({ x: p[0], z: p[1], s: 0.8 + r() * 0.7, tone: Math.floor(r() * 3) });
      }
    }
  }
  const lamps: Lamp[] = [];
  for (let i = 0; i < ROAD.length; i += 3) {
    const a = ROAD[i], b = ROAD[(i + 1) % ROAD.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz) || 1;
    // Lamps on the inner verge (towards the plaza).
    const nx = -dz / L, nz = dx / L;
    const side = (PLAZA[0] - a[0]) * nx + (PLAZA[1] - a[1]) * nz > 0 ? 1 : -1;
    lamps.push({ x: a[0] + nx * (ROAD_HALF + 1.2) * side, z: a[1] + nz * (ROAD_HALF + 1.2) * side });
  }
  return { houses, trees, plazas, lamps, taken };
}

export const CREDIT_RISK_LAYOUT: CityLayout = {
  bounds: BOUNDS,
  districts: DISTRICT_POS,
  water: RIVER,
  road: ROAD_CONTROL,
  centre: PLAZA,
};
