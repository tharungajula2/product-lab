'use client';

import { useMemo } from 'react';
import * as THREE from 'three';
import { CityCanvas, DistrictHit } from '../../engine/three/Scene';
import { Instanced, type Inst } from '../../engine/three/Instanced';
import { GEO, GLOW, flatShape, mat, noRaycast } from '../../engine/three/prims';
import { pathTable, ribbon, sampleAt } from '../../engine/kit/path';
import { DISTRICT_COLOUR } from '../meta';
import type { DistrictId } from '../content/types';
import { BELT, BELT_HALF, BOUNDS, DISTRICT_POS, STREETS, STREET_HALF, WATER, buildFiller } from '../layout';
import { LANDMARKS } from './Landmarks';
import { BeltPulses, Boats, Crates, Robots } from './Living';
import { N, neon } from './palette';

// AI City in 3D: a harbour-foundry at night. Loaded lazily (client only) from the route, so three.js
// never reaches the server, the home page, the notes or phones on the 2D map.

const NEON_RING: Record<DistrictId, string> = {
  power: N.violet, library: N.amber, drafting: N.cyan, workshop: N.violet, ports: N.magenta, guild: N.violet,
  archive: N.cyan, qclab: N.mint, gatehouse: N.red, dock: N.cyan, tower: N.mint, studio: N.amber,
};

function Ground() {
  const geo = useMemo(() => {
    const { minX, maxX, minZ, maxZ } = BOUNDS;
    const s = new THREE.Shape([new THREE.Vector2(minX, -minZ), new THREE.Vector2(maxX, -minZ), new THREE.Vector2(maxX, -maxZ), new THREE.Vector2(minX, -maxZ)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: 3.4, bevelEnabled: true, bevelThickness: 0.4, bevelSize: 0.4, bevelSegments: 2 });
    g.rotateX(-Math.PI / 2);
    g.translate(0, -3.8, 0);
    return g;
  }, []);
  const mats = useMemo(() => [mat(N.ground), mat(N.groundSide)], []);
  return <mesh geometry={geo} material={mats} receiveShadow raycast={noRaycast} />;
}

function Flat({ geo, color, y, material }: { geo: THREE.BufferGeometry; color?: string; y: number; material?: THREE.Material }) {
  return <mesh geometry={geo} material={material ?? mat(color ?? '#000')} position={[0, y, 0]} receiveShadow raycast={noRaycast} />;
}

function Harbour() {
  const water = useMemo(() => flatShape(WATER), []);
  const waterMat = useMemo(() => new THREE.MeshStandardMaterial({ color: N.water, roughness: 0.18, metalness: 0.2, flatShading: true, emissive: '#0b1c44', emissiveIntensity: 0.6 }), []);
  return <Flat geo={water} y={0.05} material={waterMat} />;
}

function Roads() {
  const geos = useMemo(() => {
    const line = flatShape(ribbon(BELT, BELT_HALF));
    const edge = flatShape(ribbon(BELT, BELT_HALF + 0.35));
    return { line, edge, streets: STREETS.map((s) => flatShape(ribbon(s, STREET_HALF))) };
  }, []);
  // Edge lights along the Build Line: one instanced draw
  const studs = useMemo<Inst[]>(() => {
    const t = pathTable(BELT);
    const out: Inst[] = [];
    for (let s = 0; s < t.length; s += 2.5) {
      const a = sampleAt(t, s);
      for (const side of [-1, 1]) out.push({ p: [a.x + Math.sin(a.heading) * (BELT_HALF + 0.2) * side, 0.1, a.z + Math.cos(a.heading) * (BELT_HALF + 0.2) * side], s: [0.5, 0.06, 0.12], ry: a.heading });
    }
    return out;
  }, []);
  return (
    <>
      <Flat geo={geos.edge} color={N.roadEdge} y={0.03} />
      <Flat geo={geos.line} color={N.road} y={0.05} />
      {geos.streets.map((g, i) => (
        <Flat key={i} geo={g} color={N.road} y={0.045} />
      ))}
      <Instanced geometry={GEO.box} material={neon(N.violet, 1.2)} items={studs} shadow={false} />
    </>
  );
}

