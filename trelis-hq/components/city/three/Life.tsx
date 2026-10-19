'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import type { CityLayout } from '@/lib/cities/layout';
import { useCity, useCityApi } from '../store';
import { geometries, glowTexture, materials, noRaycast } from './kit';
import { env } from './env';

// Gentle ambient life, all instanced and frame-driven: traffic on the ring roads and spokes
// (headlights at night), clouds drifting over the day city, fireflies over the parks at night.
// Reduced motion freezes all of it.

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Car {
  ring?: number;
  spoke?: { a: [number, number]; b: [number, number]; len: number; ux: number; uz: number };
  lane: number;
  dir: 1 | -1;
  speed: number;
  off: number;
}

const CAR_COLOURS = ['#F4F1EA', '#E8E2D4', '#C9573C', '#3B6E8F', '#2F5A3C', '#D9A441', '#5B6660', '#F4F1EA', '#9AA59E'];

function makeCars(layout: CityLayout, lite: boolean): Car[] {
  const r = rng(7);
  const cars: Car[] = [];
  const w = layout.roads.width;
  for (const ring of layout.roads.rings) {
    const n = Math.max(4, Math.round(((2 * Math.PI * ring.r) / 24) * (lite ? 0.5 : 1)));
    for (let i = 0; i < n; i++) {
      const dir = i % 2 ? 1 : -1;
      cars.push({ ring: ring.r, lane: dir * (w / 4), dir, speed: 5 + r() * 3, off: r() * Math.PI * 2 });
    }
  }
  for (const s of layout.roads.spokes) {
    const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1];
    const len = Math.hypot(dx, dz);
    const k = lite ? 1 : 2;
    for (let i = 0; i < k; i++) cars.push({ spoke: { a: s.a, b: s.b, len, ux: dx / len, uz: dz / len }, lane: w / 4, dir: 1, speed: 4 + r() * 2.5, off: r() * len * 2 });
  }
  return cars;
}

export function Traffic() {
  const api = useCityApi();
  const layout = useCity((s) => s.layout);
  const lite = useCity((s) => s.lite);
  const cars = useMemo(() => makeCars(layout, lite), [layout, lite]);
  const meshes = useMemo(() => {
    const G = geometries();
    const M = materials();
    const body = new THREE.InstancedMesh(G.rbox, M.solid, cars.length);
    const cabin = new THREE.InstancedMesh(G.rbox, M.glass, cars.length);
    const lights = new THREE.InstancedMesh(G.box, new THREE.MeshBasicMaterial({ toneMapped: false }), cars.length * 2);
    const r = rng(11);
    const col = new THREE.Color();
    cars.forEach((_, i) => {
      body.setColorAt(i, col.set(CAR_COLOURS[Math.floor(r() * CAR_COLOURS.length)]));
      cabin.setColorAt(i, col.set('#5E7480'));
    });
    for (const m of [body, cabin, lights]) {
      m.raycast = noRaycast;
      m.frustumCulled = false;
    }
    // Cars cast no shadow: the shadow map is static (drawn once).
    return { body, cabin, lights };
  }, [cars, lite]);
  useEffect(
    () => () => {
      meshes.body.dispose();
      meshes.cabin.dispose();
      meshes.lights.dispose();
      (meshes.lights.material as THREE.Material).dispose();
    },
    [meshes],
  );

  const dummy = useMemo(() => {
    const d = new THREE.Object3D();
    return d;
  }, []);
  const head = useMemo(() => new THREE.Color(), []);
  const tail = useMemo(() => new THREE.Color(), []);
  const pos = useMemo(() => ({ x: 0, z: 0, h: 0 }), []);

  useFrame(({ clock }) => {
    const t = api.getState().reducedMotion ? 0 : clock.elapsedTime;
    const n = env.night;
    head.set('#EDE7D8').lerp(new THREE.Color('#FFF3C8'), n);
    tail.set('#8E3A33').lerp(new THREE.Color('#FF4A3A'), n);
    cars.forEach((c, i) => {
      if (c.ring !== undefined) {
        const rl = c.ring + c.lane;
        const a = c.off + (c.dir * c.speed * t) / rl;
        pos.x = Math.cos(a) * rl;
        pos.z = Math.sin(a) * rl;
        pos.h = Math.atan2(Math.cos(a) * c.dir, -Math.sin(a) * c.dir);
      } else if (c.spoke) {
        const s = c.spoke;
        const d = (((c.off + c.speed * t) % (s.len * 2)) + s.len * 2) % (s.len * 2);
        const fwd = d < s.len;
        const along = fwd ? d : s.len * 2 - d;
        const side = fwd ? 1 : -1;
        pos.x = s.a[0] + s.ux * along - s.uz * c.lane * side;
        pos.z = s.a[1] + s.uz * along + s.ux * c.lane * side;
        pos.h = Math.atan2(s.uz * side, s.ux * side);
      }
      const yaw = -pos.h;
      const cos = Math.cos(pos.h), sin = Math.sin(pos.h);
      dummy.rotation.set(0, yaw, 0);
      dummy.position.set(pos.x, 0.1, pos.z);
      dummy.scale.set(1.9, 0.62, 0.95);
      dummy.updateMatrix();
      meshes.body.setMatrixAt(i, dummy.matrix);
      dummy.position.set(pos.x - cos * 0.15, 0.72, pos.z - sin * 0.15);
      dummy.scale.set(1.05, 0.42, 0.82);
      dummy.updateMatrix();
      meshes.cabin.setMatrixAt(i, dummy.matrix);
      dummy.position.set(pos.x + cos * 0.97, 0.28, pos.z + sin * 0.97);
      dummy.scale.set(0.06, 0.18, 0.8);
      dummy.updateMatrix();
      meshes.lights.setMatrixAt(i * 2, dummy.matrix);
      meshes.lights.setColorAt(i * 2, head);
      dummy.position.set(pos.x - cos * 0.97, 0.28, pos.z - sin * 0.97);
      dummy.updateMatrix();
      meshes.lights.setMatrixAt(i * 2 + 1, dummy.matrix);
      meshes.lights.setColorAt(i * 2 + 1, tail);
    });
    meshes.body.instanceMatrix.needsUpdate = true;
    meshes.cabin.instanceMatrix.needsUpdate = true;
    meshes.lights.instanceMatrix.needsUpdate = true;
    if (meshes.lights.instanceColor) meshes.lights.instanceColor.needsUpdate = true;
  });

  return (
    <>
      <primitive object={meshes.body} />
      <primitive object={meshes.cabin} />
      <primitive object={meshes.lights} />
    </>
  );
}

