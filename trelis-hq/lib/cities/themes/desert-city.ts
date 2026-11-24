import type { CityData, CityDistrict } from '../types';
import type { CityLayout, LayoutBuilding, LayoutDistrict, P2, Spoke } from '../layout';
import { hash, rand01, rng, segDist } from './util';

// Theme "desert-city" (Mizan): a Gulf old town on a round sand plate. The first district is the
// hub, a plaza at the centre. The others are neighbourhoods on a ring around it, each with its
// landmark at its centre and one building per note on a ring around the landmark, leaving an
// entrance gap toward the hub where the spoke road comes in. Radial roads, ring roads, palms.

export type LandmarkKind =
  | 'arch' | 'garden' | 'tower' | 'hall' | 'souk' | 'clinic' | 'depot'
  | 'dome' | 'clock' | 'columns' | 'studio' | 'harbour' | 'spire';

/** Architectural family of a district's ordinary buildings. */
export type ArchStyle =
  | 'gateway' | 'garden' | 'glass' | 'apothecary' | 'souk' | 'clinic' | 'industrial'
  | 'treasury' | 'archive' | 'civic' | 'studio' | 'maritime' | 'modern';

const KIND_STYLE: Record<LandmarkKind, ArchStyle> = {
  arch: 'gateway',
  garden: 'garden',
  tower: 'glass',
  hall: 'apothecary',
  souk: 'souk',
  clinic: 'clinic',
  depot: 'industrial',
  dome: 'treasury',
  clock: 'archive',
  columns: 'civic',
  studio: 'studio',
  harbour: 'maritime',
  spire: 'modern',
};

const STYLE_KIND = Object.fromEntries(Object.entries(KIND_STYLE).map(([k, s]) => [s, k])) as Record<ArchStyle, LandmarkKind>;

// Read the landmark's art direction for its kind. First match wins; order matters
// ("a dispatch tower over a depot" is a depot, not a tower).
const RULES: [RegExp, LandmarkKind][] = [
  [/harbou?r|\bport\b|\bships?\b|lighthouse|\bdocks?\b|\bpier\b/i, 'harbour'],
  [/\bsouk\b|market|bazaar|\bstalls?\b/i, 'souk'],
  [/clinic|hospital|ambulance|helipad/i, 'clinic'],
  [/dispatch|depot|warehouse|factory|\bvans?\b|workshop floor/i, 'depot'],
  [/\bclock/i, 'clock'],
  [/court|column|pillar|temple|parliament|senate/i, 'columns'],
  [/\bdome|counting|\bscales?\b|\bbank\b|vault|treasury/i, 'dome'],
  [/pharmac|apothecar|\bjars?\b|shel(f|ves)/i, 'hall'],
  [/workshop|studio|whiteboard|atelier/i, 'studio'],
  [/\bpark\b|garden|grove|botanic|orchard/i, 'garden'],
  [/tower|laborator|\blab\b|spiral|skyscraper/i, 'tower'],
  [/\barch\b|\bgate|portal|entrance/i, 'arch'],
];


export function landmarkKind(d: Pick<CityDistrict, 'id' | 'landmark' | 'style'>): LandmarkKind {
  const style = d.style?.toLowerCase() as ArchStyle | LandmarkKind | undefined;
  if (style && style in KIND_STYLE) return style as LandmarkKind;
  if (style && style in STYLE_KIND) return STYLE_KIND[style as ArchStyle];
  for (const [re, kind] of RULES) if (re.test(d.landmark)) return kind;
  const all = Object.keys(KIND_STYLE) as LandmarkKind[];
  return all[hash(d.id) % all.length];
}

export function archStyle(kind: LandmarkKind): ArchStyle {
  return KIND_STYLE[kind];
}

// Height multiplier per style: glass towers stand tall, souks and gardens stay low.
const STYLE_HEIGHT: Record<ArchStyle, number> = {
  gateway: 0.85, garden: 0.55, glass: 1.4, apothecary: 0.8, souk: 0.6, clinic: 1, industrial: 0.7,
  treasury: 0.85, archive: 0.95, civic: 0.8, studio: 0.9, maritime: 0.75, modern: 1.15,
};

const LANDMARK_H: Record<LandmarkKind, number> = {
  arch: 15, garden: 9, tower: 28, hall: 12, souk: 8, clinic: 13, depot: 19,
  dome: 15, clock: 23, columns: 11, studio: 11, harbour: 21, spire: 24,
};