function Pads() {
  return (
    <>
      {(Object.keys(DISTRICT_POS) as DistrictId[]).map((id) => {
        const p = DISTRICT_POS[id];
        return (
          <group key={id} position={[p.x, 0, p.z]}>
            <mesh geometry={GEO.disc} material={mat(DISTRICT_COLOUR[id])} position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={p.r} receiveShadow raycast={noRaycast} />
            <mesh geometry={GEO.ring} material={neon(NEON_RING[id], 1.5)} position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={p.r + 0.3} raycast={noRaycast} />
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

const SHED = [N.wall, N.base, N.wallLite, '#2E3566'];
const BOX_TONES = [N.cyan, N.magenta, N.amber, N.violet];

function Filler() {
  const f = useMemo(() => buildFiller(11), []);
  const white = useMemo(() => mat('#ffffff'), []);
  const sheds: Inst[] = f.sheds.map((s) => ({ p: [s.x, s.h / 2, s.z], s: [s.w, s.h, s.d], ry: s.rot, color: SHED[s.tone] }));
  const glaze: Inst[] = f.sheds.map((s) => ({ p: [s.x, s.h * 0.55, s.z], s: [s.w + 0.06, Math.min(0.5, s.h * 0.22), s.d * 0.5], ry: s.rot }));
  const boxes: Inst[] = f.stacks.flatMap((s) => Array.from({ length: s.n }, (_, i) => ({ p: [s.x, 0.6 + i * 1.2, s.z] as [number, number, number], s: [2.6, 1.1, 1.2] as [number, number, number], ry: s.x, color: SHED[s.tone] })));
  const strips: Inst[] = f.stacks.flatMap((s) => Array.from({ length: s.n }, (_, i) => ({ p: [s.x, 1.17 + i * 1.2, s.z] as [number, number, number], s: [2.62, 0.08, 1.22] as [number, number, number], ry: s.x, color: BOX_TONES[s.tone] })));
  const posts: Inst[] = f.lamps.map((l) => ({ p: [l.x, 1.3, l.z], s: [0.08, 2.6, 0.08] }));
  const heads: Inst[] = f.lamps.map((l) => ({ p: [l.x, 2.7, l.z], s: [0.3, 0.3, 0.3] }));
  const pools: Inst[] = f.lamps.map((l) => ({ p: [l.x, 0.09, l.z], s: [3.2, 0.01, 3.2] }));
  return (
    <>
      <Instanced geometry={GEO.box} material={white} items={sheds} />
      <Instanced geometry={GEO.box} material={GLOW.window} items={glaze} shadow={false} />
      <Instanced geometry={GEO.box} material={white} items={boxes} />
      <Instanced geometry={GEO.box} material={mat('#ffffff', { emissive: '#ffffff', ei: 1.1 })} items={strips} shadow={false} />
      <Instanced geometry={GEO.cylLow} material={mat(N.metal)} items={posts} shadow={false} />
      <Instanced geometry={GEO.sphere} material={GLOW.lamp} items={heads} shadow={false} />
      <Instanced geometry={GEO.cylLow} material={GLOW.pool} items={pools} shadow={false} />
    </>
  );
}

/** A big ship moored out in the harbour, lit up: scenery. */
function MooredShip() {
  return (
    <group position={[67, 0.1, 22]} rotation={[0, 0.1, 0]}>
      <mesh geometry={GEO.box} material={mat(N.wall)} position={[0, 0.8, 0]} scale={[18, 1.8, 5]} castShadow />
      <mesh geometry={GEO.box} material={neon(N.cyan, 1.2)} position={[0, 1.7, 0]} scale={[18.1, 0.12, 5.1]} raycast={noRaycast} />
      {[-5, -1.5, 2, 5.5].map((x, i) => (
        <mesh key={x} geometry={GEO.box} material={neon(BOX_TONES[i], 0.9)} position={[x, 2.4, 0]} scale={[2.6, 1.2, 3.4]} raycast={noRaycast} />
      ))}
      <mesh geometry={GEO.box} material={mat(N.wallLite)} position={[7, 3, 0]} scale={[2.2, 2.6, 3.6]} castShadow />
      <mesh geometry={GEO.box} material={GLOW.window} position={[7.6, 3.6, 0]} scale={[1, 0.6, 3.7]} raycast={noRaycast} />
    </group>
  );
}

const ANCHORS = Object.fromEntries(
  (Object.keys(DISTRICT_POS) as DistrictId[]).map((id) => {
    const p = DISTRICT_POS[id];
    return [id, [p.x, LANDMARKS[id].top + 1.6, p.z] as [number, number, number]];
  }),
);

export default function AiWorld() {
  return (
    <CityCanvas anchors={ANCHORS} label="AI City in 3D: twelve districts of a harbour-foundry at night, joined by the Build Line, with a living foundry of task crates, robots and boats driving it">
      <Ground />
      <Harbour />
      <Roads />
      <Pads />
      <Landmarks />
      <Filler />
      <MooredShip />
      <BeltPulses />
      <Crates />
      <Robots />
      <Boats />
    </CityCanvas>
  );
}
