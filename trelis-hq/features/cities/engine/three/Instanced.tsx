'use client';

import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { noRaycast } from './prims';

/** One static instance: position, scale, rotation about y, optional colour. */
export interface Inst {
  p: [number, number, number];
  s: [number, number, number];
  ry?: number;
  color?: string;
}

/** Many copies of one geometry in a single draw call (trees, houses, lamps, markings). */
export function Instanced({ geometry, material, items, shadow = true }: { geometry: THREE.BufferGeometry; material: THREE.Material; items: Inst[]; shadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), s: new THREE.Vector3(), c: new THREE.Color() }), []);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    items.forEach((it, i) => {
      tmp.q.setFromEuler(tmp.e.set(0, it.ry ?? 0, 0));
      tmp.m.compose(tmp.v.set(...it.p), tmp.q, tmp.s.set(...it.s));
      mesh.setMatrixAt(i, tmp.m);
      if (it.color) mesh.setColorAt(i, tmp.c.set(it.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items, tmp]);
  if (!items.length) return null;
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={shadow} receiveShadow raycast={noRaycast} />;
}
