'use client';

import { useMemo } from 'react';
import * as THREE from 'three';
import { CityCanvas, DistrictHit } from '../../engine/three/Scene';
import { Instanced, type Inst } from '../../engine/three/Instanced';
import { Box, GEO, PAD_TOP, Pad, SlabShadow, flatShape, mat, noRaycast, slabGeometry } from '../../engine/three/prims';
import { distToPolyline, pathTable, ribbon, sampleAt } from '../../engine/kit/path';
import type { DistrictId } from '../content/types';
import { BOUNDS, DISTRICT_POS, FACE, ORDER, RAIL_HALF, RAIL_LINE, RIVER, STOPS, WATER, buildFiller, riverHalfNear } from '../layout';
import { LANDMARKS } from './Landmarks';
import { Clouds, RiverFlow, Trains } from './Living';
import { HOUSE, TERRACE, TREE, V } from './palette';

// ML City in 3D: a river valley at golden hour. Loaded lazily (client only) from the route, so
// three.js never reaches the server, the home page or the notes.

const CROPS = ['#E7C766', '#A9CF7C', '#D9B45A'];
const ORCHARD = ['#5FAE7A', '#78BE7E', '#4E9C6C'];

/** The Dam and the Harbour stand on the river, so they get no pad. */
const ON_WATER: DistrictId[] = ['dam', 'harbour'];

function Ground() {
  const geo = useMemo(() => {
    const { minX, maxX, minZ, maxZ } = BOUNDS;
    const s = new THREE.Shape([new THREE.Vector2(minX, -minZ), new THREE.Vector2(maxX, -minZ), new THREE.Vector2(maxX, -maxZ), new THREE.Vector2(minX, -maxZ)]);
    return slabGeometry(s);
  }, []);
  const mats = useMemo(() => [mat(V.ground), mat(V.groundSide)], []);
  return (
    <>
      <SlabShadow bounds={BOUNDS} />
      <mesh geometry={geo} material={mats} receiveShadow castShadow raycast={noRaycast} />
    </>
  );
}

function Flat({ geo, color, y, material }: { geo: THREE.BufferGeometry; color?: string; y: number; material?: THREE.Material }) {
  return <mesh geometry={geo} material={material ?? mat(color ?? '#000')} position={[0, y, 0]} receiveShadow raycast={noRaycast} />;
}

function River() {
  const water = useMemo(() => flatShape(WATER), []);
  const waterMat = useMemo(() => new THREE.MeshStandardMaterial({ color: V.river, roughness: 0.2, metalness: 0.15, flatShading: true, emissive: '#2C8FA8', emissiveIntensity: 0.35 }), []);
  return <Flat geo={water} y={0.05} material={waterMat} />;
}

const RAIL_PATH = pathTable(RAIL_LINE);
const overWater = (x: number, z: number) => distToPolyline([x, z], RIVER.line) < riverHalfNear([x, z]) + 0.9;

