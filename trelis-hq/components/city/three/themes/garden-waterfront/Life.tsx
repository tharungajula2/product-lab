'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { P2 } from '@/lib/cities/layout';
import { W, WATER_Y, type WaterfrontExtras } from '@/lib/cities/themes/garden-waterfront';
import { rng } from '@/lib/cities/themes/util';
import { useCity, useCityApi } from '../../../store';
import { geometries, materials, noRaycast } from '../../kit';
import { env } from '../../env';

// Waterfront life, slow and calm: people strolling the promenade, the avenues and the lanes (and
// over the bridges), sailing boats on the sea and a rowing boat on the river, gulls over the harbour
// and swallows over the hill by day. All instanced; frozen with reduced motion.

interface Track {
  pts: P2[];
  acc: number[];
  len: number;
  loop: boolean;
}

function track(pts: P2[]): Track {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const a = pts[0], b = pts[pts.length - 1];
  return { pts, acc, len: acc[acc.length - 1], loop: Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.5 };
}

function along(t: Track, d: number, out: { x: number; z: number; h: number }) {
  let i = 1;
  while (i < t.acc.length - 1 && t.acc[i] < d) i++;
  const a = t.pts[i - 1], b = t.pts[i];
  const seg = t.acc[i] - t.acc[i - 1] || 1;
  const k = Math.max(0, Math.min(1, (d - t.acc[i - 1]) / seg));
  out.x = a[0] + (b[0] - a[0]) * k;
  out.z = a[1] + (b[1] - a[1]) * k;
  out.h = Math.atan2(b[1] - a[1], b[0] - a[0]);
}

interface Mover {
  t: Track;
  off: number;
  speed: number;
  side: number;
}

/** Distance along a track at time t: round a loop, or back and forth along a line. Returns whether it is going back. */
function travel(m: Mover, t: number): [number, boolean] {
  const L = m.t.len;
  let d = m.off + m.speed * t;
  if (m.t.loop) return [((d % L) + L) % L, false];
  d = ((d % (2 * L)) + 2 * L) % (2 * L);
  return d > L ? [2 * L - d, true] : [d, false];
}

const CLOTHES = ['#F4F1EA', '#2F5A3C', '#C8875A', '#4A6FA5', '#D4A24C', '#8A6BBE', '#B5533C', '#E8E2D4', '#5B6660', '#1C7A60'];
const SKIN = ['#E8C3A0', '#C99A72', '#A87452', '#F0D2B4', '#8D5A3B'];
const HULLS = ['#F4F1EA', '#2F5A3C', '#B5533C', '#4A6FA5'];

