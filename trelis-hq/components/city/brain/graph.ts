import type { CityData } from '@/lib/cities/types';
import type { CityLayout } from '@/lib/cities/layout';

// The Brain view's graph: districts as hubs joined by their links, buildings as satellites.
// It starts from the city's own plan (so the map matches the 3D city) and relaxes it with a
// small deterministic force simulation, so linked districts draw closer, Obsidian-style.

export interface GNode {
  id: string;
  kind: 'district' | 'building';
  x: number;
  y: number;
  r: number;
  colour: string;
  label: string;
  districtId: string;
}

export interface GEdge {
  a: string;
  b: string;
  kind: 'link' | 'member';
  mutual: boolean;
}

export interface Graph {
  nodes: GNode[];
  byId: Record<string, GNode>;
  edges: GEdge[];
  /** Neighbours of each node (both kinds of edge). */
  near: Record<string, Set<string>>;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
}

export function buildGraph(city: CityData, layout: CityLayout): Graph {
  const S = 6; // world metres → graph units
  const ds = city.districts.map((d) => {
    const p = layout.districts[d.id];
    return { id: d.id, x: p.x * S, y: p.z * S, vx: 0, vy: 0, r: 26 + Math.sqrt(d.buildings.length) * 5, d };
  });

  // Relax: repulsion between districts, springs along links, a gentle pull to the centre.
  const index = new Map(ds.map((n, i) => [n.id, i]));
  const springs = layout.links.map((l) => [index.get(l.a)!, index.get(l.b)!, l.mutual ? 1.4 : 1] as const);
  for (let it = 0; it < 260; it++) {
    const cool = 1 - it / 260;
    for (let i = 0; i < ds.length; i++)
      for (let j = i + 1; j < ds.length; j++) {
        const a = ds[i], b = ds[j];
        let dx = b.x - a.x, dy = b.y - a.y;
        const d2 = Math.max(400, dx * dx + dy * dy);
        const f = 9e6 / d2;
        const d = Math.sqrt(d2);
        dx /= d;
        dy /= d;
        a.vx -= dx * f; a.vy -= dy * f;
        b.vx += dx * f; b.vy += dy * f;
      }
    for (const [i, j, k] of springs) {
      const a = ds[i], b = ds[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1;
      const f = (d - 520) * 0.012 * k;
      a.vx += (dx / d) * f; a.vy += (dy / d) * f;
      b.vx -= (dx / d) * f; b.vy -= (dy / d) * f;
    }
    for (const n of ds) {
      n.vx -= n.x * 0.004;
      n.vy -= n.y * 0.004;
      const step = Math.min(30 * cool + 2, Math.hypot(n.vx, n.vy));
      const m = Math.hypot(n.vx, n.vy) || 1;
      n.x += (n.vx / m) * step;
      n.y += (n.vy / m) * step;
      n.vx *= 0.5;
      n.vy *= 0.5;
    }
  }
  // The hub stays at the centre.
  const hub = ds[0];
  if (hub) for (const n of ds.slice(1)) { n.x -= hub.x; n.y -= hub.y; }
  if (hub) { hub.x = 0; hub.y = 0; }

  const nodes: GNode[] = [];
  const edges: GEdge[] = [];
  for (const n of ds) {
    nodes.push({ id: n.id, kind: 'district', x: n.x, y: n.y, r: n.r, colour: n.d.colour, label: n.d.name, districtId: n.id });
    // Buildings: an arc of satellites facing away from the centre (all round for the hub).
    const k = n.d.buildings.length;
    const out = Math.atan2(n.y, n.x);
    const full = n === hub || (n.x === 0 && n.y === 0);
    const span = full ? Math.PI * 2 : Math.min(Math.PI * 1.5, 0.42 * k);
    const ring = n.r + 52 + (k > 9 ? 10 : 0);
    n.d.buildings.forEach((b, i) => {
      const t = full ? i / k : k === 1 ? 0.5 : i / (k - 1);
      const a = full ? -Math.PI / 2 + t * Math.PI * 2 : out - span / 2 + t * span;
      const rr = ring + (i % 2) * 16;
      nodes.push({ id: b.key, kind: 'building', x: n.x + Math.cos(a) * rr, y: n.y + Math.sin(a) * rr, r: 7, colour: n.d.colour, label: b.title, districtId: n.id });
      edges.push({ a: n.id, b: b.key, kind: 'member', mutual: false });
    });
  }
  for (const l of layout.links) edges.push({ a: l.a, b: l.b, kind: 'link', mutual: l.mutual });

  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
  const near: Record<string, Set<string>> = Object.fromEntries(nodes.map((n) => [n.id, new Set<string>()]));
  for (const e of edges) {
    near[e.a].add(e.b);
    near[e.b].add(e.a);
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const n of nodes) {
    minX = Math.min(minX, n.x - n.r - 90);
    maxX = Math.max(maxX, n.x + n.r + 90);
    minY = Math.min(minY, n.y - n.r - 40);
    maxY = Math.max(maxY, n.y + n.r + 50);
  }
  return { nodes, byId, edges, near, bounds: { minX, minY, maxX, maxY } };
}
