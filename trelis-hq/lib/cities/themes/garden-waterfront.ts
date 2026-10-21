import type { CityData } from '../types';
import type { CityLayout, Lane, LayoutBuilding, LayoutDistrict, P2 } from '../layout';
import { TRELIS_CITY, type BuildingConfig, type BuildingStyle } from '@/content/site/city.config';
import { rng, segDist } from './util';

// Theme "garden-waterfront" (Trelis): one garden city on the water, laid out from
// content/site/city.config.ts. Three quarters on a round diorama board:
//   Harbour Plaza (front, by the sea): a stone plaza on a quay, a promenade of umbrella pines,
//     a fountain, lamps and a lighthouse on a breakwater.
//   Garden Quarter (centre, flat): glass and timber on tree-lined avenues round a park with a pond.
//   Hillside Old Town (back, on a plateau): terracotta and cream stone, cypresses, vineyard
//     terraces on the slope below it, a winding road up.
// A river runs along the foot of the hill and down the right side to the sea, with three bridges.
//
// Plan coordinates: the config's [x, y] is (u, v): u to the right of the opening view, v toward
// the viewer. World x/z = that plane turned 45° (the camera looks from +x, +z). Pure, no three.js.

const S = Math.SQRT1_2;
/** World [x, z] of a plan point (u, v). */
export const W = (u: number, v: number): P2 => [(u + v) * S, (v - u) * S];
/** Plan (u, v) of a world point. */
export const UV = (x: number, z: number): P2 => [(x - z) * S, (x + z) * S];
/** Yaw of the plan frame: a Sink turned by this takes (u, v) as its local (x, z). */
export const PLAN_YAW = Math.PI / 4;

export const BOARD_R = 112;
export const LAND = 0.7;
export const WATER_Y = 0;
const HILL = 10;
const RIVER_W = 7;

export interface Spec {
  /** Footprint (width along the front, depth). */
  w: number;
  d: number;
  /** Storey height, base (plinth) height, roof or crown height above the last storey. */
  storey: number;
  base: number;
  roof: number;
  /** Radius of level ground round it. */
  r: number;
}

/** The size of every style: shared by the plan (floors, hit-boxes, labels) and the kit (the 3D). */
export const SPECS: Record<BuildingStyle, Spec> = {
  'harbour-hall': { w: 13, d: 10, storey: 3.1, base: 1.1, roof: 7.5, r: 11 },
  'garden-tower': { w: 11, d: 11, storey: 4.0, base: 1.6, roof: 11, r: 10 },
  villa: { w: 14, d: 9, storey: 3.3, base: 0.9, roof: 7, r: 16 },
  harbour: { w: 10, d: 7.5, storey: 3.1, base: 0.9, roof: 3.4, r: 8 },
  garden: { w: 9.5, d: 9.5, storey: 3.7, base: 1.0, roof: 3, r: 8 },
  'old-town': { w: 8.5, d: 7.5, storey: 3.0, base: 0.8, roof: 3, r: 7.5 },
};

export interface Plot {
  id: string;
  name: string;
  u: number;
  v: number;
  /** Ground level of its plot. */
  y: number;
  /** Front direction in the plan, radians (0 = toward the viewer). */
  facing: number;
  style: BuildingStyle;
  quarter: BuildingConfig['quarter'];
  active: boolean;
  /** Floors (active) or storeys (reserved). */
  storeys: number;
  colour: string;
  /** Floor keys, bottom to top (active only). */
  floors: string[];
  /** Floor accent colours, bottom to top (active only). */
  accents: (string | undefined)[];
}

export interface Bridge {
  u: number;
  v: number;
  /** Direction of the deck in the plan (radians, 0 = along +v). */
  dir: number;
  len: number;
}

