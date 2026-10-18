'use client';

import { useMemo } from 'react';
import * as THREE from 'three';
import { CityCanvas, DistrictHit } from '../../engine/three/Scene';
import { Movers } from '../../engine/three/Movers';
import { Instanced, type Inst } from '../../engine/three/Instanced';
import { Box, GEO, GLOW, PAD_TOP, Pad, SlabShadow, flatShape, mat, noRaycast, slabGeometry } from '../../engine/three/prims';
import { catmullRom, pathTable, ribbon, sampleAt, type P2 } from '../../engine/kit/path';
import type { DistrictId } from '../content/types';
import { BOUNDS, DISTRICT_POS, PATHS, PLAZA, PLAZA_R, RIVER, RIVER_CENTRE, RIVER_HALF, ROAD, ROAD_HALF, SPOKES, buildFiller } from '../layout';
import { ENGINE_PIT, LANDMARKS, P } from './Landmarks';
import { LoanTraffic, StormFront } from './Living';

// Credit Risk City in 3D. Loaded lazily (client only) from the route, so three.js never
// reaches the server, the home page or the notes.

const C = {
  land: '#E8DBBD',
  landSide: '#CDB990',
  lawn: '#CFDCA9',
  road: '#D6C6A5',
  path: '#EADFC8',
  pad: '#EFE4CC',
  padEdge: '#DCCBA7',
  roadEdge: '#C2AE88',
  marking: '#FBF5E8',
  bank: '#D9C9A2',
  water: '#8EC3CF',
  plaza: '#EFE5D1',
  trunk: '#8C6A4A',
  leaves: ['#9DBB7A', '#86A866', '#B5C98A'],
  walls: ['#F4ECDC', '#F1E1C8', '#EADBC4', '#F6EFE3', '#E8D3B9', '#F2E6D6'],
  roofs: ['#CF8A5F', '#B86F4E', '#8C97A6', '#C9A26A', '#D49A6A', '#9AA3AE'],
  people: ['#C4553F', '#3D4F73', '#E3B04B', '#7FA36B', '#F6EEDF', '#8A6FB3', '#D98C6A'],
};

/** Closed loop offset both ways: a ring polygon (outer) and its hole (inner). */
function closedRing(pts: P2[], w: number): [P2[], P2[]] {
  const n = pts.length;
  const out: P2[] = [], inn: P2[] = [];
  for (let i = 0; i < n; i++) {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz) || 1;
    const nx = -dz / L, nz = dx / L;
    out.push([pts[i][0] + nx * w, pts[i][1] + nz * w]);
    inn.push([pts[i][0] - nx * w, pts[i][1] - nz * w]);
  }
  return [out, inn];
}

const pitHole = (): P2[] => {
  const e = DISTRICT_POS.engineroom;
  const hw = ENGINE_PIT.w / 2, hd = ENGINE_PIT.d / 2;
  return [[e.x - hw, e.z - hd], [e.x - hw, e.z + hd], [e.x + hw, e.z + hd], [e.x + hw, e.z - hd]];
};

function Ground() {
  const geo = useMemo(() => {
    const { minX, maxX, minZ, maxZ } = BOUNDS;
    const s = new THREE.Shape([new THREE.Vector2(minX, -minZ), new THREE.Vector2(maxX, -minZ), new THREE.Vector2(maxX, -maxZ), new THREE.Vector2(minX, -maxZ)]);
    s.holes.push(new THREE.Path(pitHole().map(([x, z]) => new THREE.Vector2(x, -z))));
    return slabGeometry(s);
  }, []);
  const mats = useMemo(() => [mat(C.land), mat(C.landSide)], []);
  return (
    <>
      <SlabShadow bounds={BOUNDS} />
      <mesh geometry={geo} material={mats} receiveShadow castShadow raycast={noRaycast} />
    </>
  );
}

function Flat({ geo, color, y, opacity }: { geo: THREE.BufferGeometry; color: string; y: number; opacity?: number }) {
  return <mesh geometry={geo} material={mat(color, opacity ? { opacity } : {})} position={[0, y, 0]} receiveShadow raycast={noRaycast} />;
}

function River() {
  const bank = useMemo(() => flatShape(ribbon(RIVER_CENTRE, RIVER_HALF + 1.1)), []);
  const water = useMemo(() => flatShape(RIVER), []);
  const waterMat = useMemo(() => new THREE.MeshStandardMaterial({ color: C.water, roughness: 0.25, metalness: 0.05, flatShading: true }), []);
  return (
    <>
      <Flat geo={bank} color={C.bank} y={0.015} />
      <mesh geometry={water} material={waterMat} position={[0, 0.04, 0]} receiveShadow raycast={noRaycast} />
    </>
  );
}

