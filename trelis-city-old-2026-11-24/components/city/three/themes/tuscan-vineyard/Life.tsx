'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { CityLayout, Lane } from '@/lib/cities/layout';
import { rng } from '@/lib/cities/themes/util';
import { useCity, useCityApi } from '../../../store';
import { geometries, materials, noRaycast } from '../../kit';
import { env } from '../../env';

// Village life, slow and quiet: people strolling the lanes and paths, a few donkey carts, and
// swallows wheeling over the hills by day. No cars. All instanced; frozen with reduced motion.

interface Track {
  pts: [number, number][];
  /** Cumulative length at each point. */
  acc: number[];
  len: number;
  loop: boolean;
}

function track(l: Lane): Track {
  const acc = [0];
  for (let i = 1; i < l.pts.length; i++) acc.push(acc[i - 1] + Math.hypot(l.pts[i][0] - l.pts[i - 1][0], l.pts[i][1] - l.pts[i - 1][1]));
  const first = l.pts[0], last = l.pts[l.pts.length - 1];
  return { pts: l.pts, acc, len: acc[acc.length - 1], loop: Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.5 };
}

/** Point and heading at distance `d` along a track. */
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

const CLOTHES = ['#F4F1EA', '#3E7B4F', '#C8875A', '#4A6FA5', '#D4A24C', '#8A6BBE', '#B5533C', '#E8E2D4', '#5B6660'];
const SKIN = ['#E8C3A0', '#C99A72', '#A87452', '#F0D2B4'];

function movers(layout: CityLayout, lite: boolean) {
  const r = rng(17);
  const tracks = layout.lanes.map(track).filter((t) => t.len > 8);
  const people: Mover[] = [];
  const carts: Mover[] = [];
  const nPeople = lite ? 12 : 26;
  for (let i = 0; i < nPeople && tracks.length; i++) {
    const t = tracks[i % tracks.length];
    people.push({ t, off: r() * t.len * 2, speed: (0.7 + r() * 0.6) * (r() < 0.5 ? 1 : -1), side: (r() - 0.5) * 1.2 });
  }
  const laneTracks = tracks.filter((t, i) => layout.lanes[i]?.kind === 'lane' && !t.loop);
  for (let i = 0; i < (lite ? 2 : 4) && laneTracks.length; i++) {
    const t = laneTracks[(i * 3 + 1) % laneTracks.length];
    carts.push({ t, off: r() * t.len * 2, speed: 0.9 + r() * 0.4, side: 0.55 });
  }
  return { people, carts };
}

function wingGeometry() {
  // A swallow seen from afar: two swept wings in a shallow V.
  const g = new THREE.BufferGeometry();
  const v = [0, 0, 0.35, -1, 0.35, -0.2, 0, 0, -0.35, 0, 0, 0.35, 0, 0, -0.35, 1, 0.35, -0.2];
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.computeVertexNormals();
  return g;
}