export interface WaterfrontExtras {
  plots: Plot[];
  river: P2[];
  bridges: Bridge[];
  /** Tree kinds, parallel to layout.trees: 0 round, 1 umbrella pine, 2 cypress, 3 olive. */
  treeKinds: number[];
  /** Benches: u, v, facing (plan radians), flattened. */
  benches: number[];
  /** Vine rows on the terraces: u, v, length (along u), flattened. */
  vines: number[];
  /** Terrace walls: u, v, length, flattened. */
  walls: number[];
  /** Flower beds and hedges: u, v, size, kind (0 flowers, 1 hedge), flattened. */
  beds: number[];
  /** Where boats sail (closed loops on the sea, a stretch of river), plan points. */
  boatPaths: P2[][];
  park: { u: number; v: number; r: number };
  plaza: { u0: number; u1: number; v0: number; v1: number };
  lighthouse: { u: number; v: number };
  fountain: { u: number; v: number };
}

export const TREE = { round: 0, pine: 1, cypress: 2, olive: 3 } as const;

// ─── the land ───────────────────────────────────────────────────────────────

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function chaikin(pts: P2[], n: number): P2[] {
  let p = pts;
  for (let k = 0; k < n; k++) {
    const q: P2[] = [p[0]];
    for (let i = 0; i < p.length - 1; i++) {
      const [a, b] = [p[i], p[i + 1]];
      q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    q.push(p[p.length - 1]);
    p = q;
  }
  return p;
}

/** The river, in plan points: along the foot of the hill, then down the right side to the sea. */
const RIVER: P2[] = chaikin(
  [[-125, -31], [-92, -29], [-62, -26.5], [-36, -24.5], [-12, -22.5], [12, -21.5], [33, -17], [45, -6], [50, 8], [49, 24], [50.5, 38], [51, 60]],
  3,
);

/** Radius of the land in the plan at angle `a` (wanders a little). */
const landR = (a: number) => 99 + 2.6 * Math.sin(3 * a + 1) + 1.8 * Math.sin(7 * a + 0.4);
/** The sea front: a straight quay at the harbour, coves either side. */
const coastV = (u: number) => {
  const au = Math.abs(u);
  return au <= 48 ? 50 : 50 - (au - 48) * 0.5 + 2.2 * Math.sin(u * 0.17);
};
/** Signed distance to the shore, positive on land. */
function shore(u: number, v: number) {
  return Math.min(coastV(u) - v, landR(Math.atan2(u, v)) - Math.hypot(u, v));
}
const hill = (u: number, v: number) => HILL * smooth(-30, -56, v) * (1 - smooth(70, 96, Math.abs(u)));

function riverDist(u: number, v: number) {
  let d = Infinity;
  for (let i = 0; i < RIVER.length - 1; i++) d = Math.min(d, segDist([u, v], RIVER[i], RIVER[i + 1]));
  return d;
}

/** Ground height at a plan point, before plots are levelled. */
function natural(u: number, v: number) {
  return LAND + hill(u, v) + 0.18 * Math.sin(u * 0.11 + 0.6) * Math.cos(v * 0.09 - 0.3) * (1 - smooth(20, 50, v));
}

function makeHeight(plots: { u: number; v: number; r: number; y: number }[]) {
  return (x: number, z: number) => {
    const [u, v] = UV(x, z);
    let h = natural(u, v);
    for (const p of plots) {
      const k = 1 - smooth(p.r, p.r + 5, Math.hypot(u - p.u, v - p.v));
      if (k > 0) h = lerp(h, p.y, k);
    }
    const sd = shore(u, v);
    const quay = Math.abs(u) < 48 && v > 30;
    if (sd < 0) return lerp(0.1, -2.6, smooth(0, 7, -sd));
    h = lerp(0.12, h, smooth(0, quay ? 0.35 : 6, sd));
    const rd = riverDist(u, v) - RIVER_W / 2;
    if (rd < 0) h = Math.min(h, lerp(-0.25, -1.7, smooth(0, 2, -rd)));
    else if (rd < 3) h = Math.min(h, lerp(-0.25, h, smooth(0, 3, rd)));
    return h;
  };
}

/** The promenade: straight along the quay, then following the coves either side. */
function promenade(): P2[] {
  const pts: P2[] = [];
  for (let u = -84; u <= 84; u += 4) {
    const v = Math.abs(u) <= 48 ? 46.5 : coastV(u) - 5.5;
    if (shore(u, v) > 2.5) pts.push([u, v]);
  }
  return chaikin(pts, 1);
}

// ─── the plan ───────────────────────────────────────────────────────────────

const cache = new WeakMap<CityData, CityLayout>();

export function layoutGardenWaterfront(city: CityData): CityLayout {
  const hit = cache.get(city);
  if (hit) return hit;
  const r = rng(20261021);
  const cfg = TRELIS_CITY.buildings;
  const byId = Object.fromEntries(city.districts.map((d) => [d.id, d]));

  // Plots: every building of the config, active or reserved.
  const plots: Plot[] = cfg.map((b) => {
    const [u, v] = b.position;
    const d = byId[b.id];
    const active = b.status === 'active' && !!d;
    return {
      id: b.id,
      name: b.name,
      u,
      v,
      y: natural(u, v),
      facing: ((b.facing ?? 0) * Math.PI) / 180,
      style: b.style,
      quarter: b.quarter,
      active,
      storeys: active ? d.buildings.length : Math.max(1, Math.min(8, b.storeys ?? 3)),
      colour: d?.colour ?? b.colour ?? '#8FA39A',
      floors: active ? d.buildings.map((f) => f.key) : [],
      accents: active ? d.buildings.map((f) => f.accent) : [],
    };
  });

  const park = { u: -31, v: -5, r: 11 };
  const plaza = { u0: -47, u1: 42, v0: 27, v1: 50 };
  const fountain = { u: 4, v: 39 };
  const lighthouse = { u: -37, v: 75 };
  const levels = [
    ...plots.map((p) => ({ u: p.u, v: p.v, r: SPECS[p.style].r, y: p.y })),
    { u: park.u, v: park.v, r: park.r + 2, y: LAND },
  ];
  const height = makeHeight(levels);
  const hAt = (u: number, v: number) => height(...W(u, v));

  // Districts (the active buildings) and their floors.
  const districts: Record<string, LayoutDistrict> = {};
  const buildings: Record<string, LayoutBuilding> = {};
  for (const p of plots) {
    if (!p.active) continue;
    const sp = SPECS[p.style];
    const [x, z] = W(p.u, p.v);
    const rot = PLAN_YAW + p.facing + Math.PI;
    const top = sp.base + p.storeys * sp.storey;
    districts[p.id] = {
      id: p.id,
      x,
      y: p.y,
      z,
      r: sp.r,
      angle: 0,
      hub: false,
      kind: p.style,
      style: p.style,
      park: p.quarter !== 'harbour',
      colour: p.colour,
      landmark: { r: Math.max(sp.w, sp.d) * 0.5 + (p.style === 'villa' ? 3 : 0.5), h: top + sp.roof },
      ring: sp.r,
      tower: true,
    };
    p.floors.forEach((key, i) => {
      const y = p.y + sp.base + i * sp.storey;
      buildings[key] = {
        key,
        districtId: p.id,
        x,
        y,
        z,
        rot,
        w: sp.w,
        d: sp.d,
        h: sp.storey,
        v: (i * 0.37) % 1,
        pick: false,
        label: [x, y + sp.storey * 0.62, z],
        ...(p.accents[i] ? { accent: p.accents[i] } : {}),
      };
    });
  }
  const order = city.districts.map((d) => d.id).filter((id) => districts[id]);

  // Lanes: the promenade, the avenues, the road up the hill, the Old Town streets, the park path.
  const lanesUV: { pts: P2[]; w: number; kind: Lane['kind'] }[] = [
    { pts: promenade(), w: 5, kind: 'lane' },
    { pts: chaikin([[-4, 29], [-4, 12], [-5, -12], [-11, -18], [-12, -27], [-17, -33], [-21, -38], [5, -44], [7, -47], [-15, -52], [-14, -56], [-6, -59.5]], 2), w: 4.4, kind: 'lane' },
    { pts: [[-70, 10], [-40, 10], [0, 10], [46, 10], [56, 10], [63, 10]], w: 4.4, kind: 'lane' },
    { pts: chaikin([[56, 10], [62, 2], [62, -12], [58, -24]], 2), w: 3, kind: 'path' },
    { pts: [[-48, -60], [-20, -60], [10, -60], [38, -60]], w: 3.6, kind: 'lane' },
    { pts: chaikin([[-42, -60], [-40, -74], [-39, -92]], 1), w: 2.6, kind: 'path' },
    { pts: chaikin([[34, -60], [33, -76], [31, -92]], 1), w: 2.6, kind: 'path' },
    { pts: Array.from({ length: 33 }, (_, i) => [park.u + Math.cos((i / 32) * Math.PI * 2) * (park.r + 2.4), park.v + Math.sin((i / 32) * Math.PI * 2) * (park.r + 2.4)] as P2), w: 2.2, kind: 'path' },
    { pts: [[-4, 46.5], [-4, 29]], w: 4.4, kind: 'lane' },
  ];
  const lanes: Lane[] = lanesUV.map((l) => ({ pts: l.pts.map(([u, v]) => W(u, v)), w: l.w, kind: l.kind }));

  // Bridges: where a lane meets the river, across it.
  const bridges: Bridge[] = [];
  for (const [u, v] of [[-12, -23], [50, 10], [50.6, 46.5]] as P2[]) {
    let best = 0, bd = Infinity;
    for (let i = 0; i < RIVER.length - 1; i++) {
      const d = segDist([u, v], RIVER[i], RIVER[i + 1]);
      if (d < bd) {
        bd = d;
        best = i;
      }
    }
    const a = RIVER[best], b = RIVER[best + 1];
    const along = Math.atan2(b[0] - a[0], b[1] - a[1]);
    bridges.push({ u, v, dir: along + Math.PI / 2, len: RIVER_W + 6.5 });
  }

  // Keep-outs for scatter: plots, lanes, river, water, plaza, park.
  const clear = (u: number, v: number, m: number, lanePad = Math.max(0.6, 1.2 + m)) => {
    if (shore(u, v) < 4 + m) return false;
    if (riverDist(u, v) < RIVER_W / 2 + 3 + m) return false;
    for (const p of plots) if (Math.hypot(u - p.u, v - p.v) < SPECS[p.style].r + m) return false;
    for (const l of lanesUV) for (let i = 0; i < l.pts.length - 1; i++) if (segDist([u, v], l.pts[i], l.pts[i + 1]) < l.w / 2 + lanePad) return false;
    if (u > plaza.u0 - 1 && u < plaza.u1 + 1 && v > plaza.v0 - 1) return false;
    if (Math.hypot(u - park.u, v - park.v) < park.r + 1 + m) return false;
    return true;
  };

  const trees: [number, number, number][] = [];
  const kinds: number[] = [];
  const tree = (u: number, v: number, k: number, kind: number) => {
    const [x, z] = W(u, v);
    trees.push([x, z, k]);
    kinds.push(kind);
  };
  const lamps: P2[] = [];
  const lamp = (u: number, v: number) => lamps.push(W(u, v));
  const benches: number[] = [];
  const bench = (u: number, v: number, f: number) => benches.push(u, v, f);

  // The promenade: umbrella pines, lamps and benches along the quay.
  for (let u = -46; u <= 38; u += 10.5) {
    if (Math.abs(u - fountain.u) < 8) continue;
    if (plots.some((p) => Math.abs(u - p.u) < SPECS[p.style].w / 2 + 3.5 && Math.abs(43.2 - p.v) < SPECS[p.style].d / 2 + 3)) continue;
    tree(u, 43.2, 1.0 + r() * 0.15, TREE.pine);
  }
  for (let u = -50; u <= 44; u += 9) lamp(u, 49.2);
  for (let u = -41; u <= 36; u += 21) bench(u + 4.5, 48.6, 0);
  // The main avenue and the cross avenue: round trees in rows, lamps between.
  for (let v = 24; v >= -12; v -= 6.5) {
    if (Math.abs(v - 10) < 4) continue;
    for (const s of [-1, 1]) if (clear(-4 + s * 4.6, v, -2.6)) tree(-4 + s * 4.6, v, 0.85 + r() * 0.15, TREE.round);
  }
  for (let u = -64; u <= 42; u += 7) {
    if (Math.abs(u + 4) < 5) continue;
    for (const s of [-1, 1]) if (clear(u, 10 + s * 4.6, -2.6)) tree(u, 10 + s * 4.6, 0.8 + r() * 0.2, TREE.round);
  }
  for (let v = 22; v >= -10; v -= 13) lamp(-7.2, v);
  for (let u = -58; u <= 40; u += 14) lamp(u, 13.2);
  // The park: a ring of trees round the pond, benches facing the water.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.2;
    const rr = park.r + 5.2 + (i % 2) * 1.6;
    const u = park.u + Math.cos(a) * rr, v = park.v + Math.sin(a) * rr;
    if (clear(u, v, -3.4)) tree(u, v, 0.9 + r() * 0.25, i % 4 === 0 ? TREE.pine : TREE.round);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.6;
    bench(park.u + Math.cos(a) * (park.r + 0.4), park.v + Math.sin(a) * (park.r + 0.4), Math.atan2(-Math.cos(a), -Math.sin(a)));
  }
  // The road up the hill: cypresses on both sides, lamps at the turns.
  const hillRoad = lanesUV[1].pts;
  for (let i = 0; i < hillRoad.length - 1; i += 2) {
    const [a, b] = [hillRoad[i], hillRoad[i + 1]];
    if (a[1] > -26) continue;
    const dx = b[0] - a[0], dv = b[1] - a[1], L = Math.hypot(dx, dv) || 1;
    for (const s of [-1, 1]) {
      const u = a[0] + (-dv / L) * s * 3.6, v = a[1] + (dx / L) * s * 3.6;
      if (clear(u, v, -2.6)) tree(u, v, 0.8 + r() * 0.2, TREE.cypress);
    }
  }
  for (const [u, v] of [[-14, -30], [-19, -40], [5, -47], [-12, -54]] as P2[]) lamp(u + 2.8, v);
  // The Old Town street: lamps, cypresses behind the houses.
  for (let u = -44; u <= 34; u += 13) lamp(u, -57.4);
  for (const [u, v] of [[-50, -70], [-48, -84], [40, -72], [42, -86], [-12, -92], [8, -94], [-36, -96], [26, -97]] as P2[]) {
    if (clear(u, v, -1)) tree(u, v, 1.0 + r() * 0.2, TREE.cypress);
  }
  // Bridges get a lamp at each end.
  for (const b of bridges) for (const s of [-1, 1]) lamp(b.u + Math.sin(b.dir) * s * (b.len / 2 + 0.6) + Math.cos(b.dir) * 2.6, b.v + Math.cos(b.dir) * s * (b.len / 2 + 0.6) - Math.sin(b.dir) * 2.6);

  // Vineyard terraces on the slope below the Old Town, either side of the road.
  const vines: number[] = [];
  const walls: number[] = [];
  for (let v = -35; v >= -55; v -= 2.6) {
    for (const [u0, u1] of [[-74, -27], [14, 70]]) {
      const row = Math.round((-35 - v) / 2.6);
      for (let u = u0; u < u1; u += 5.2) {
        const uc = u + 2.3;
        if (shore(uc, v) < 6 || hAt(uc, v) < 1.4) continue;
        if (!clear(uc - 1.6, v, -5, 1.2) || !clear(uc + 1.6, v, -5, 1.2)) continue;
        vines.push(uc, v, 4.4);
        if (row % 3 === 2) walls.push(uc, v + 1.3, 5.2);
      }
    }
  }
  // Olive groves on the plateau's flanks and round the back.
  for (let i = 0; i < 180; i++) {
    const u = (r() * 2 - 1) * 82, v = -60 - r() * 36;
    if (Math.abs(u) < 46 && v > -98) continue;
    if (clear(u, v, 0.4)) tree(u, v, 0.85 + r() * 0.3, TREE.olive);
  }
  // Meadows: the west lawns, the east bank, the hill foot. Round trees and pines, never in rows.
  for (let i = 0; i < 900; i++) {
    const u = (r() * 2 - 1) * 95, v = -28 + r() * 70;
    if (!clear(u, v, 0.6)) continue;
    // Leave the middle of the Garden Quarter open and lawned.
    if (Math.abs(u) < 44 && v > -16 && v < 26 && r() < 0.6) continue;
    tree(u, v, 0.75 + r() * 0.4, r() < 0.2 ? TREE.pine : TREE.round);
  }

  // Flower beds and clipped hedges in the Garden Quarter and the plaza.
  const beds: number[] = [];
  for (const [u, v, s, k] of [
    [-14, 31, 3.2, 0], [20, 31, 3.2, 0], [-30, 31, 2.6, 1], [34, 31, 2.6, 1],
    [-12, 4, 3, 0], [16, 4, 3, 0], [22, -20, 2.4, 1], [-22, 18, 2.4, 1],
    [-4, -63, 2.2, 0], [-24, -58.5, 2, 1], [16, -58.5, 2, 1],
  ] as [number, number, number, number][]) beds.push(u, v, s, k);

  // Boats: two loops on the sea, one stretch of river.
  const boatPaths: P2[][] = [
    Array.from({ length: 25 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return [10 + Math.cos(a) * 34, 74 + Math.sin(a) * 9] as P2;
    }),
    Array.from({ length: 25 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return [74 + Math.cos(a) * 12, 66 + Math.sin(a) * 7] as P2;
    }),
    RIVER.filter(([u, v]) => u > -80 && u < 30 && v < -15),
  ];

  // The land's outline (for plans): march out along rays to the shore.
  const outline: P2[] = [];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    let rr = 0;
    while (rr < 110 && shore(Math.sin(a) * rr, Math.cos(a) * rr) > 0) rr += 0.5;
    const p = W(Math.sin(a) * rr, Math.cos(a) * rr);
    outline.push(p);
    minX = Math.min(minX, p[0]);
    maxX = Math.max(maxX, p[0]);
    minZ = Math.min(minZ, p[1]);
    maxZ = Math.max(maxZ, p[1]);
  }

  const [wx, wz] = W(0, 40);
  const layout: CityLayout = {
    theme: 'garden-waterfront',
    districts,
    order,
    buildings,
    hubId: order[0] ?? '',
    ringRadius: 60,
    radius: BOARD_R,
    roads: { rings: [], spokes: [], width: 4 },
    lanes,
    outline,
    trees,
    lamps,
    links: [],
    bounds: { minX, maxX, minZ, maxZ },
    height,
    water: [{ pts: RIVER.map(([u, v]) => W(u, v)), w: RIVER_W, kind: 'lane' }],
    welcome: { x: wx, y: LAND, z: wz, zoom: 2.3 },
    extras: {
      plots,
      river: RIVER,
      bridges,
      treeKinds: kinds,
      benches,
      vines,
      walls,
      beds,
      boatPaths,
      park,
      plaza,
      lighthouse,
      fountain,
    } satisfies WaterfrontExtras as unknown as Record<string, unknown>,
  };
  cache.set(city, layout);
  return layout;
}
