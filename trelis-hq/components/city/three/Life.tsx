'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useCity, useCityApi } from '../store';
import { geometries, glowTexture, noRaycast } from './kit';
import { env } from './env';

// Gentle ambient life shared by every theme, all instanced and frame-driven: clouds drifting
// over the day city, fireflies over the parks at night. Each theme adds its own moving life
// (themes/<theme>/). Reduced motion freezes all of it.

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
    const homes = Object.values(layout.districts).filter((d) => d.hub || d.park);
    const n = lite ? 70 : 160;
    const seeds: { x: number; z: number; y: number; ph: number; rad: number }[] = [];
    for (let i = 0; i < n; i++) {
      const d = homes[i % homes.length] ?? layout.districts[layout.hubId];
      const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * (d?.r ?? 10);
      seeds.push({ x: (d?.x ?? 0) + Math.cos(a) * rr, z: (d?.z ?? 0) + Math.sin(a) * rr, y: (d?.y ?? 0) + 1 + r() * 5, ph: r() * 10, rad: 0.6 + r() * 1.6 });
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
