'use client';

import { useMemo } from 'react';
import * as THREE from 'three';
import { CityCanvas, DistrictHit } from '../../engine/three/Scene';
import { Instanced, type Inst } from '../../engine/three/Instanced';
import { GEO, flatShape, mat, noRaycast } from '../../engine/three/prims';
import { pathTable, ribbon, sampleAt } from '../../engine/kit/path';
import type { DistrictId } from '../content/types';
import { DISTRICT_COLOUR } from '../meta';
import { BOUNDS, DISTRICT_POS, FACE, RAIL, RAIL_HALF, WATER, buildFiller } from '../layout';
import { LANDMARKS } from './Landmarks';
import { Clouds, RiverFlow, Trains } from './Living';
import { HOUSE, TERRACE, TREE, V, glow } from './palette';

// ML City in 3D: a river valley at golden hour. Loaded lazily (client only) from the route, so
// three.js never reaches the server, the home page, the notes or phones on the 2D map.

const RING: Record<DistrictId, string> = {
  source: V.mint, sorting: V.gold, lookout: V.coral, forge: V.coral, dam: V.mint, training: V.gold,
  arena: V.mint, balance: V.coral, test: V.gold, lighthouse: V.coral, harbour: V.mint, weather: V.gold,
};
/** The Dam and the Harbour stand on the river, so they get no pad. */
const ON_WATER: DistrictId[] = ['dam', 'harbour'];

function Ground() {
  const geo = useMemo(() => {
    const { minX, maxX, minZ, maxZ } = BOUNDS;
    const s = new THREE.Shape([new THREE.Vector2(minX, -minZ), new THREE.Vector2(maxX, -minZ), new THREE.Vector2(maxX, -maxZ), new THREE.Vector2(minX, -maxZ)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: 3.4, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 2 });
    g.rotateX(-Math.PI / 2);
    g.translate(0, -3.8, 0);
    return g;
  }, []);
  const mats = useMemo(() => [mat(V.ground), mat(V.groundSide)], []);
  return <mesh geometry={geo} material={mats} receiveShadow raycast={noRaycast} />;
}

function Flat({ geo, color, y, material }: { geo: THREE.BufferGeometry; color?: string; y: number; material?: THREE.Material }) {
  return <mesh geometry={geo} material={material ?? mat(color ?? '#000')} position={[0, y, 0]} receiveShadow raycast={noRaycast} />;
}

function River() {
  const water = useMemo(() => flatShape(WATER), []);
  const waterMat = useMemo(() => new THREE.MeshStandardMaterial({ color: V.river, roughness: 0.2, metalness: 0.15, flatShading: true, emissive: '#2C8FA8', emissiveIntensity: 0.35 }), []);
  return <Flat geo={water} y={0.05} material={waterMat} />;
}

const RAIL_PATH = pathTable(RAIL);

/** Rails, ballast and sleepers. Where the line crosses the river the same deck is the bridge. */
function Railway() {
  const geos = useMemo(() => {
    const bed = flatShape(ribbon(RAIL, RAIL_HALF + 0.55));
    const both = ribbon(RAIL, 0.5);
    const n = RAIL.length;
    const left = both.slice(0, n);
    const right = both.slice(n).reverse();
    return { bed, l: flatShape(ribbon(left, 0.07)), r: flatShape(ribbon(right, 0.07)) };
  }, []);
  const sleepers = useMemo<Inst[]>(() => {
    const out: Inst[] = [];
    for (let s = 0.8; s < RAIL_PATH.length; s += 1.15) {
      const a = sampleAt(RAIL_PATH, s);
      out.push({ p: [a.x, 0.2, a.z], s: [0.3, 0.06, 1.5], ry: a.heading + Math.PI / 2 });
    }
    return out;
  }, []);
  return (
    <>
      <Flat geo={geos.bed} color={V.deck} y={0.14} />
      <Instanced geometry={GEO.box} material={mat(V.sleeper)} items={sleepers} shadow={false} />
      <Flat geo={geos.l} color={V.ink} y={0.27} />
      <Flat geo={geos.r} color={V.ink} y={0.27} />
    </>
  );
}

function Pads() {
  return (
    <>
      {(Object.keys(DISTRICT_POS) as DistrictId[]).filter((id) => !ON_WATER.includes(id)).map((id) => {
        const p = DISTRICT_POS[id];
        return (
          <group key={id} position={[p.x, 0, p.z]}>
            <mesh geometry={GEO.disc} material={mat(DISTRICT_COLOUR[id])} position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={p.r} receiveShadow raycast={noRaycast} />
            <mesh geometry={GEO.ring} material={glow(RING[id], 0.5)} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={p.r + 0.3} raycast={noRaycast} />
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
            <group position={[p.x, 0, p.z]}>
              <group rotation={[0, FACE[id], 0]}>
                <L />
              </group>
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

function Filler() {
  const f = useMemo(() => buildFiller(17), []);
  const white = useMemo(() => mat('#ffffff'), []);
  const terraces: Inst[] = f.terraces.map((t) => ({ p: [t.x, t.h / 2, t.z], s: [t.w, t.h, t.d], color: TERRACE[t.tone] }));
  const trunks: Inst[] = f.trees.map((t) => ({ p: [t.x, 0.45 * t.s, t.z], s: [0.14 * t.s, 0.9 * t.s, 0.14 * t.s] }));
  const crowns: Inst[] = f.trees.map((t) => ({ p: [t.x, 1.5 * t.s, t.z], s: [0.85 * t.s, 1.7 * t.s, 0.85 * t.s], color: TREE[t.tone] }));
  const houses: Inst[] = f.houses.map((h) => ({ p: [h.x, h.h / 2, h.z], s: [h.w, h.h, h.d], ry: h.rot, color: HOUSE[h.tone] }));
  const roofs: Inst[] = f.houses.map((h) => ({ p: [h.x, h.h + 0.18, h.z], s: [h.w + 0.3, 0.36, h.d + 0.3], ry: h.rot, color: V.roofCoral }));
  return (
    <>
      <Instanced geometry={GEO.box} material={white} items={terraces} />
      <Instanced geometry={GEO.cylLow} material={mat(V.wood)} items={trunks} shadow={false} />
      <Instanced geometry={GEO.cone} material={white} items={crowns} />
      <Instanced geometry={GEO.box} material={white} items={houses} />
      <Instanced geometry={GEO.box} material={white} items={roofs} />
    </>
  );
}

const ANCHORS = Object.fromEntries(
  (Object.keys(DISTRICT_POS) as DistrictId[]).map((id) => {
    const p = DISTRICT_POS[id];
    return [id, [p.x, LANDMARKS[id].top + 1.6, p.z] as [number, number, number]];
  }),
);

export default function MlWorld() {
  return (
    <CityCanvas anchors={ANCHORS} label="ML City in 3D: twelve districts of a river valley at golden hour, joined by a rail line, with trains of loan data, a growing model tree and a weather station watching for drift">
      <Ground />
      <River />
      <Railway />
      <Pads />
      <Landmarks />
      <Filler />
      <RiverFlow />
      <Trains />
      <Clouds />
    </CityCanvas>
  );
}