/** Rails, ballast and sleepers on a gently curving line; where it crosses the river, a stone bridge on piers with parapets. */
function Railway() {
  const geos = useMemo(() => {
    const bed = flatShape(ribbon(RAIL_LINE, RAIL_HALF + 0.55));
    const both = ribbon(RAIL_LINE, 0.5);
    const n = RAIL_LINE.length;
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
  const bridge = useMemo(() => {
    const parapets: Inst[] = [];
    const piers: Inst[] = [];
    let lastPier = -10;
    for (let s = 0; s < RAIL_PATH.length; s += 0.7) {
      const a = sampleAt(RAIL_PATH, s);
      if (!overWater(a.x, a.z)) continue;
      for (const side of [-1, 1]) {
        const o = RAIL_HALF + 0.75;
        parapets.push({ p: [a.x + Math.sin(a.heading) * o * side, 0.55, a.z + Math.cos(a.heading) * o * side], s: [0.75, 0.5, 0.22], ry: a.heading });
      }
      if (s - lastPier > 3.2) {
        lastPier = s;
        piers.push({ p: [a.x, -0.5, a.z], s: [1.1, 1.3, RAIL_HALF * 2.4], ry: a.heading + Math.PI / 2 });
      }
    }
    return { parapets, piers };
  }, []);
  // Stations: a short platform with a canopy beside each landmark (the Dam and the Harbour stop on the water).
  const stations = useMemo(() => {
    const platforms: Inst[] = [];
    const roofs: Inst[] = [];
    STOPS.forEach(([x, z], i) => {
      const id = ORDER[i];
      if (id === 'dam' || id === 'harbour') return;
      const side = FACE[id] === 0 ? -1 : 1; // between the track and the landmark
      const pz = z + side * (RAIL_HALF + 1.3);
      platforms.push({ p: [x, 0.3, pz], s: [4.6, 0.36, 1.4] });
      roofs.push({ p: [x, 2.05, pz], s: [3.6, 0.14, 1.5] });
    });
    return { platforms, roofs };
  }, []);
  return (
    <>
      <Instanced geometry={GEO.box} material={mat(V.stone)} items={bridge.parapets} />
      <Instanced geometry={GEO.box} material={mat(V.stoneDark)} items={bridge.piers} shadow={false} />
      <Instanced geometry={GEO.box} material={mat(V.stone)} items={stations.platforms} />
      <Instanced geometry={GEO.box} material={mat(V.roofCoral)} items={stations.roofs} />
      {stations.platforms.flatMap((pl, i) =>
        [-1.4, 1.4].map((dx) => <Box key={`${i}${dx}`} p={[pl.p[0] + dx, 1.2, pl.p[2]]} s={[0.12, 1.6, 0.12]} c={V.wood} shadow={false} />),
      )}
      <Flat geo={geos.bed} color={V.deck} y={0.14} />
      <Instanced geometry={GEO.box} material={mat(V.sleeper)} items={sleepers} shadow={false} />
      <Flat geo={geos.l} color={V.ink} y={0.27} />
      <Flat geo={geos.r} color={V.ink} y={0.27} />
    </>
  );
}

/** District pads: low plates a shade off the meadow; the accent glow comes only on hover, select or read. */
function Pads() {
  return (
    <>
      {(Object.keys(DISTRICT_POS) as DistrictId[]).filter((id) => !ON_WATER.includes(id)).map((id) => {
        const p = DISTRICT_POS[id];
        return <Pad key={id} x={p.x} z={p.z} r={p.r} color={V.pad} edge="#A9CC98" />;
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
            <group position={[p.x, ON_WATER.includes(id) ? 0 : PAD_TOP, p.z]}>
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
  // Farmland on the terraces: crop rows, orchard trees and hay bales, so the slopes are worked land, not slabs.
  const farm = useMemo(() => {
    const rows: Inst[] = [];
    const orchard: Inst[] = [];
    const bales: Inst[] = [];
    f.terraces.forEach((t, i) => {
      const top = t.h;
      if (t.kind === 0) {
        const n = Math.max(2, Math.floor(t.d / 0.85));
        for (let k = 0; k < n; k++) rows.push({ p: [t.x, top + 0.09, t.z - t.d / 2 + 0.45 + k * ((t.d - 0.9) / Math.max(1, n - 1))], s: [t.w - 0.8, 0.18, 0.42], color: CROPS[(i + k) % 2 === 0 ? t.tone : (t.tone + 1) % 3] });
      } else if (t.kind === 1) {
        for (let x = t.x - t.w / 2 + 1.2; x < t.x + t.w / 2 - 0.8; x += 2.1) orchard.push({ p: [x, top + 0.9, t.z], s: [0.85, 0.85, 0.85], ry: x, color: ORCHARD[(i + Math.round(x)) % 3] });
      } else {
        for (let x = t.x - t.w / 2 + 1.5; x < t.x + t.w / 2 - 1; x += 3.3) bales.push({ p: [x, top + 0.35, t.z + ((Math.round(x) % 2) - 0.5) * 0.9], s: [0.5, 0.7, 0.5] });
      }
    });
    return { rows, orchard, bales };
  }, [f]);
  const trunks: Inst[] = f.trees.map((t) => ({ p: [t.x, 0.45 * t.s, t.z], s: [0.14 * t.s, 0.9 * t.s, 0.14 * t.s] }));
  const crowns: Inst[] = f.trees.map((t) => ({ p: [t.x, 1.5 * t.s, t.z], s: [0.85 * t.s, 1.7 * t.s, 0.85 * t.s], color: TREE[t.tone] }));
  const houses: Inst[] = f.houses.map((h) => ({ p: [h.x, h.h / 2, h.z], s: [h.w, h.h, h.d], ry: h.rot, color: HOUSE[h.tone] }));
  const roofs: Inst[] = f.houses.map((h) => ({ p: [h.x, h.h + 0.18, h.z], s: [h.w + 0.3, 0.36, h.d + 0.3], ry: h.rot, color: V.roofCoral }));
  return (
    <>
      <Instanced geometry={GEO.box} material={white} items={terraces} />
      <Instanced geometry={GEO.box} material={white} items={farm.rows} shadow={false} />
      <Instanced geometry={GEO.sphere} material={white} items={farm.orchard} />
      <Instanced geometry={GEO.cyl} material={mat('#E9C77A')} items={farm.bales} />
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
