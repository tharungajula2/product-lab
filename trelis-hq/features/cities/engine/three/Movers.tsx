'use client';

import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { nextRandom, seedState } from '../sim/rng';
import { sampleAt, type PathTable } from '../kit/path';
import { useCity, useCityApi } from '../store';
import { noRaycast, rbox } from './prims';

// Ambient life: instanced vehicles and people moving along paths. One draw call per kind.
// Motion runs on real time, scaled gently by sim speed; frozen when paused or under reduced motion.

function personGeometry() {
  const body = new THREE.CylinderGeometry(0.28, 0.34, 1.1, 7);
  body.translate(0, 0.55, 0);
  const head = new THREE.IcosahedronGeometry(0.27, 1);
  head.translate(0, 1.38, 0);
  return mergeGeometries([body.toNonIndexed(), head.toNonIndexed()])!;
}

function carGeometry() {
  const body = rbox(2.4, 0.8, 1.25, 0.25).clone();
  body.translate(0, 0.55, 0);
  const cab = rbox(1.3, 0.62, 1.1, 0.2).clone();
  cab.translate(-0.15, 1.15, 0);
  return mergeGeometries([body.toNonIndexed(), cab.toNonIndexed()])!;
}

const GEOS: Record<'car' | 'person', () => THREE.BufferGeometry> = { car: carGeometry, person: personGeometry };
const cache = new Map<string, THREE.BufferGeometry>();
/** Shared mover geometry (one per kind), also used by cities for their own instanced vehicles. */
export const moverGeometry = (k: 'car' | 'person') => {
  let g = cache.get(k);
  if (!g) {
    g = GEOS[k]();
    cache.set(k, g);
  }
  return g;
};

export interface MoversProps {
  path: PathTable;
  count: number;
  kind: 'car' | 'person';
  colors: string[];
  /** World units per second at 1×. */
  speed: number;
  /** Sideways offsets from the path centre; each mover picks one. Negative and positive lanes run opposite ways. */
  lanes: number[];
  seed: number;
  y?: number;
}

export function Movers({ path, count: full, kind, colors, speed, lanes, seed, y = 0 }: MoversProps) {
  const api = useCityApi();
  // Phones run about half the ambient crowd.
  const count = useCity((s) => (s.lite ? Math.ceil(full / 2) : full));
  const ref = useRef<THREE.InstancedMesh>(null);
  const material = useMemo(() => new THREE.MeshLambertMaterial({ flatShading: true }), []);
  const movers = useMemo(() => {
    let s = seedState(seed);
    const out: { s0: number; v: number; lane: number; dir: number; bob: number }[] = [];
    for (let i = 0; i < count; i++) {
      let a: number, b: number, c: number;
      [a, s] = nextRandom(s);
      [b, s] = nextRandom(s);
      [c, s] = nextRandom(s);
      const lane = lanes[Math.floor(b * lanes.length) % lanes.length];
      out.push({ s0: a * path.length, v: speed * (0.75 + c * 0.5), lane, dir: lane < 0 ? -1 : 1, bob: a * 10 });
    }
    return out;
  }, [count, lanes, path, seed, speed]);
  const t = useRef(0);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const pos = useMemo(() => new THREE.Vector3(), []);
  const scl = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  const up = useMemo(() => new THREE.Vector3(0, 1, 0), []);
  const smp = useMemo(() => ({ x: 0, z: 0, heading: 0 }), []);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) mesh.setColorAt(i, col.set(colors[i % colors.length]));
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [colors, count]);

  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const { speed: simSpeed, reducedMotion } = api.getState();
    const playing = simSpeed > 0 && !reducedMotion;
    if (playing) t.current += Math.min(dt, 0.1) * Math.min(3, 1 + Math.log10(Math.max(1, simSpeed)));
    else if (mesh.userData.placed) return;
    for (let i = 0; i < movers.length; i++) {
      const m = movers[i];
      sampleAt(path, m.s0 + m.dir * m.v * t.current, smp);
      const h = smp.heading + (m.dir < 0 ? Math.PI : 0);
      // Lane offset to the right of travel direction.
      const nx = Math.sin(smp.heading), nz = Math.cos(smp.heading);
      const bob = kind === 'person' && playing ? Math.abs(Math.sin(t.current * 8 + m.bob)) * 0.12 : 0;
      pos.set(smp.x + nx * m.lane, y + bob, smp.z + nz * m.lane);
      q.setFromAxisAngle(up, h);
      m4.compose(pos, q, scl);
      mesh.setMatrixAt(i, m4);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.userData.placed = true;
  });

  return <instancedMesh ref={ref} args={[moverGeometry(kind), material, count]} castShadow={kind === 'car'} receiveShadow raycast={noRaycast} frustumCulled={false} />;
}
