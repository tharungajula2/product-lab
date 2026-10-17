// Pure 2D path maths on the ground plane, shared by the 3D world and the 2D map.
export type P2 = [number, number];

/** Centripetal-free uniform Catmull-Rom through control points, `per` samples per segment. */
export function catmullRom(points: P2[], per = 8, closed = false): P2[] {
  const n = points.length;
  if (n < 2) return points.slice();
  const at = (i: number): P2 => (closed ? points[((i % n) + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  const segs = closed ? n : n - 1;
  const out: P2[] = [];
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}

export interface PathTable {
  pts: P2[];
  /** Cumulative length at each point. */
  cum: number[];
  length: number;
  closed: boolean;
}

export function pathTable(pts: P2[], closed = false): PathTable {
  const all = closed ? [...pts, pts[0]] : pts;
  const cum = [0];
  for (let i = 1; i < all.length; i++) cum.push(cum[i - 1] + Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]));
  return { pts: all, cum, length: cum[cum.length - 1], closed };
}

/** Position and heading (radians, around +y, 0 = +x) at distance `s` along the path; wraps on closed paths. */
export function sampleAt(t: PathTable, s: number, out: { x: number; z: number; heading: number } = { x: 0, z: 0, heading: 0 }) {
  const L = t.length;
  let d = t.closed ? ((s % L) + L) % L : Math.max(0, Math.min(L, s));
  let lo = 0, hi = t.cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (t.cum[mid] <= d) lo = mid;
    else hi = mid;
  }
  const seg = t.cum[hi] - t.cum[lo] || 1;
  d = (d - t.cum[lo]) / seg;
  const a = t.pts[lo], b = t.pts[hi];
  out.x = a[0] + (b[0] - a[0]) * d;
  out.z = a[1] + (b[1] - a[1]) * d;
  out.heading = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
  return out;
}

/** A ribbon polygon of half-width `w` around an open polyline (left edge out, right edge back). */
export function ribbon(pts: P2[], w: number): P2[] {
  const left: P2[] = [], right: P2[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz) || 1;
    const nx = -dz / len, nz = dx / len;
    left.push([pts[i][0] + nx * w, pts[i][1] + nz * w]);
    right.push([pts[i][0] - nx * w, pts[i][1] - nz * w]);
  }
  return [...left, ...right.reverse()];
}

/** Shortest distance from a point to a polyline. */
export function distToPolyline(p: P2, pts: P2[], closed = false): number {
  let best = Infinity;
  const all = closed ? [...pts, pts[0]] : pts;
  for (let i = 1; i < all.length; i++) {
    const [ax, az] = all[i - 1], [bx, bz] = all[i];
    const dx = bx - ax, dz = bz - az;
    const L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / L2));
    best = Math.min(best, Math.hypot(p[0] - (ax + t * dx), p[1] - (az + t * dz)));
  }
  return best;
}