/** Low, soft clouds drifting over the day city; they thin out as you zoom in and at night. */
export function Clouds() {
  const api = useCityApi();
  const layout = useCity((s) => s.layout);
  const lite = useCity((s) => s.lite);
  const R = layout.radius;
  const { mesh, mat, puffs } = useMemo(() => {
    const r = rng(23);
    const count = lite ? 4 : 7;
    const puffs: { cx: number; z: number; y: number; dx: number; dz: number; s: number; speed: number }[] = [];
    for (let c = 0; c < count; c++) {
      const cx = (r() * 2 - 1) * R, z = (r() * 2 - 1) * R * 0.9, y = 44 + r() * 10, speed = 1.2 + r() * 1.2;
      const k = 5 + Math.floor(r() * 3);
      for (let i = 0; i < k; i++) puffs.push({ cx, z, y, dx: (r() - 0.5) * 16, dz: (r() - 0.5) * 7, s: 5 + r() * 6, speed });
    }
    const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false, flatShading: true });
    const mesh = new THREE.InstancedMesh(geometries().sphere, mat, puffs.length);
    mesh.raycast = noRaycast;
    mesh.frustumCulled = false;
    return { mesh, mat, puffs };
  }, [R, lite]);
  useEffect(
    () => () => {
      mesh.dispose();
      mat.dispose();
    },
    [mesh, mat],
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock, camera }) => {
    const zoomOut = THREE.MathUtils.clamp(1 - ((camera as THREE.OrthographicCamera).zoom / env.fit - 1.15) / 1.2, 0, 1);
    mat.opacity = 0.55 * (1 - env.night) * zoomOut;
    mesh.visible = mat.opacity > 0.01;
    if (!mesh.visible) return;
    const t = api.getState().reducedMotion ? 0 : clock.elapsedTime;
    const span = R * 2.6;
    puffs.forEach((p, i) => {
      const x = ((((p.cx + p.dx + p.speed * t + span / 2) % span) + span) % span) - span / 2;
      dummy.position.set(x, p.y, p.z + p.dz);
      dummy.scale.set(p.s * 1.3, p.s * 0.6, p.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <primitive object={mesh} />;
}

/** Fireflies and lantern motes over the parks and the plaza after dark. */
export function Fireflies() {
  const api = useCityApi();
  const layout = useCity((s) => s.layout);
  const lite = useCity((s) => s.lite);
  const { points, mat, seeds, attr } = useMemo(() => {
    const r = rng(31);
    const homes = Object.values(layout.districts).filter((d) => d.hub || d.kind === 'garden' || d.kind === 'souk');
    const n = lite ? 70 : 160;
    const seeds: { x: number; z: number; y: number; ph: number; rad: number }[] = [];
    for (let i = 0; i < n; i++) {
      const d = homes[i % homes.length] ?? layout.districts[layout.hubId];
      const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * (d?.r ?? 10);
      seeds.push({ x: (d?.x ?? 0) + Math.cos(a) * rr, z: (d?.z ?? 0) + Math.sin(a) * rr, y: 1 + r() * 5, ph: r() * 10, rad: 0.6 + r() * 1.6 });
    }
    const pos = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(pos, 3);
    geo.setAttribute('position', attr);
    const mat = new THREE.PointsMaterial({ color: '#FFD98A', size: 5, sizeAttenuation: false, map: glowTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const points = new THREE.Points(geo, mat);
    points.raycast = noRaycast;
    points.frustumCulled = false;
    return { points, mat, seeds, attr };
  }, [layout, lite]);
  useEffect(
    () => () => {
      points.geometry.dispose();
      mat.dispose();
    },
    [points, mat],
  );
  useFrame(({ clock }) => {
    mat.opacity = 0.95 * env.night;
    points.visible = env.night > 0.02;
    if (!points.visible) return;
    const t = api.getState().reducedMotion ? 0 : clock.elapsedTime;
    const a = attr.array as Float32Array;
    seeds.forEach((s, i) => {
      a[i * 3] = s.x + Math.sin(t * 0.4 + s.ph) * s.rad;
      a[i * 3 + 1] = s.y + Math.sin(t * 0.7 + s.ph * 2) * 0.6;
      a[i * 3 + 2] = s.z + Math.cos(t * 0.33 + s.ph) * s.rad;
    });
    attr.needsUpdate = true;
  });
  return <primitive object={points} />;
}
