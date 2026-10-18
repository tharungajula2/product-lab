'use client';

import { useMemo } from 'react';
import * as THREE from 'three';
import { CityCanvas, DistrictHit } from '../../engine/three/Scene';
import { Instanced, type Inst } from '../../engine/three/Instanced';
import { Movers } from '../../engine/three/Movers';
import { GEO, GLOW, flatShape, mat, noRaycast, rbox } from '../../engine/three/prims';
import { pathTable, ribbon, sampleAt } from '../../engine/kit/path';
import type { DistrictId } from '../content/types';
import { BELT, BELT_HALF, BOUNDS, DISTRICT_POS, QUAY_X, STREETS, STREET_HALF, buildFiller } from '../layout';
import { LANDMARKS } from './Landmarks';
import { BeltPulses, Boats, Crates, ReturnRail, Robots } from './Living';
import { N, neon } from './palette';

// AI City in 3D: a harbour-foundry at night. Loaded lazily (client only) from the route, so three.js
// never reaches the server, the home page or the notes. Night but readable: extra cool fill light,
// an indigo ground, lit windows and signage, soft additive light pools, water with light streaks.

const WATER_Y = -0.5;

/** Extra night fill so silhouettes read: the shared rig is tuned for daylight cities. */
function NightFill() {
  return (
    <>
      <ambientLight color="#8E9BFF" intensity={0.55} />
      <hemisphereLight args={['#A9B4FF', '#2A2F6A', 0.75]} />
      <directionalLight color="#C9B8FF" intensity={0.35} position={[-80, 60, 40]} />
    </>
  );
}