function Roads() {
  const geos = useMemo(() => {
    const [o, i] = closedRing(ROAD, ROAD_HALF);
    const [eo, ei] = closedRing(ROAD, ROAD_HALF + 0.45);
    return {
      road: flatShape(o, [i]),
      edge: flatShape(eo, [ei]),
      spokes: SPOKES.map(([a, b]) => flatShape(ribbon([a, b], 1.8))),
      paths: PATHS.map(([a, b]) => flatShape(ribbon([a, b], 0.7))),
      plaza: flatShape(catmullRom(Array.from({ length: 24 }, (_, k): P2 => [PLAZA[0] + Math.cos((k / 24) * Math.PI * 2) * PLAZA_R, PLAZA[1] + Math.sin((k / 24) * Math.PI * 2) * PLAZA_R]), 2, true)),
    };
  }, []);
  // Dashed centre line: one instanced draw.
  const dashes = useMemo<Inst[]>(() => {
    const t = pathTable(ROAD, true);
    const out: Inst[] = [];
    for (let s = 0; s < t.length; s += 3.2) {
      const a = sampleAt(t, s);
      out.push({ p: [a.x, 0.075, a.z], s: [1.4, 0.02, 0.22], ry: a.heading });
    }
    return out;
  }, []);
  return (
    <>
      <Flat geo={geos.edge} color={C.roadEdge} y={0.03} />
      <Flat geo={geos.road} color={C.road} y={0.05} />
      {geos.spokes.map((g, i) => (
        <Flat key={i} geo={g} color={C.road} y={0.045} />
      ))}
      {geos.paths.map((g, i) => (
        <Flat key={`p${i}`} geo={g} color={C.path} y={0.04} />
      ))}
      <Flat geo={geos.plaza} color={C.plaza} y={0.06} />
      <mesh geometry={GEO.ring} material={mat(P.stoneShade)} position={[PLAZA[0], 0.07, PLAZA[1]]} rotation={[-Math.PI / 2, 0, 0]} scale={PLAZA_R * 0.72} raycast={noRaycast} />
      <Instanced geometry={GEO.box} material={mat(C.marking)} items={dashes} shadow={false} />
    </>
  );
}

