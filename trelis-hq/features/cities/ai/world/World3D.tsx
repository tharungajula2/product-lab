'use client';

import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { CityCanvas, DistrictHit } from '../../engine/three/Scene';
import { Instanced, type Inst } from '../../engine/three/Instanced';
import { Movers } from '../../engine/three/Movers';
import { GEO, GLOW, SlabShadow, flatShape, mat, noRaycast, rbox, slabGeometry } from '../../engine/three/prims';
import { useCity } from '../../engine/store';
import { pathTable, ribbon, sampleAt } from '../../engine/kit/path';
import type { DistrictId } from '../content/types';
import { BELT, BELT_HALF, BOUNDS, DISTRICT_POS, QUAY_X, STREETS, STREET_HALF, buildFiller } from '../layout';
import { LANDMARKS } from './Landmarks';
import { BeltPulses, Boats, Crates, ReturnRail, Robots } from './Living';
import { N, ROOFS, WALLS, neon } from './palette';

// AI City in 3D: a bright harbour-foundry by day. Loaded lazily (client only) from the route, so
// three.js never reaches the server, the home page or the notes. Warm-grey concrete, white walls,
// indigo accents, a clear blue harbour with a gentle shimmer, real sun shadows.

const WATER_Y = -0.5;

/** The land slab stops at the quay; the harbour is a basin below it. */
function Ground() {
  const land = useMemo(() => {
    const { minX, minZ, maxZ } = BOUNDS;
    return slabGeometry(new THREE.Shape([new THREE.Vector2(minX, -minZ), new THREE.Vector2(QUAY_X, -minZ), new THREE.Vector2(QUAY_X, -maxZ), new THREE.Vector2(minX, -maxZ)]));
  }, []);
  const mats = useMemo(() => [mat(N.ground), mat(N.groundSide)], []);
  const w = BOUNDS.maxX - QUAY_X;
  const d = BOUNDS.maxZ - BOUNDS.minZ;
  const cz = (BOUNDS.maxZ + BOUNDS.minZ) / 2;
  const waterMat = useMemo(() => new THREE.MeshStandardMaterial({ color: N.water, roughness: 0.18, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.92 }), []);
  return (
    <>
      <SlabShadow bounds={BOUNDS} />
      <mesh geometry={land} material={mats} receiveShadow castShadow raycast={noRaycast} />
      {/* Harbour basin: seabed, walls, water */}
      <mesh geometry={GEO.box} material={mat(N.seabed)} position={[QUAY_X + w / 2, -0.85, cz]} scale={[w - 1.2, 0.2, d - 1.2]} raycast={noRaycast} />
      <mesh geometry={rbox(w, 3.6, d, 0.6)} material={mat(N.groundSide)} position={[QUAY_X + w / 2, -2.6, cz]} raycast={noRaycast} />
      <mesh geometry={GEO.plane} material={waterMat} position={[QUAY_X + w / 2, WATER_Y, cz]} rotation={[-Math.PI / 2, 0, 0]} scale={[w, d, 1]} receiveShadow raycast={noRaycast} />
    </>
  );
}

/** The quay: a lit concrete edge with bollards and a fender line. */
function Quay() {
  const bollards = useMemo<Inst[]>(() => Array.from({ length: 24 }, (_, i) => ({ p: [QUAY_X - 0.2, 0.3, BOUNDS.minZ + 2 + i * 3.4] as [number, number, number], s: [0.25, 0.6, 0.25] })), []);
  const d = BOUNDS.maxZ - BOUNDS.minZ;
  const cz = (BOUNDS.maxZ + BOUNDS.minZ) / 2;
  return (
    <>
      <mesh geometry={GEO.box} material={mat(N.concrete)} position={[QUAY_X - 2.2, 0.06, cz]} scale={[4.4, 0.12, d - 0.6]} receiveShadow raycast={noRaycast} />
      <mesh geometry={GEO.box} material={mat(N.concrete)} position={[QUAY_X + 0.15, -0.3, cz]} scale={[0.3, 0.9, d - 0.6]} raycast={noRaycast} />
      <mesh geometry={GEO.box} material={neon(N.cyan, 1.3)} position={[QUAY_X + 0.32, 0.08, cz]} scale={[0.06, 0.08, d - 0.6]} raycast={noRaycast} />
      <Instanced geometry={GEO.cylLow} material={mat(N.metal)} items={bollards} shadow={false} />
    </>
  );
}