/** The land slab stops at the quay; the harbour is a basin below it. */
function Ground() {
  const land = useMemo(() => {
    const { minX, minZ, maxZ } = BOUNDS;
    const s = new THREE.Shape([new THREE.Vector2(minX, -minZ), new THREE.Vector2(QUAY_X, -minZ), new THREE.Vector2(QUAY_X, -maxZ), new THREE.Vector2(minX, -maxZ)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: 3.4, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelSegments: 2 });
    g.rotateX(-Math.PI / 2);
    g.translate(0, -3.7, 0);
    return g;
  }, []);
  const mats = useMemo(() => [mat(N.ground), mat(N.groundSide)], []);
  const w = BOUNDS.maxX - QUAY_X;
  const d = BOUNDS.maxZ - BOUNDS.minZ;
  const cz = (BOUNDS.maxZ + BOUNDS.minZ) / 2;
  const waterMat = useMemo(() => new THREE.MeshStandardMaterial({ color: N.water, roughness: 0.12, metalness: 0.3, flatShading: true, emissive: '#1A4BB0', emissiveIntensity: 0.75 }), []);
  return (
    <>
      <mesh geometry={land} material={mats} receiveShadow raycast={noRaycast} />
      {/* Harbour basin: seabed, walls, water */}
      <mesh geometry={GEO.box} material={mat(N.seabed)} position={[QUAY_X + w / 2, -3, cz]} scale={[w, 1.4, d]} raycast={noRaycast} />
      <mesh geometry={GEO.box} material={mat(N.groundSide)} position={[BOUNDS.maxX - 0.3, -1.6, cz]} scale={[0.6, 4, d]} raycast={noRaycast} />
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

/** Light streaks on the water under the quay lamps and the moored ships: cheap reflections. */
function Reflections({ lamps }: { lamps: { x: number; z: number }[] }) {
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: '#FFC982', transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  const cyan = useMemo(() => new THREE.MeshBasicMaterial({ color: N.cyan, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  const warm = useMemo<Inst[]>(() => lamps.filter((l) => l.x > QUAY_X - 3).map((l) => ({ p: [QUAY_X + 3.2, WATER_Y + 0.02, l.z], s: [5, 0.01, 0.35] })), [lamps]);
  const ship = useMemo<Inst[]>(() => [-8, -4, 0, 4, 8].map((dx) => ({ p: [67 + dx, WATER_Y + 0.02, 26.5], s: [0.3, 0.01, 4.5] })), []);
  return (
    <>
      <Instanced geometry={GEO.box} material={material} items={warm} shadow={false} />
      <Instanced geometry={GEO.box} material={cyan} items={ship} shadow={false} />
    </>
  );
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

const SHED = [N.wall, N.base, N.wallLite, '#454C9A'];
const BOX_TONES = [N.cyan, N.magenta, N.amber, N.violet];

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

/** Soft additive light pool: a radial gradient on a quad. */
let poolTex: THREE.Texture | null = null;
function poolTexture() {
  if (poolTex) return poolTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  poolTex = new THREE.CanvasTexture(cv);
  return poolTex;
}

/** The backdrop: warehouses in rows along the roads, container stacks on the quay, lamps and their pools. */
function Backdrop() {
  const f = useMemo(() => buildFiller(11), []);
  const white = useMemo(() => mat('#ffffff'), []);
  const poolMat = useMemo(() => new THREE.MeshBasicMaterial({ map: poolTexture(), color: '#FFC27A', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  const parts = useMemo(() => {
    const along = (s: (typeof f.sheds)[number], dx: number, dz: number): [number, number] =>
      s.rot === 0 ? [s.x + dx, s.z + dz] : [s.x + dz, s.z - dx];
    const bodies: Inst[] = f.sheds.map((s) => ({ p: [s.x, s.h / 2, s.z], s: [s.w, s.h, s.d], ry: s.rot, color: SHED[s.tone] }));
    const roofs: Inst[] = f.sheds.map((s) => ({ p: [s.x, s.h, s.z], s: [s.w + 0.3, 1 + s.d * 0.12, s.d + 0.3], ry: s.rot }));
    // A lit window band and a door on the side that faces the camera (+z, or +x when turned).
    const glaze: Inst[] = f.sheds.map((s) => {
      const [x, z] = along(s, 0, s.d / 2 + 0.03);
      return { p: [x, s.h * 0.62, z], s: [s.w * 0.72, Math.min(0.55, s.h * 0.2), 0.06], ry: s.rot };
    });
    const doors: Inst[] = f.sheds.map((s, i) => {
      const [x, z] = along(s, (i % 2 ? -1 : 1) * s.w * 0.25, s.d / 2 + 0.04);
      return { p: [x, 0.75, z], s: [1.3, 1.5, 0.06], ry: s.rot, color: BOX_TONES[s.tone] };
    });
    const boxes: Inst[] = f.stacks.flatMap((s) => Array.from({ length: s.n }, (_, i) => ({ p: [s.x, 0.6 + i * 1.2, s.z] as [number, number, number], s: [2.6, 1.1, 1.2] as [number, number, number], ry: Math.PI / 2, color: SHED[(s.tone + i) % 4] })));
    const strips: Inst[] = f.stacks.flatMap((s) => Array.from({ length: s.n }, (_, i) => ({ p: [s.x, 1.17 + i * 1.2, s.z] as [number, number, number], s: [2.62, 0.08, 1.22] as [number, number, number], ry: Math.PI / 2, color: BOX_TONES[(s.tone + i) % 4] })));
    const posts: Inst[] = f.lamps.map((l) => ({ p: [l.x, 1.5, l.z], s: [0.08, 3, 0.08] }));
    const heads: Inst[] = f.lamps.map((l) => ({ p: [l.x, 3.05, l.z], s: [0.32, 0.18, 0.32] }));
    const pools: Inst[] = f.lamps.map((l) => ({ p: [l.x, 0.12, l.z], s: [6.5, 1, 6.5] }));
    return { bodies, roofs, glaze, doors, boxes, strips, posts, heads, pools };
  }, [f]);
  const poolGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  return (
    <>
      <Instanced geometry={GEO.box} material={white} items={parts.bodies} />
      <Instanced geometry={roofGeo} material={mat(N.roof)} items={parts.roofs} />
      <Instanced geometry={GEO.box} material={mat('#FFC67A', { emissive: '#FFAE4A', ei: 0.95 })} items={parts.glaze} shadow={false} />
      <Instanced geometry={GEO.box} material={mat('#ffffff', { emissive: '#ffffff', ei: 0.7 })} items={parts.doors} shadow={false} />
      <Instanced geometry={GEO.box} material={white} items={parts.boxes} />
      <Instanced geometry={GEO.box} material={mat('#ffffff', { emissive: '#ffffff', ei: 1.1 })} items={parts.strips} shadow={false} />
      <Instanced geometry={GEO.cylLow} material={mat(N.metal)} items={parts.posts} shadow={false} />
      <Instanced geometry={GEO.box} material={neon(N.warm, 2.2)} items={parts.heads} shadow={false} />
      <Instanced geometry={poolGeo} material={poolMat} items={parts.pools} shadow={false} />
      <Reflections lamps={f.lamps} />
    </>
  );
}

/** A big ship moored out in the harbour, lit up: scenery. */
function MooredShip() {
  return (
    <group position={[67, WATER_Y, 22]} rotation={[0, 0.1, 0]}>
      <mesh geometry={rbox(18, 2.2, 5, 0.3)} material={mat(N.wall)} position={[0, 0.8, 0]} castShadow />
      <mesh geometry={GEO.box} material={neon(N.cyan, 1.2)} position={[0, 1.9, 0]} scale={[18.1, 0.12, 5.1]} raycast={noRaycast} />
      {[-5, -1.5, 2, 5.5].map((x, i) => (
        <mesh key={x} geometry={GEO.box} material={mat(SHED[i])} position={[x, 2.6, 0]} scale={[2.6, 1.3, 3.4]} castShadow raycast={noRaycast} />
      ))}
      {[-5, -1.5, 2, 5.5].map((x, i) => (
        <mesh key={`s${x}`} geometry={GEO.box} material={neon(BOX_TONES[i], 1)} position={[x, 3.27, 0]} scale={[2.62, 0.08, 3.42]} raycast={noRaycast} />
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
    <CityCanvas anchors={ANCHORS} label="AI City in 3D: twelve districts of a harbour-foundry at night, joined by the Build Line conveyor, with a living foundry of task crates, robots and boats driving it">
      <NightFill />
      <Ground />
      <Quay />
      <Roads />
      <Pads />
      <Landmarks />
      <Backdrop />
      <MooredShip />
      <Movers path={QUAY_ROAD} count={8} kind="car" colors={[N.amber, N.cyan, N.wallLite]} speed={2.4} lanes={[-0.7, 0.7]} seed={41} y={0.12} />
      <Movers path={AVENUE} count={6} kind="car" colors={[N.wallLite, N.magenta, N.amber]} speed={2} lanes={[-0.7, 0.7]} seed={43} y={0.05} />
      <Movers path={QUAY_ROAD} count={14} kind="person" colors={[N.white, N.amber, N.cyan]} speed={0.8} lanes={[-2, 2]} seed={47} y={0.12} />
      <BeltPulses y={0.47} />
      <ReturnRail />
      <Crates />
      <Robots />
      <Boats />
    </CityCanvas>
  );
}