function wingGeometry() {
  const g = new THREE.BufferGeometry();
  const v = [0, 0, 0.35, -1, 0.35, -0.2, 0, 0, -0.35, 0, 0, 0.35, 0, 0, -0.35, 1, 0.35, -0.2];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

export function WaterfrontLife() {
  const api = useCityApi();
  const layout = useCity((s) => s.layout);
  const lite = useCity((s) => s.lite);
  const ex = layout.extras as unknown as WaterfrontExtras;

  const { people, boats } = useMemo(() => {
    const r = rng(23);
    const tracks = layout.lanes.map((l) => track(l.pts)).filter((t) => t.len > 10);
    // The promenade and the avenues get most of the walkers.
    const weights = tracks.map((t, i) => (i < 3 ? 3 : 1) * Math.min(1, t.len / 60));
    const total = weights.reduce((a, b) => a + b, 0);
    const people: Mover[] = [];
    const n = lite ? 16 : 36;
    for (let i = 0; i < n && tracks.length; i++) {
      let pick = r() * total, k = 0;
      while (k < tracks.length - 1 && pick > weights[k]) pick -= weights[k++];
      const t = tracks[k];
      people.push({ t, off: r() * t.len * 2, speed: (0.8 + r() * 0.6) * (r() < 0.5 ? 1 : -1), side: (r() - 0.5) * 1.6 });
    }
    const boats: Mover[] = ex.boatPaths.map((p, i) => {
      const t = track(p.map(([u, v]) => W(u, v)));
      return { t, off: r() * t.len, speed: i === 2 ? 1.1 : 2.2 + r() * 0.8, side: 0 };
    });
    // A second boat on the big loop, on the far side
    if (boats[0]) boats.push({ ...boats[0], off: boats[0].off + boats[0].t.len / 2, speed: 1.7 });
    return { people, boats };
  }, [layout, lite, ex]);

  const birds = useMemo(() => {
    const r = rng(31);
    const spots: P2[] = [W(-10, 62), W(-6, -76), W(40, -20)];
    return Array.from({ length: lite ? 9 : 18 }, (_, i) => {
      const flock = i % 3;
      const [cx, cz] = spots[flock];
      return { cx, cz, y: flock === 0 ? 18 + r() * 6 : 32 + r() * 10, rad: 10 + r() * 14, w: (0.22 + r() * 0.15) * (i % 2 ? 1 : -1), ph: r() * 6.28, flap: flock === 0 ? 3 + r() * 2 : 6 + r() * 3, gull: flock === 0 };
    });
  }, [lite]);

  const meshes = useMemo(() => {
    const G = geometries();
    const M = materials();
    const body = new THREE.InstancedMesh(G.cone, M.solid, Math.max(1, people.length));
    const head = new THREE.InstancedMesh(G.sphere, M.solid, Math.max(1, people.length));
    const hull = new THREE.InstancedMesh(G.rbox, M.solid, Math.max(1, boats.length));
    const mast = new THREE.InstancedMesh(G.cyl, M.solid, Math.max(1, boats.length));
    const sail = new THREE.InstancedMesh(G.gable, M.solid, Math.max(1, boats.length));
    const birdMat = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide, transparent: true });
    const bird = new THREE.InstancedMesh(wingGeometry(), birdMat, birds.length);
    const r = rng(7);
    const c = new THREE.Color();
    people.forEach((_, i) => {
      body.setColorAt(i, c.set(CLOTHES[Math.floor(r() * CLOTHES.length)]));
      head.setColorAt(i, c.set(SKIN[Math.floor(r() * SKIN.length)]));
    });
    boats.forEach((_, i) => {
      hull.setColorAt(i, c.set(HULLS[i % HULLS.length]));
      mast.setColorAt(i, c.set('#7A5236'));
      sail.setColorAt(i, c.set(i === 2 ? '#F4F1EA' : '#FBF8F0'));
    });
    birds.forEach((b, i) => bird.setColorAt(i, c.set(b.gull ? '#F2F0EA' : '#3A3530')));
    for (const m of [body, head, hull, mast, sail, bird]) {
      m.raycast = noRaycast;
      m.frustumCulled = false;
    }
    body.count = head.count = people.length;
    hull.count = mast.count = sail.count = boats.length;
    return { body, head, hull, mast, sail, bird, birdMat };
  }, [people, boats, birds]);
  useEffect(
    () => () => {
      for (const m of [meshes.body, meshes.head, meshes.hull, meshes.mast, meshes.sail, meshes.bird]) m.dispose();
      meshes.bird.geometry.dispose();
      meshes.birdMat.dispose();
    },
    [meshes],
  );

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const p = useMemo(() => ({ x: 0, z: 0, h: 0 }), []);

  useFrame(({ clock }) => {
    const reduced = api.getState().reducedMotion;
    const t = reduced ? 0 : clock.elapsedTime;
    const H = layout.height;

    people.forEach((m, i) => {
      const [d, back] = travel(m, t);
      along(m.t, d, p);
      if (back !== m.speed < 0) p.h += Math.PI;
      p.x += -Math.sin(p.h) * m.side;
      p.z += Math.cos(p.h) * m.side;
      // Over the river the bridge deck carries them.
      const g = H(p.x, p.z);
      const y = g < 0.5 ? 1.34 : Math.max(g, 0.7) + 0.08;
      const bob = reduced ? 0 : Math.abs(Math.sin(t * 6 + i)) * 0.06;
      dummy.rotation.set(0, -p.h, 0);
      dummy.position.set(p.x, y + bob, p.z);
      dummy.scale.set(0.62, 1.15, 0.62);
      dummy.updateMatrix();
      meshes.body.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x, y + 1.05 + bob, p.z);
      dummy.scale.set(0.42, 0.42, 0.42);
      dummy.updateMatrix();
      meshes.head.setMatrixAt(i, dummy.matrix);
    });

    boats.forEach((m, i) => {
      const [d, back] = travel(m, t);
      along(m.t, d, p);
      if (back) p.h += Math.PI;
      const roll = reduced ? 0 : Math.sin(t * 1.3 + i * 2) * 0.05;
      const heave = reduced ? 0 : Math.sin(t * 1.1 + i) * 0.08;
      // Hull length runs along local z: turn it to the heading.
      const yaw = Math.PI / 2 - p.h;
      const small = i === 2;
      const k = small ? 0.7 : 1;
      dummy.position.set(p.x, WATER_Y - 0.25 + heave, p.z);
      dummy.rotation.set(0, yaw, roll, 'YXZ');
      dummy.scale.set(1.5 * k, 0.8 * k, 4.0 * k);
      dummy.updateMatrix();
      meshes.hull.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x, WATER_Y + 0.4 + heave, p.z);
      dummy.scale.set(0.1, small ? 0.0001 : 4.2, 0.1);
      dummy.updateMatrix();
      meshes.mast.setMatrixAt(i, dummy.matrix);
      dummy.position.set(p.x + Math.cos(p.h) * 0.4, WATER_Y + 0.7 + heave, p.z + Math.sin(p.h) * 0.4);
      dummy.scale.set(0.06, small ? 0.0001 : 3.4, 2.2);
      dummy.updateMatrix();
      meshes.sail.setMatrixAt(i, dummy.matrix);
    });

    const day = 1 - env.night;
    meshes.bird.visible = day > 0.05;
    meshes.birdMat.opacity = day;
    birds.forEach((b, i) => {
      const a = b.ph + t * b.w;
      dummy.position.set(b.cx + Math.cos(a) * b.rad, b.y + Math.sin(t * 0.7 + i) * 1.2, b.cz + Math.sin(a) * b.rad);
      dummy.rotation.set(0, -a - (b.w > 0 ? 0 : Math.PI), 0, 'XYZ');
      const flap = reduced ? 0.6 : 0.25 + Math.abs(Math.sin(t * b.flap + i)) * 0.9;
      dummy.scale.set(b.gull ? 1.5 : 1.1, flap, b.gull ? 1.1 : 0.9);
      dummy.updateMatrix();
      meshes.bird.setMatrixAt(i, dummy.matrix);
    });

    for (const m of [meshes.body, meshes.head, meshes.hull, meshes.mast, meshes.sail, meshes.bird]) m.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <primitive object={meshes.body} />
      <primitive object={meshes.head} />
      <primitive object={meshes.hull} />
      <primitive object={meshes.mast} />
      <primitive object={meshes.sail} />
      <primitive object={meshes.bird} />
    </>
  );
}