/** A gentle shimmer on the harbour: a few pale glints drifting with the tide. */
function Shimmer() {
  const lite = useCity((st) => st.lite);
  const n = lite ? 26 : 52;
  const ref = useRef<THREE.InstancedMesh>(null);
  const seeds = useMemo(() => Array.from({ length: 52 }, (_, i) => [Math.sin(i * 12.99) * 0.5 + 0.5, Math.sin(i * 78.23) * 0.5 + 0.5, Math.sin(i * 3.7) * 0.5 + 0.5]), []);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), sc: new THREE.Vector3() }), []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.55, depthWrite: false }), []);
  const w = BOUNDS.maxX - QUAY_X - 2;
  useFrame(({ clock }) => {
    const mesh = ref.current;
    if (!mesh) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < n; i++) {
      const [a, b, c] = seeds[i];
      const x = QUAY_X + 1 + ((a * w + t * 0.35 * (0.5 + c)) % w);
      const z = BOUNDS.minZ + 2 + b * (BOUNDS.maxZ - BOUNDS.minZ - 4);
      const k = 0.5 + 0.5 * Math.sin(t * 1.4 + i);
      tmp.m.compose(tmp.p.set(x, WATER_Y + 0.03, z), tmp.q.identity(), tmp.sc.set(1.4 * k + 0.2, 0.01, 0.12));
      mesh.setMatrixAt(i, tmp.m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh key={n} ref={ref} args={[GEO.box, material, n]} raycast={noRaycast} frustumCulled={false} />;
}

/** Roads, and the Build Line as a raised conveyor with rollers, rails and edge lights. */
function Roads() {
  const geos = useMemo(() => {
    const line = flatShape(ribbon(BELT, BELT_HALF + 0.9));
    const edge = flatShape(ribbon(BELT, BELT_HALF + 1.25));
    return { line, edge, streets: STREETS.map((s) => flatShape(ribbon(s, STREET_HALF))), kerbs: STREETS.map((s) => flatShape(ribbon(s, STREET_HALF + 0.3))) };
  }, []);
  const belt = useMemo(() => {
    const t = pathTable(BELT);
    const rollers: Inst[] = [];
    const legs: Inst[] = [];
    const studs: Inst[] = [];
    for (let s = 0; s < t.length; s += 1.1) {
      const a = sampleAt(t, s);
      rollers.push({ p: [a.x, 0.42, a.z], s: [0.12, 0.06, BELT_HALF * 1.5], ry: a.heading + Math.PI / 2 });
    }
    for (let s = 1; s < t.length; s += 4) {
      const a = sampleAt(t, s);
      for (const side of [-1, 1]) legs.push({ p: [a.x + Math.sin(a.heading) * BELT_HALF * 0.85 * side, 0.2, a.z + Math.cos(a.heading) * BELT_HALF * 0.85 * side], s: [0.18, 0.4, 0.18] });
    }
    for (let s = 0; s < t.length; s += 3) {
      const a = sampleAt(t, s);
      for (const side of [-1, 1]) studs.push({ p: [a.x + Math.sin(a.heading) * (BELT_HALF + 1.1) * side, 0.08, a.z + Math.cos(a.heading) * (BELT_HALF + 1.1) * side], s: [0.6, 0.05, 0.14], ry: a.heading });
    }
    return { rollers, legs, studs };
  }, []);
  // Lane markings on the side streets.
  const dashes = useMemo<Inst[]>(() => {
    const out: Inst[] = [];
    for (const st of STREETS) {
      const t = pathTable(st);
      for (let s = 1; s < t.length - 1; s += 2.2) {
        const a = sampleAt(t, s);
        out.push({ p: [a.x, 0.07, a.z], s: [0.12, 0.02, 0.9], ry: a.heading });
      }
    }
    return out;
  }, []);
  const bed = useMemo(() => flatShape(ribbon(BELT, BELT_HALF * 0.85)), []);
  return (
    <>
      <mesh geometry={geos.edge} material={mat(N.roadEdge)} position={[0, 0.03, 0]} receiveShadow raycast={noRaycast} />
      <mesh geometry={geos.line} material={mat(N.road)} position={[0, 0.05, 0]} receiveShadow raycast={noRaycast} />
      {geos.kerbs.map((g, i) => (
        <mesh key={`k${i}`} geometry={g} material={mat(N.roadEdge)} position={[0, 0.035, 0]} receiveShadow raycast={noRaycast} />
      ))}
      {geos.streets.map((g, i) => (
        <mesh key={i} geometry={g} material={mat(N.road)} position={[0, 0.045, 0]} receiveShadow raycast={noRaycast} />
      ))}
      <Instanced geometry={GEO.box} material={mat(N.lane)} items={dashes} shadow={false} />
      {/* The conveyor deck */}
      <mesh geometry={bed} material={mat(N.dark)} position={[0, 0.38, 0]} raycast={noRaycast} />
      <Instanced geometry={GEO.box} material={mat(N.metal)} items={belt.rollers} shadow={false} />
      <Instanced geometry={GEO.box} material={mat(N.metal)} items={belt.legs} shadow={false} />
      <Instanced geometry={GEO.box} material={neon(N.violet, 1.3)} items={belt.studs} shadow={false} />
    </>
  );
}

/** District pads: subtle raised plates, rounded, a shade lighter than the ground. */
function Pads() {
  return (
    <>
      {(Object.keys(DISTRICT_POS) as DistrictId[]).map((id) => {
        const p = DISTRICT_POS[id];
        const s = p.r * 1.75;
        return (
          <group key={id} position={[p.x, 0, p.z]}>
            <mesh geometry={rbox(s + 0.5, 0.16, s + 0.5, 0.08)} material={mat(N.plateEdge)} position={[0, 0.06, 0]} receiveShadow raycast={noRaycast} />
            <mesh geometry={rbox(s, 0.2, s, 0.08)} material={mat(N.plate)} position={[0, 0.08, 0]} receiveShadow raycast={noRaycast} />
          </group>
        );
      })}
    </>
  );
}

function Landmarks() {
  return (
    <>
      {(Object.keys(DISTRICT_POS) as DistrictId[]).map((id) => {
        const p = DISTRICT_POS[id];
        const L = LANDMARKS[id].node;
        return (
          <DistrictHit key={id} id={id}>
            <group position={[p.x, 0.18, p.z]}>
              <L />
              <mesh geometry={GEO.cyl} position={[0, 0.6, 0]} scale={[p.r, 1.2, p.r]}>
                <meshBasicMaterial visible={false} />
              </mesh>
            </group>
          </DistrictHit>
        );
      })}
    </>
  );
}

const CONTAINER = ['#8B86B8', '#B7795E', '#6F8FB0', '#C9A35E'];

/** Gabled roof prism (ridge along x), as a geometry for instancing. */
const roofGeo = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0);
  s.lineTo(0.5, 0);
  s.lineTo(0, 1);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  g.rotateY(Math.PI / 2);
  return g;
})();