/** District pads: low stone plates, a shade off the ground. The accent glow comes only on hover, select or read. */
function Pads() {
  return (
    <>
      {(Object.keys(DISTRICT_POS) as DistrictId[])
        .filter((id) => id !== 'studio' && id !== 'engineroom')
        .map((id) => {
          const p = DISTRICT_POS[id];
          return <Pad key={id} x={p.x} z={p.z} r={p.r} color={C.pad} edge={C.padEdge} />;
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
            <group position={[p.x, id === 'studio' || id === 'engineroom' ? 0 : PAD_TOP, p.z]}>
              <L />
              {/* Invisible hit pad so the whole district is easy to click */}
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
  const f = useMemo(() => buildFiller(7), []);
  const roofGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.5, 0);
    s.lineTo(0.5, 0);
    s.lineTo(0, 1);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
    g.translate(0, 0, -0.5);
    g.rotateY(Math.PI / 2);
    return g;
  }, []);
  const white = useMemo(() => mat('#ffffff'), []);
  const hipGeo = useMemo(() => {
    const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4);
    g.rotateY(Math.PI / 4);
    g.translate(0, 0.5, 0);
    return g;
  }, []);
  const bodies: Inst[] = f.houses.map((h) => ({ p: [h.x, h.h / 2, h.z], s: [h.w, h.h, h.d], ry: h.rot, color: C.walls[h.tone] }));
  const roofs: Inst[] = f.houses.filter((h) => h.roof === 0).map((h) => ({ p: [h.x, h.h, h.z], s: [h.w + 0.2, 0.9 + h.d * 0.12, h.d + 0.2], ry: h.rot, color: C.roofs[h.tone] }));
  const hips: Inst[] = f.houses.filter((h) => h.roof === 2).map((h) => ({ p: [h.x, h.h, h.z], s: [h.w + 0.3, 1.3, h.d + 0.3], ry: h.rot, color: C.roofs[(h.tone + 2) % C.roofs.length] }));
  const flats: Inst[] = f.houses.filter((h) => h.roof === 1).map((h) => ({ p: [h.x, h.h + 0.12, h.z], s: [h.w + 0.2, 0.24, h.d + 0.2], ry: h.rot, color: '#E2D6BE' }));
  const squares: Inst[] = f.plazas.map((q) => ({ p: [q.x, 0.05, q.z], s: [q.r, 0.1, q.r] }));
  const benches: Inst[] = f.plazas.flatMap((q) => [0, Math.PI / 2, Math.PI, Math.PI * 1.5].map((a) => ({ p: [q.x + Math.cos(a) * (q.r - 0.5), 0.25, q.z + Math.sin(a) * (q.r - 0.5)] as [number, number, number], s: [1.1, 0.3, 0.35] as [number, number, number], ry: -a + Math.PI / 2 })));
  const glaze: Inst[] = f.houses.map((h) => ({ p: [h.x, h.h * 0.55, h.z], s: [h.w + 0.06, Math.min(0.7, h.h * 0.25), h.d * 0.55], ry: h.rot }));
  const trunks: Inst[] = f.trees.map((t) => ({ p: [t.x, 0.6 * t.s, t.z], s: [0.22 * t.s, 1.2 * t.s, 0.22 * t.s] }));
  const crowns: Inst[] = f.trees.map((t) => ({ p: [t.x, 1.9 * t.s, t.z], s: [1.15 * t.s, 1.35 * t.s, 1.15 * t.s], ry: t.x, color: C.leaves[t.tone] }));
  const posts: Inst[] = f.lamps.map((l) => ({ p: [l.x, 1.3, l.z], s: [0.08, 2.6, 0.08] }));
  const heads: Inst[] = f.lamps.map((l) => ({ p: [l.x, 2.7, l.z], s: [0.28, 0.28, 0.28] }));
  return (
    <>
      <Instanced geometry={GEO.box} material={white} items={bodies} />
      <Instanced geometry={roofGeo} material={white} items={roofs} />
      <Instanced geometry={GEO.box} material={white} items={flats} />
      <Instanced geometry={hipGeo} material={white} items={hips} />
      <Instanced geometry={GEO.cyl} material={mat(C.plaza)} items={squares} shadow={false} />
      <Instanced geometry={GEO.box} material={mat(C.trunk)} items={benches} />
      <Instanced geometry={GEO.box} material={GLOW.window} items={glaze} shadow={false} />
      <Instanced geometry={GEO.cylLow} material={mat(C.trunk)} items={trunks} />
      <Instanced geometry={GEO.ico} material={white} items={crowns} />
      <Instanced geometry={GEO.cylLow} material={mat(P.ink)} items={posts} shadow={false} />
      <Instanced geometry={GEO.sphere} material={GLOW.lamp} items={heads} shadow={false} />
    </>
  );
}

function Bridge() {
  // A stone bridge north across the river from the Watchtower side to the far bank.
  const x = -26;
  return (
    <group>
      <Box p={[x, 1.1, -42]} s={[3.6, 0.5, 18]} c={P.stone} bevel={0.1} />
      <Box p={[x - 1.7, 1.6, -42]} s={[0.2, 0.6, 18]} c={P.stoneShade} />
      <Box p={[x + 1.7, 1.6, -42]} s={[0.2, 0.6, 18]} c={P.stoneShade} />
      {[-46, -42, -38].map((z) => (
        <Box key={z} p={[x, 0.4, z]} s={[2.6, 1, 1]} c={P.stoneShade} />
      ))}
    </group>
  );
}

const ANCHORS = Object.fromEntries(
  (Object.keys(DISTRICT_POS) as DistrictId[]).map((id) => {
    const p = DISTRICT_POS[id];
    return [id, [p.x, LANDMARKS[id].top + 1.6, p.z] as [number, number, number]];
  }),
);

export default function CreditRiskWorld() {
  const roadPath = useMemo(() => pathTable(ROAD, true), []);
  const plazaPath = useMemo(
    () => pathTable(Array.from({ length: 32 }, (_, k): P2 => [PLAZA[0] + Math.cos((k / 32) * Math.PI * 2) * 6.6, PLAZA[1] + Math.sin((k / 32) * Math.PI * 2) * 6.6]), true),
    [],
  );
  return (
    <CityCanvas anchors={ANCHORS} label="Credit Risk City in 3D: eighteen districts on a river, joined by the Loan Loop, with a living bank's loans driving it">
      <Ground />
      <River />
      <Roads />
      <Pads />
      <Landmarks />
      <Filler />
      <Bridge />
      <LoanTraffic />
      <StormFront />
      <Movers path={roadPath} count={80} kind="person" colors={C.people} speed={1.1} lanes={[-3.4, 3.4]} seed={23} y={0.06} />
      <Movers path={plazaPath} count={22} kind="person" colors={C.people} speed={0.8} lanes={[-1.4, 0, 1.4]} seed={31} y={0.07} />
    </CityCanvas>
  );
}