const SLOT_ARC = 9.2;
const OPEN = 0.8; // share of a district ring used by buildings; the rest is the entrance gap
const ROAD_W = 3.4;
const GAP = 10;

function ringFor(n: number, base: number): number {
  return Math.max(base, (n * SLOT_ARC) / (2 * Math.PI * OPEN));
}

function districtRadius(d: CityDistrict, hub: boolean): { ring: number; r: number; lr: number } {
  const lr = hub ? 7 : 6;
  const n = d.buildings.length;
  const base = lr + (hub ? 11 : 8);
  // Up to 14 buildings on one ring; beyond that the ring simply grows (still one row, still readable).
  const ring = ringFor(hub ? Math.ceil(n / 0.85) : n, base);
  return { ring, r: ring + 6, lr };
}

const flat = () => 0;

export function layoutDesertCity(city: CityData): CityLayout {
  const [hubD, ...others] = city.districts;
  const districts: Record<string, LayoutDistrict> = {};
  const buildings: Record<string, LayoutBuilding> = {};

  const sizes = city.districts.map((d, i) => ({ d, ...districtRadius(d, i === 0) }));
  const hubSize = sizes[0];
  const ringSizes = sizes.slice(1);
  const maxR = Math.max(0, ...ringSizes.map((s) => s.r));
  const total = ringSizes.reduce((a, s) => a + 2 * s.r + GAP, 0);
  const R = others.length ? Math.max(hubSize.r + maxR + 30, total / (2 * Math.PI)) : 0;

  const place = (s: (typeof sizes)[number], x: number, z: number, angle: number, hub: boolean) => {
    const kind = landmarkKind(s.d);
    const style = archStyle(kind);
    districts[s.d.id] = {
      id: s.d.id,
      x,
      z,
      r: s.r,
      angle,
      hub,
      y: 0,
      kind,
      style,
      park: kind === 'garden' || kind === 'souk',
      colour: s.d.colour,
      landmark: { r: s.lr, h: LANDMARK_H[kind] },
      ring: s.ring,
    };
    // Buildings on a ring around the landmark. The entrance gap faces the hub (for the hub: the viewer).
    const n = s.d.buildings.length;
    const toHub = hub ? Math.PI / 4 : Math.atan2(-z, -x);
    const open = hub ? 0.86 : OPEN;
    const start = toHub + Math.PI * (1 - open);
    const span = 2 * Math.PI * open;
    s.d.buildings.forEach((b, i) => {
      const t = n === 1 ? 0.5 : i / (n - 1);
      const a = start + span * t;
      const v = rand01(b.key);
      const bx = x + Math.cos(a) * s.ring;
      const bz = z + Math.sin(a) * s.ring;
      const h = (3.4 + Math.min(9, b.words / 55)) * STYLE_HEIGHT[style] * (0.9 + rand01(b.key, 2) * 0.25);
      buildings[b.key] = {
        key: b.key,
        districtId: s.d.id,
        x: bx,
        y: 0,
        z: bz,
        rot: -a + Math.PI / 2,
        w: 4.4 + rand01(b.key, 3) * 1.5,
        d: 3.9 + rand01(b.key, 4) * 1.3,
        h: Math.max(2.4, h),
        v,
      };
    });
  };

  place(hubSize, 0, 0, 0, true);
  // Each district gets an angular share in proportion to its size, so neighbours never touch.
  // District 2 sits at the top of the default (isometric) view; the tour runs clockwise on screen.
  let acc = -0.75 * Math.PI - (ringSizes.length ? (Math.PI * (2 * ringSizes[0].r + GAP)) / total : 0);
  for (const s of ringSizes) {
    const share = (2 * Math.PI * (2 * s.r + GAP)) / total;
    const a = acc + share / 2;
    acc += share;
    place(s, Math.cos(a) * R, Math.sin(a) * R, a, false);
  }

  // Roads: the plaza ring, a boulevard between plaza and neighbourhoods, and a spoke to each landmark.
  const plazaRing = hubSize.r + 2;
  const minInner = Math.min(...ringSizes.map((s) => R - s.r), Infinity);
  const boulevard = others.length ? Math.max(plazaRing + 14, minInner - 7) : 0;
  const rings = [{ r: plazaRing, w: ROAD_W }];
  if (others.length) rings.push({ r: boulevard, w: ROAD_W });
  const spokes: Spoke[] = others.map((d) => {
    const p = districts[d.id];
    const ux = Math.cos(p.angle), uz = Math.sin(p.angle);
    const end = R - p.landmark.r - 3;
    return { to: d.id, a: [ux * plazaRing, uz * plazaRing], b: [ux * end, uz * end] };
  });

  const radius = (others.length ? R + maxR : hubSize.r) + 14;

  // Street lamps along the boulevard and the spokes.
  const lamps: P2[] = [];
  if (others.length) {
    const count = Math.max(12, Math.round((2 * Math.PI * boulevard) / 15));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.05;
      lamps.push([Math.cos(a) * (boulevard + ROAD_W / 2 + 1), Math.sin(a) * (boulevard + ROAD_W / 2 + 1)]);
    }
  }
  const pc = Math.round((2 * Math.PI * plazaRing) / 11);
  for (let i = 0; i < pc; i++) {
    const a = (i / pc) * Math.PI * 2;
    lamps.push([Math.cos(a) * (plazaRing - ROAD_W / 2 - 1), Math.sin(a) * (plazaRing - ROAD_W / 2 - 1)]);
  }
  for (const s of spokes) {
    const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
    const ux = (s.b[0] - s.a[0]) / len, uz = (s.b[1] - s.a[1]) / len;
    for (let t = 9; t < len - 4; t += 12) {
      if (Math.abs(Math.hypot(s.a[0] + ux * t, s.a[1] + uz * t) - boulevard) < 5) continue;
      lamps.push([s.a[0] + ux * t - uz * (ROAD_W / 2 + 0.9), s.a[1] + uz * t + ux * (ROAD_W / 2 + 0.9)]);
    }
  }

  // Trees: seeded scatter on open ground, clear of districts, roads and each other.
  const rand = rng(hash(city.id));
  const trees: [number, number, number][] = [];
  const clear = (p: P2, pad: number) => {
    if (Math.hypot(p[0], p[1]) > radius - 5) return false;
    for (const d of Object.values(districts)) {
      if (d.kind === 'garden' && !d.hub) continue;
      if (Math.hypot(p[0] - d.x, p[1] - d.z) < d.r + pad) return false;
    }
    for (const r of rings) if (Math.abs(Math.hypot(p[0], p[1]) - r.r) < r.w / 2 + pad) return false;
    for (const s of spokes) if (segDist(p, s.a, s.b) < ROAD_W / 2 + pad) return false;
    for (const t of trees) if (Math.hypot(p[0] - t[0], p[1] - t[1]) < 2.4) return false;
    return true;
  };
  for (let i = 0; i < 4000 && trees.length < 300; i++) {
    const a = rand() * Math.PI * 2;
    const rr = Math.sqrt(rand()) * (radius - 4);
    const p: P2 = [Math.cos(a) * rr, Math.sin(a) * rr];
    if (clear(p, 1.6)) trees.push([p[0], p[1], 0.75 + rand() * 0.6]);
  }
  // Garden districts are parks: trees between the landmark and the buildings.
  for (const d of Object.values(districts)) {
    if (d.kind !== 'garden' || d.hub) continue;
    const n = Math.round(d.ring * 2.2);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const rr = d.landmark.r + 2.5 + rand() * (d.ring - d.landmark.r - 6);
      const p: P2 = [d.x + Math.cos(a) * rr, d.z + Math.sin(a) * rr];
      if (spokes.some((s) => segDist(p, s.a, s.b) < ROAD_W / 2 + 1.2)) continue;
      if (trees.every((t) => Math.hypot(p[0] - t[0], p[1] - t[1]) > 2.2)) trees.push([p[0], p[1], 0.7 + rand() * 0.5]);
    }
  }

  // Undirected links: each pair once, marked mutual when both districts list each other.
  const pairs = new Map<string, { a: string; b: string; mutual: boolean }>();
  for (const d of city.districts) {
    for (const l of d.links) {
      const k = [d.id, l].sort().join('|');
      const e = pairs.get(k);
      if (e) e.mutual = true;
      else pairs.set(k, { a: d.id, b: l, mutual: false });
    }
  }

  return {
    theme: 'desert-city',
    districts,
    order: city.districts.map((d) => d.id),
    buildings,
    hubId: hubD?.id ?? '',
    ringRadius: R,
    radius,
    roads: { rings, spokes, width: ROAD_W },
    trees,
    lamps,
    links: [...pairs.values()],
    bounds: { minX: -radius, maxX: radius, minZ: -radius, maxZ: radius },
    lanes: [],
    outline: null,
    height: flat,
  };
}