/** The backdrop: sheds in rows with gaps, tree clumps and yards, container stacks on the quay, lamps. */
function Backdrop() {
  const f = useMemo(() => buildFiller(11), []);
  const white = useMemo(() => mat('#ffffff'), []);
  const parts = useMemo(() => {
    const along = (s: (typeof f.sheds)[number], dx: number, dz: number): [number, number] =>
      s.rot === 0 ? [s.x + dx, s.z + dz] : [s.x + dz, s.z - dx];
    const bodies: Inst[] = f.sheds.map((s) => ({ p: [s.x, s.h / 2, s.z], s: [s.w, s.h, s.d], ry: s.rot, color: WALLS[s.tone % WALLS.length] }));
    const roofs: Inst[] = f.sheds.map((s) => ({ p: [s.x, s.h, s.z], s: [s.w + 0.3, 0.9 + s.d * 0.14, s.d + 0.3], ry: s.rot, color: ROOFS[s.tone % ROOFS.length] }));
    const glaze: Inst[] = f.sheds.map((s) => {
      const [x, z] = along(s, 0, s.d / 2 + 0.03);
      return { p: [x, s.h * 0.66, z], s: [s.w * 0.7, Math.min(0.5, s.h * 0.18), 0.06], ry: s.rot };
    });
    const doors: Inst[] = f.sheds.map((s, i) => {
      const [x, z] = along(s, (i % 2 ? -1 : 1) * s.w * 0.25, s.d / 2 + 0.04);
      return { p: [x, 0.8, z], s: [Math.min(1.8, s.w * 0.3), 1.6, 0.06], ry: s.rot };
    });
    const yards: Inst[] = f.yards.map((y) => ({ p: [y.x, 0.03, y.z], s: [y.w, 0.06, y.d], ry: y.rot }));
    const yardCrates: Inst[] = f.yards.flatMap((y, i) => [-0.8, 0.8].map((o, k) => ({ p: [y.x + (y.rot ? 0 : o), 0.5, y.z + (y.rot ? o : 0)] as [number, number, number], s: [1.1, 0.9, 1.1] as [number, number, number], ry: 0.2 * k, color: CONTAINER[(i + k) % 4] })));
    const trunks: Inst[] = f.trees.map((t) => ({ p: [t.x, 0.55 * t.s, t.z], s: [0.18 * t.s, 1.1 * t.s, 0.18 * t.s] }));
    const crowns: Inst[] = f.trees.map((t) => ({ p: [t.x, 1.75 * t.s, t.z], s: [1.05 * t.s, 1.2 * t.s, 1.05 * t.s], ry: t.x, color: [N.leaf, N.leafDark, '#94BD7C'][t.tone] }));
    const boxes: Inst[] = f.stacks.flatMap((s) => Array.from({ length: s.n }, (_, i) => ({ p: [s.x, 0.6 + i * 1.2, s.z] as [number, number, number], s: [2.6, 1.1, 1.2] as [number, number, number], ry: Math.PI / 2, color: CONTAINER[(s.tone + i) % 4] })));
    const posts: Inst[] = f.lamps.map((l) => ({ p: [l.x, 1.5, l.z], s: [0.08, 3, 0.08] }));
    const heads: Inst[] = f.lamps.map((l) => ({ p: [l.x, 3.05, l.z], s: [0.32, 0.18, 0.32] }));
    return { bodies, roofs, glaze, doors, yards, yardCrates, trunks, crowns, boxes, posts, heads };
  }, [f]);
  return (
    <>
      <Instanced geometry={GEO.box} material={white} items={parts.bodies} />
      <Instanced geometry={roofGeo} material={white} items={parts.roofs} />
      <Instanced geometry={GEO.box} material={GLOW.window} items={parts.glaze} shadow={false} />
      <Instanced geometry={GEO.box} material={mat(N.dark)} items={parts.doors} shadow={false} />
      <Instanced geometry={GEO.box} material={mat(N.apron)} items={parts.yards} shadow={false} />
      <Instanced geometry={GEO.box} material={white} items={parts.yardCrates} />
      <Instanced geometry={GEO.cylLow} material={mat(N.trunk)} items={parts.trunks} />
      <Instanced geometry={GEO.ico} material={white} items={parts.crowns} />
      <Instanced geometry={GEO.box} material={white} items={parts.boxes} />
      <Instanced geometry={GEO.cylLow} material={mat(N.metal)} items={parts.posts} shadow={false} />
      <Instanced geometry={GEO.box} material={GLOW.lamp} items={parts.heads} shadow={false} />
    </>
  );
}