export function VillageLife() {
  const api = useCityApi();
  const layout = useCity((s) => s.layout);
  const lite = useCity((s) => s.lite);
  const { people, carts } = useMemo(() => movers(layout, lite), [layout, lite]);

  const birds = useMemo(() => {
    const r = rng(29);
    const R = layout.radius;
    return Array.from({ length: lite ? 8 : 16 }, (_, i) => {
      const flock = Math.floor(i / 4);
      const a = flock * 2.1 + 0.4;
      return { cx: Math.cos(a) * R * 0.45, cz: Math.sin(a) * R * 0.45, y: 30 + r() * 12, rad: 14 + r() * 18, w: (0.25 + r() * 0.15) * (flock % 2 ? 1 : -1), ph: r() * 6.28, flap: 5 + r() * 3 };
    });
  }, [layout, lite]);

  const meshes = useMemo(() => {
    const G = geometries();
    const M = materials();
    const body = new THREE.InstancedMesh(G.cone, M.solid, Math.max(1, people.length));
    const head = new THREE.InstancedMesh(G.sphere, M.solid, Math.max(1, people.length));
    const bed = new THREE.InstancedMesh(G.box, M.solid, Math.max(1, carts.length * 2));
    const wheel = new THREE.InstancedMesh(G.cyl, M.solid, Math.max(1, carts.length * 2));
    const donkey = new THREE.InstancedMesh(G.rbox, M.solid, Math.max(1, carts.length * 2));
    const birdMat = new THREE.MeshBasicMaterial({ color: '#3A3530', side: THREE.DoubleSide, transparent: true });
    const bird = new THREE.InstancedMesh(wingGeometry(), birdMat, birds.length);
    const r = rng(5);
    const c = new THREE.Color();
    people.forEach((_, i) => {
      body.setColorAt(i, c.set(CLOTHES[Math.floor(r() * CLOTHES.length)]));
      head.setColorAt(i, c.set(SKIN[Math.floor(r() * SKIN.length)]));
    });
    carts.forEach((_, i) => {
      bed.setColorAt(i * 2, c.set('#8B6B4A'));
      bed.setColorAt(i * 2 + 1, c.set('#E3C26A'));
      wheel.setColorAt(i * 2, c.set('#5A4030'));
      wheel.setColorAt(i * 2 + 1, c.set('#5A4030'));
      donkey.setColorAt(i * 2, c.set('#9A8E80'));
      donkey.setColorAt(i * 2 + 1, c.set('#8A7E70'));
    });
    for (const m of [body, head, bed, wheel, donkey, bird]) {
      m.raycast = noRaycast;
      m.frustumCulled = false;
    }
    body.count = people.length;
    head.count = people.length;
    bed.count = wheel.count = donkey.count = carts.length * 2;
    return { body, head, bed, wheel, donkey, bird, birdMat };
  }, [people, carts, birds]);
  useEffect(
    () => () => {
      for (const m of [meshes.body, meshes.head, meshes.bed, meshes.wheel, meshes.donkey, meshes.bird]) m.dispose();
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
    const place = (m: Mover) => {
      const L = m.t.len;
      let d = m.off + m.speed * t;
      let back = false;
      if (m.t.loop) d = ((d % L) + L) % L;
      else {
        d = ((d % (2 * L)) + 2 * L) % (2 * L);
        back = d > L;
        if (back) d = 2 * L - d;
      }
      along(m.t, d, p);
      if (back !== m.speed < 0) p.h += Math.PI;
      const nx = -Math.sin(p.h), nz = Math.cos(p.h);
      p.x += nx * m.side;
      p.z += nz * m.side;
    };

    people.forEach((m, i) => {
      place(m);
      const y = H(p.x, p.z) + 0.08;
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

    carts.forEach((m, i) => {
      place(m);
      const y = H(p.x, p.z);
      const cos = Math.cos(p.h), sin = Math.sin(p.h);
      const set = (mesh: THREE.InstancedMesh, k: number, fx: number, fy: number, sx: number, sy: number, sz: number) => {
        dummy.position.set(p.x + cos * fx, y + fy, p.z + sin * fx);
        dummy.rotation.set(0, -p.h, 0);
        dummy.scale.set(sx, sy, sz);
        dummy.updateMatrix();
        mesh.setMatrixAt(k, dummy.matrix);
      };
      set(meshes.bed, i * 2, -0.6, 0.6, 2.2, 0.45, 1.4);
      set(meshes.bed, i * 2 + 1, -0.7, 1.05, 1.5, 0.55, 1.1);
      // The two wheels, either side of the bed, axles across the lane
      for (const [k, f] of [[i * 2, 0.78], [i * 2 + 1, -0.78]] as const) {
        dummy.position.set(p.x - cos * 0.6 - sin * f, y + 0.62, p.z - sin * 0.6 + cos * f);
        dummy.rotation.set(Math.PI / 2, -p.h, 0, 'YXZ');
        dummy.scale.set(1.2, 0.12, 1.2);
        dummy.updateMatrix();
        meshes.wheel.setMatrixAt(k, dummy.matrix);
      }
      set(meshes.donkey, i * 2, 1.5, 0.5, 1.7, 0.75, 0.7);
      set(meshes.donkey, i * 2 + 1, 2.45, 1.0, 0.6, 0.55, 0.45);
    });

    const day = 1 - env.night;
    meshes.bird.visible = day > 0.05;
    meshes.birdMat.opacity = day;
    birds.forEach((b, i) => {
      const a = b.ph + t * b.w;
      const x = b.cx + Math.cos(a) * b.rad, z = b.cz + Math.sin(a) * b.rad;
      dummy.position.set(x, b.y + Math.sin(t * 0.7 + i) * 1.2, z);
      dummy.rotation.set(0, -a - (b.w > 0 ? 0 : Math.PI), 0);
      const flap = reduced ? 0.6 : 0.25 + Math.abs(Math.sin(t * b.flap + i)) * 0.9;
      dummy.scale.set(1.1, flap, 0.9);
      dummy.updateMatrix();
      meshes.bird.setMatrixAt(i, dummy.matrix);
    });

    for (const m of [meshes.body, meshes.head, meshes.bed, meshes.wheel, meshes.donkey, meshes.bird]) m.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <primitive object={meshes.body} />
      <primitive object={meshes.head} />
      <primitive object={meshes.bed} />
      <primitive object={meshes.wheel} />
      <primitive object={meshes.donkey} />
      <primitive object={meshes.bird} />
    </>
  );
}