/** A big ship moored out in the harbour, lit up: scenery. */
function MooredShip() {
  return (
    <group position={[67, WATER_Y, 22]} rotation={[0, 0.1, 0]}>
      <mesh geometry={rbox(18, 2.2, 5, 0.3)} material={mat(N.dark)} position={[0, 0.8, 0]} castShadow />
      <mesh geometry={GEO.box} material={mat(N.white)} position={[0, 1.9, 0]} scale={[18.1, 0.12, 5.1]} raycast={noRaycast} />
      {[-5, -1.5, 2, 5.5].map((x, i) => (
        <mesh key={x} geometry={GEO.box} material={mat(CONTAINER[i])} position={[x, 2.6, 0]} scale={[2.6, 1.3, 3.4]} castShadow raycast={noRaycast} />
      ))}
      <mesh geometry={GEO.box} material={mat(N.wallLite)} position={[7, 3.3, 0]} scale={[2.2, 2.8, 3.6]} castShadow />
      <mesh geometry={GEO.box} material={GLOW.window} position={[7.6, 3.9, 0]} scale={[1, 0.6, 3.7]} raycast={noRaycast} />
    </group>
  );
}

const QUAY_ROAD = pathTable([[QUAY_X - 3.2, BOUNDS.minZ + 2], [QUAY_X - 3.2, BOUNDS.maxZ - 2]]);
const AVENUE = pathTable(STREETS[0]);

const ANCHORS = Object.fromEntries(
  (Object.keys(DISTRICT_POS) as DistrictId[]).map((id) => {
    const p = DISTRICT_POS[id];
    return [id, [p.x, LANDMARKS[id].top + 1.8, p.z] as [number, number, number]];
  }),
);

export default function AiWorld() {
  return (
    <CityCanvas anchors={ANCHORS} label="AI City in 3D: twelve districts of a harbour-foundry by the sea, joined by the Build Line conveyor, with a living foundry of task crates, robots and boats driving it">
      <Ground />
      <Shimmer />
      <Quay />
      <Roads />
      <Pads />
      <Landmarks />
      <Backdrop />
      <MooredShip />
      <Movers path={QUAY_ROAD} count={8} kind="car" colors={['#6A5AE0', '#F2EEE6', '#E8A33D']} speed={2.4} lanes={[-0.7, 0.7]} seed={41} y={0.12} />
      <Movers path={AVENUE} count={6} kind="car" colors={['#F2EEE6', '#6F8FB0', '#B7795E']} speed={2} lanes={[-0.7, 0.7]} seed={43} y={0.05} />
      <Movers path={QUAY_ROAD} count={14} kind="person" colors={['#4B4868', '#E8A33D', '#6A5AE0', '#3FA9D6']} speed={0.8} lanes={[-2, 2]} seed={47} y={0.12} />
      <BeltPulses y={0.47} />
      <ReturnRail />
      <Crates />
      <Robots />
      <Boats />
    </CityCanvas>
  );
}

