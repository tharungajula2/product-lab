'use client';

import type { ReactNode } from 'react';
import { Blob, Block, Box, Cone, Cyl, Dome, Gable, GLOW, GEO, mat } from '../../engine/three/prims';
import type { DistrictId } from '../content/types';

// One procedural landmark per district, built in local coordinates around (0, 0).
// Warm pastel stone, brass and gold; windows use the shared night-glow material.

export const P = {
  stone: '#EFE6D3',
  stoneShade: '#DCCFB4',
  stoneDark: '#C9B998',
  cream: '#F6EEDF',
  wall: '#F1E3CB',
  brass: '#C8922E',
  gold: '#E3B04B',
  terracotta: '#CF8A5F',
  slate: '#8A93A0',
  timber: '#B08458',
  ink: '#4A4034',
  glass: '#BFD6DE',
  steel: '#B9BEC2',
  white: '#FBF8F1',
  red: '#C4553F',
  navy: '#3D4F73',
  sage: '#9DBB7A',
};

const win = GLOW.window;

/** A glazed band on a box face: thin slab just proud of the wall. */
function Band({ p, s }: { p: [number, number, number]; s: [number, number, number] }) {
  return <Box p={p} s={s} m={win} shadow={false} />;
}

function Columns({ xs, z, h, base = 0, rad = 0.26, c = P.white }: { xs: number[]; z: number; h: number; base?: number; rad?: number; c?: string }) {
  return (
    <>
      {xs.map((x) => (
        <Cyl key={x} p={[x, z]} rad={rad} h={h} base={base} c={c} low />
      ))}
    </>
  );
}

function Flag({ p, h, stripes, base = 0 }: { p: [number, number]; h: number; stripes: string[]; base?: number }) {
  const fh = 0.42;
  return (
    <>
      <Cyl p={p} rad={0.06} h={h} base={base} c={P.steel} shadow={false} />
      {stripes.map((c, i) => (
        <Box key={i} p={[p[0] + 0.75, base + h - 0.25 - i * fh, p[1]]} s={[1.4, fh, 0.05]} c={c} shadow={false} />
      ))}
    </>
  );
}

function Mint() {
  return (
    <>
      <Blob p={[0, 0]} w={11} d={9} />
      <Block p={[0, 0]} s={[9, 0.6, 7]} c={P.stoneShade} />
      <Block p={[0, -0.6]} s={[7, 3.2, 4.6]} base={0.6} c={P.cream} />
      <Band p={[0, 2.3, 1.72]} s={[5.6, 0.8, 0.06]} />
      <Columns xs={[-2.7, -0.9, 0.9, 2.7]} z={2.3} h={3.2} base={0.6} />
      <Box p={[0, 3.95, 0.4]} s={[7.4, 0.3, 5.6]} c={P.stone} />
      <Gable p={[0, 0.4]} w={7.4} d={5.6} h={1.5} base={4.1} c={P.stone} />
      {/* The coin press: a gold coin standing on the pediment */}
      <mesh geometry={GEO.cyl} material={mat(P.gold, { rough: 0.35, metal: 0.6 })} position={[0, 6.6, 0.4]} rotation={[Math.PI / 2, 0, 0]} scale={[1.1, 0.28, 1.1]} castShadow />
      <Cyl p={[3.8, 2.6]} rad={0.5} h={0.5} c={P.gold} />
      <Cyl p={[3.8, 2.6]} rad={0.5} h={0.5} base={0.5} c={P.brass} />
      <Cyl p={[-3.7, 2.7]} rad={0.5} h={0.8} c={P.gold} />
    </>
  );
}

function Market() {
  const homes: [number, number, string, string, number][] = [
    [-4, -3, '#F3E2C8', P.terracotta, 0],
    [-4.6, 1.2, '#EED9BD', '#B86F4E', Math.PI / 2],
    [-1.2, 4, '#F5E8D6', P.terracotta, 0],
    [2.8, 3.6, '#EFDCC2', '#C9A26A', 0],
  ];
  const stalls = ['#D9644A', '#E3B04B', '#7FA36B', '#5D86B0'];
  return (
    <>
      <Blob p={[0, 0]} w={13} d={12} o={0.35} />
      {homes.map(([x, z, wall, roof, r]) => (
        <group key={`${x}${z}`}>
          <Block p={[x, z]} s={[2.6, 1.8, 2.2]} c={wall} r={r} />
          <Gable p={[x, z]} w={2.8} d={2.4} h={1.1} base={1.8} c={roof} rotY={r} />
        </group>
      ))}
      <Block p={[2.6, -2.8]} s={[2.2, 7, 2.2]} c="#EADBC4" />
      <Band p={[2.6, 4.6, -1.68]} s={[1.8, 3.6, 0.06]} />
      <Block p={[4.8, -0.6]} s={[1.8, 5.2, 1.8]} c="#F2E6D6" />
      <Band p={[5.72, 3.4, -0.6]} s={[0.06, 2.8, 1.4]} />
      {stalls.map((c, i) => (
        <group key={c}>
          <Block p={[-1.6 + i * 1.3, 0.4]} s={[1, 0.8, 0.9]} c={P.timber} bevel={0.05} />
          <Box p={[-1.6 + i * 1.3, 1.25, 0.55]} s={[1.15, 0.12, 1.1]} r={[0.35, 0, 0]} c={c} />
        </group>
      ))}
    </>
  );
}

function Branch() {
  return (
    <>
      <Blob p={[0, 0]} w={9} d={7} />
      <Block p={[0, -0.4]} s={[6.2, 3.4, 4.2]} c={P.cream} />
      <Box p={[0, 3.55, -0.4]} s={[6.8, 0.3, 4.8]} c={P.stone} />
      <Band p={[0, 1.4, 1.72]} s={[4.6, 1.6, 0.06]} />
      <Box p={[0, 2.9, 1.74]} s={[3.4, 0.45, 0.08]} c={P.brass} shadow={false} />
      <Box p={[0, 2.35, 2.6]} s={[3.6, 0.2, 1.8]} c={P.stone} />
      <Columns xs={[-1.5, 1.5]} z={3.3} h={2.25} />
      <Block p={[3.9, 1.5]} s={[0.9, 1.6, 0.8]} c={P.navy} bevel={0.08} />
      <Box p={[3.9, 1.1, 1.92]} s={[0.5, 0.35, 0.04]} m={win} shadow={false} />
    </>
  );
}

function Registry() {
  return (
    <>
      <Blob p={[0, 0]} w={10} d={7} />
      <Block p={[0, 0]} s={[8, 2.6, 4]} c={P.wall} />
      <mesh geometry={GEO.cyl} material={mat(P.slate)} position={[0, 2.6, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1.9, 8.2, 1.9]} castShadow receiveShadow />
      <Band p={[0, 1.3, 2.02]} s={[6.6, 0.9, 0.06]} />
      <Block p={[-1, 0]} s={[1.8, 2.6, 0.2]} base={0} c={P.stone} />
      {[-3, -1.2, 0.6].map((x) => (
        <group key={x}>
          <Block p={[x, 3.4]} s={[1.4, 1.1, 0.9]} c="#E9DCC0" bevel={0.06} />
          <Box p={[x, 0.75, 3.86]} s={[1.2, 0.08, 0.05]} c={P.ink} shadow={false} />
        </group>
      ))}
    </>
  );
}

function Watchtower() {
  return (
    <>
      <Blob p={[0, 0]} w={6} d={6} />
      <Block p={[0, 0]} s={[3.2, 1, 3.2]} c={P.stoneShade} />
      <Cyl p={[0, 0]} rad={1.05} h={10.5} base={1} c={P.stone} />
      <Band p={[0, 6, 1.02]} s={[0.4, 2.4, 0.06]} />
      <Cyl p={[0, 0]} rad={2} h={0.35} base={11.5} c={P.stoneDark} />
      <mesh geometry={GEO.torus} material={mat(P.brass)} position={[0, 12.5, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1.9, 1.9, 4]} />
      <Cyl p={[0, 0]} rad={1.25} h={1.5} base={11.85} c={P.cream} />
      <Box p={[0, 12.6, 1.2]} s={[1, 0.6, 0.1]} m={win} shadow={false} />
      <Cone p={[0, 0]} rad={1.7} h={1.8} base={13.35} c={P.terracotta} />
      {/* Telescope trained on the streets */}
      <mesh geometry={GEO.cyl} material={mat(P.brass, { rough: 0.4, metal: 0.5 })} position={[1.6, 12.4, 1.2]} rotation={[0.9, 0, -0.5]} scale={[0.22, 2.4, 0.22]} castShadow />
    </>
  );
}

function Recovery() {
  return (
    <>
      <Blob p={[0, 0]} w={12} d={10} o={0.35} />
      {[-2.6, 2.6].map((x, i) => (
        <group key={x}>
          <Block p={[x, 1.2]} s={[4, 2.6, 3.2]} c={i ? '#E7D7BC' : '#EDDFC6'} />
          <Gable p={[x, 1.2]} w={4.2} d={3.4} h={1.2} base={2.6} c={i ? P.slate : '#9AA3AE'} />
          <Box p={[x, 1, 2.84]} s={[1.6, 1.8, 0.06]} c={P.timber} shadow={false} />
        </group>
      ))}
      {/* Pier into the river */}
      <Box p={[0, 0.35, -5.4]} s={[6, 0.35, 5]} c={P.timber} />
      {[-2.6, 0, 2.6].map((x) => (
        <Cyl key={x} p={[x, -7.6]} rad={0.2} h={1.2} base={-0.8} c="#7A5C40" low />
      ))}
      {/* Crane */}
      <Block p={[3.6, -3.4]} s={[0.6, 7.6, 0.6]} c={P.gold} bevel={0.05} />
      <Box p={[3.6, 7.8, -5.2]} s={[0.45, 0.45, 8]} c={P.gold} />
      <Box p={[3.6, 7.8, -0.6]} s={[0.9, 0.9, 1.2]} c={P.ink} />
      <Box p={[3.6, 6.3, -8.4]} s={[0.05, 3, 0.05]} c={P.ink} shadow={false} />
      <Block p={[3.6, -8.4]} s={[1, 0.7, 1]} base={4.4} c={P.red} bevel={0.05} />
      {[[-1.4, -3.6, P.red], [-0.3, -3.6, P.navy], [-0.85, -3.6, P.sage]].map(([x, z, c], i) => (
        <Block key={i} p={[x as number, z as number]} s={[1, 0.9, 1.1]} base={i === 2 ? 0.9 : 0.5} c={c as string} bevel={0.04} />
      ))}
    </>
  );
}

function Observatory() {
  return (
    <>
      <Blob p={[0, 0]} w={8} d={8} />
      <Cyl p={[0, 0]} rad={3.6} h={0.5} c={P.stoneShade} />
      <Cyl p={[0, 0]} rad={2.9} h={3} base={0.5} c={P.cream} />
      <Band p={[0, 2, 2.86]} s={[1.2, 0.8, 0.06]} />
      <Dome p={[0, 0]} rad={2.95} base={3.5} c="#E9EEF1" />
      <Box p={[0, 5.1, 1.4]} s={[0.9, 2.6, 2.8]} r={[-0.55, 0, 0]} c={P.ink} shadow={false} />
      <mesh geometry={GEO.cyl} material={mat(P.brass, { rough: 0.4, metal: 0.5 })} position={[0, 6.2, 1.9]} rotation={[-0.75, 0, 0]} scale={[0.4, 3, 0.4]} castShadow />
    </>
  );
}

function ModelLab() {
  return (
    <>
      <Blob p={[0, 0]} w={8} d={7} />
      <Block p={[0, 0]} s={[6.6, 0.4, 4.8]} c={P.stoneShade} />
      <Box p={[0, 2.2, 0]} s={[6, 3.6, 4.2]} m={mat(P.glass, { opacity: 0.5 })} shadow={false} />
      {[[-3, -2.1], [3, -2.1], [-3, 2.1], [3, 2.1]].map(([x, z]) => (
        <Box key={`${x}${z}`} p={[x, 2.2, z]} s={[0.18, 3.6, 0.18]} c={P.white} />
      ))}
      <Box p={[0, 4.05, 0]} s={[6.3, 0.2, 4.5]} c={P.white} />
      {/* Benches and model rigs inside */}
      <Block p={[-1.4, 0]} s={[2.2, 0.9, 1]} base={0.4} c={P.white} bevel={0.05} />
      <Block p={[1.6, -0.6]} s={[0.7, 1.6, 0.7]} base={0.4} c="#7FA36B" bevel={0.05} />
      <Block p={[2.4, -0.6]} s={[0.7, 2.2, 0.7]} base={0.4} c={P.gold} bevel={0.05} />
      <Block p={[0.8, -0.6]} s={[0.7, 1, 0.7]} base={0.4} c="#5D86B0" bevel={0.05} />
      <Box p={[-1.4, 1.6, 0]} s={[1.8, 0.5, 0.6]} m={win} shadow={false} />
      <Dome p={[-2, -1]} rad={0.9} base={4.15} squash={0.5} c={P.white} />
    </>
  );
}

function Trading() {
  return (
    <>
      <Blob p={[0, 0]} w={9} d={7} />
      <Block p={[0, 0]} s={[7, 2.6, 5]} c="#ECE3D2" />
      <Box p={[0, 2.75, 0]} s={[7.2, 0.3, 5.2]} c={P.stone} />
      <Box p={[-1.6, 1.5, 2.52]} s={[2.6, 1.5, 0.08]} m={mat('#1f3b2c', { emissive: '#3fbf7f', ei: 0.55 })} shadow={false} />
      <Box p={[1.6, 1.5, 2.52]} s={[2.6, 1.5, 0.08]} m={mat('#3b2220', { emissive: '#e5484d', ei: 0.5 })} shadow={false} />
      <Box p={[0, 2.35, 2.56]} s={[6.6, 0.3, 0.06]} m={mat('#3a2c12', { emissive: '#f0b44c', ei: 0.7 })} shadow={false} />
      <Block p={[2.6, -1.2]} s={[1.6, 1.6, 1.6]} base={2.9} c={P.cream} />
      <Box p={[2.6, 3.8, -0.38]} s={[1.2, 0.6, 0.06]} m={win} shadow={false} />
      <Cyl p={[-2.8, -1.6]} rad={0.08} h={3.2} base={2.9} c={P.steel} shadow={false} />
    </>
  );
}

function Vault() {
  return (
    <>
      <Blob p={[0, 0]} w={9} d={7} />
      <Block p={[0, -0.4]} s={[7.2, 3, 4.6]} c={P.stoneDark} bevel={0.2} />
      <Block p={[0, -0.4]} s={[6, 0.6, 3.6]} base={3} c={P.stoneShade} />
      <Block p={[0, -0.4]} s={[4.6, 0.5, 2.4]} base={3.6} c={P.stone} />
      {[-2.2, 0, 2.2].map((x) => (
        <group key={x}>
          <mesh geometry={GEO.cyl} material={mat(P.brass, { rough: 0.35, metal: 0.7 })} position={[x, 1.5, 1.95]} rotation={[Math.PI / 2, 0, 0]} scale={[0.95, 0.3, 0.95]} castShadow />
          <mesh geometry={GEO.cyl} material={mat(P.ink)} position={[x, 1.5, 2.12]} rotation={[Math.PI / 2, 0, 0]} scale={[0.25, 0.08, 0.25]} />
        </group>
      ))}
      {/* Gold bars in front: Session 4 makes the pile track provisions */}
      {[[-1, 3.1, 0], [0, 3.1, 0], [1, 3.1, 0], [-0.5, 3.1, 1], [0.5, 3.1, 1]].map(([x, z, lvl], i) => (
        <Box key={i} p={[x, 0.22 + lvl * 0.38, z]} s={[0.9, 0.36, 0.5]} m={mat(P.gold, { rough: 0.3, metal: 0.7 })} />
      ))}
    </>
  );
}

function Fortress() {
  const w = 11, t = 0.8, h = 3.2;
  return (
    <>
      <Blob p={[0, 0]} w={14} d={14} o={0.35} />
      <group name="fortress-walls">
        <Box p={[0, h / 2, -w / 2]} s={[w, h, t]} c={P.stoneShade} bevel={0.1} />
        <Box p={[0, h / 2, w / 2]} s={[w, h, t]} c={P.stoneShade} bevel={0.1} />
        <Box p={[-w / 2, h / 2, 0]} s={[t, h, w]} c={P.stoneShade} bevel={0.1} />
        <Box p={[w / 2, h / 2, 0]} s={[t, h, w]} c={P.stoneShade} bevel={0.1} />
        {[-4, -2, 0, 2, 4].map((x) => (
          <Box key={x} p={[x, h + 0.25, w / 2]} s={[0.8, 0.5, t]} c={P.stoneShade} />
        ))}
      </group>
      <Box p={[0, 1.1, w / 2 + 0.05]} s={[1.8, 2.2, 0.9]} c={P.timber} />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => (
        <group key={`${sx}${sz}`}>
          <Cyl p={[(sx * w) / 2, (sz * w) / 2]} rad={1.2} h={4.6} c={P.stone} />
          <Cone p={[(sx * w) / 2, (sz * w) / 2]} rad={1.45} h={1.8} base={4.6} c={P.terracotta} />
        </group>
      ))}
      <Block p={[0, -1]} s={[4, 5, 4]} c={P.cream} />
      <Band p={[0, 3.6, 1.02]} s={[2.4, 0.8, 0.06]} />
      <Flag p={[0, -1]} h={3} base={5} stripes={[P.brass, P.gold]} />
    </>
  );
}

function Storm() {
  return (
    <>
      <Blob p={[0, 0]} w={8} d={7} />
      <Block p={[-1, 1]} s={[3.6, 2.2, 3]} c={P.cream} />
      <Box p={[-1, 2.35, 1]} s={[3.8, 0.25, 3.2]} c={P.slate} />
      <Band p={[-1, 1.2, 2.52]} s={[2.4, 0.7, 0.06]} />
      <Cyl p={[2, -1]} rad={1} h={3.2} c={P.stone} />
      <mesh geometry={GEO.sphere} material={mat(P.white)} position={[2, 4.2, -1]} scale={1.35} castShadow />
      <Cyl p={[-2.4, -1.6]} rad={0.12} h={8} c={P.steel} />
      {[0, 2.1, 4.2].map((a) => (
        <mesh key={a} geometry={GEO.sphere} material={mat(P.brass)} position={[-2.4 + Math.cos(a) * 0.7, 8.1, -1.6 + Math.sin(a) * 0.7]} scale={0.2} />
      ))}
      {/* Clouds gathering over the station */}
      {[[-1, 11, -1, 1.6], [0.6, 11.4, 0, 1.3], [-2.4, 10.8, 0.4, 1.1], [1.6, 10.9, -1.2, 1]].map(([x, y, z, s], i) => (
        <mesh key={i} geometry={GEO.sphere} material={mat('#E6E9EE', { opacity: 0.92 })} position={[x, y, z]} scale={s} />
      ))}
    </>
  );
}

function Port() {
  const boxes: [number, number, number, string][] = [
    [-2.6, -1.8, 0, P.red], [-2.6, -0.6, 0, P.navy], [-2.6, -1.2, 1, P.gold],
    [-0.2, -1.8, 0, P.sage], [-0.2, -0.6, 0, P.red], [-0.2, 0.6, 0, '#5D86B0'], [-0.2, -1.2, 1, P.navy],
  ];
  return (
    <>
      <Blob p={[0, 0]} w={10} d={9} o={0.35} />
      <Block p={[0, 0]} s={[9, 0.8, 7.5]} c="#D9D2C4" bevel={0.08} />
      {boxes.map(([x, z, lvl, c], i) => (
        <Block key={i} p={[x, z]} s={[2.2, 1.05, 1.05]} base={0.8 + lvl * 1.05} c={c} bevel={0.04} />
      ))}
      {/* Gantry crane over the quay edge */}
      <Block p={[3, -2.6]} s={[0.4, 6, 0.4]} base={0.8} c={P.red} bevel={0.04} />
      <Block p={[3, 2.6]} s={[0.4, 6, 0.4]} base={0.8} c={P.red} bevel={0.04} />
      <Box p={[4.6, 7, 0]} s={[5.6, 0.5, 5.6]} c={P.red} />
      {/* A ship at the quay */}
      <group position={[8.6, 0, 0.5]}>
        <Box p={[0, 0.4, 0]} s={[2.8, 1.4, 8]} c={P.navy} bevel={0.3} />
        <Box p={[0, 1.2, -2.8]} s={[2.4, 1.2, 1.6]} c={P.white} />
        <Box p={[0, 1.4, -2.8 + 0.81]} s={[2, 0.4, 0.04]} m={win} shadow={false} />
        <Box p={[0, 1.6, 0.8]} s={[2.2, 1, 2]} c={P.gold} />
        <Box p={[0, 1.6, 2.9]} s={[2.2, 1, 1.8]} c={P.red} />
      </group>
    </>
  );
}

function Reporting() {
  return (
    <>
      <Blob p={[0, 0]} w={7} d={7} />
      <Block p={[0, 0]} s={[3.8, 1.2, 3.8]} c={P.stoneShade} />
      <Block p={[0, 0]} s={[2.8, 11, 2.8]} base={1.2} c={P.cream} />
      <Band p={[0, 5, 1.42]} s={[0.6, 6, 0.06]} />
      <Block p={[0, 0]} s={[3.2, 0.4, 3.2]} base={12.2} c={P.stone} />
      {[[0, 1.61, 0], [0, -1.61, Math.PI], [1.61, 0, Math.PI / 2], [-1.61, 0, -Math.PI / 2]].map(([x, z, r]) => (
        <group key={`${x}${z}`} position={[x, 10.8, z]} rotation={[0, r, 0]}>
          <mesh geometry={GEO.cyl} material={mat(P.white)} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.1, 1]} />
          <mesh geometry={GEO.torus} material={mat(P.brass)} scale={[1, 1, 1]} position={[0, 0, 0.06]} />
          <Box p={[0, 0.3, 0.08]} s={[0.08, 0.6, 0.04]} c={P.ink} shadow={false} />
          <Box p={[0.22, 0, 0.08]} s={[0.45, 0.08, 0.04]} c={P.ink} shadow={false} />
        </group>
      ))}
      <Block p={[0, 0]} s={[2.2, 1.6, 2.2]} base={12.6} c={P.cream} />
      <Cone p={[0, 0]} rad={2} h={3.6} base={14.2} c={P.slate} four rotY={Math.PI / 4} />
      <Cyl p={[0, 0]} rad={0.08} h={1.2} base={17.8} c={P.brass} shadow={false} />
    </>
  );
}

/** The Engine Room sits below ground: the world cuts a hole in the city slab here. */
export const ENGINE_PIT = { w: 9, d: 6.4, depth: 2.8 };

function EngineRoom() {
  const { w, d, depth } = ENGINE_PIT;
  const racks = [-3.2, -1.9, -0.6];
  return (
    <>
      <Box p={[0, -depth - 0.05, 0]} s={[w, 0.1, d]} c="#3A3530" shadow={false} />
      {racks.map((x) => (
        <group key={x}>
          <Box p={[x, -depth + 1.1, -1.6]} s={[0.9, 2.2, 1.2]} c="#2D3238" />
          <Box p={[x, -depth + 1.3, -0.99]} s={[0.7, 1.4, 0.04]} m={mat('#1d2a2a', { emissive: '#E3B04B', ei: 0.8 })} shadow={false} />
        </group>
      ))}
      <mesh geometry={GEO.cyl} material={mat(P.brass, { rough: 0.4, metal: 0.6 })} position={[2.2, -depth + 1.3, 0.4]} rotation={[Math.PI / 2, 0, 0]} scale={[1.2, 0.35, 1.2]} />
      <mesh geometry={GEO.torus} material={mat(P.gold)} position={[2.2, -depth + 1.3, 0.62]} scale={[1.4, 1.4, 3]} />
      <Box p={[0, -depth + 2.1, 2.4]} s={[w - 0.4, 0.3, 0.3]} c="#7A6F60" />
      <Box p={[-3.6, -depth + 1.4, 2.4]} s={[0.3, 2.6, 0.3]} c="#7A6F60" />
      <Box p={[0.2, -depth + 0.7, 1.4]} s={[2, 1.4, 1]} m={mat('#24312f', { emissive: '#6fd1c0', ei: 0.35 })} />
      {/* Railing around the cutaway and a stair kiosk */}
      {[[0, -d / 2 - 0.15, w + 0.3, 0.12], [0, d / 2 + 0.15, w + 0.3, 0.12]].map(([x, z, sx, sz], i) => (
        <Box key={i} p={[x, 0.55, z]} s={[sx, 0.1, sz]} c={P.brass} shadow={false} />
      ))}
      {[[-w / 2 - 0.15, 0], [w / 2 + 0.15, 0]].map(([x, z], i) => (
        <Box key={i} p={[x, 0.55, z]} s={[0.12, 0.1, d + 0.3]} c={P.brass} shadow={false} />
      ))}
      <Block p={[w / 2 + 1.4, 1.8]} s={[1.8, 2.2, 1.8]} c={P.cream} />
      <Box p={[w / 2 + 1.4, 1.1, 2.72]} s={[0.9, 1.5, 0.06]} m={win} shadow={false} />
    </>
  );
}

function TownHall() {
  return (
    <>
      <Blob p={[0, 0]} w={9} d={8} />
      <Block p={[0, 0]} s={[7.4, 0.5, 5.8]} c={P.stoneShade} />
      <Block p={[0, -0.5]} s={[6.2, 3.4, 4]} base={0.5} c={P.cream} />
      <Band p={[0, 2, 1.52]} s={[4.8, 1, 0.06]} />
      <Columns xs={[-2.6, -1.56, -0.52, 0.52, 1.56, 2.6]} z={2.2} h={3.2} base={0.5} rad={0.22} />
      <Box p={[0, 3.85, 0.3]} s={[6.6, 0.25, 4.8]} c={P.stone} />
      <Gable p={[0, 0.3]} w={6.6} d={4.8} h={1.2} base={3.95} c={P.stone} />
      <Cyl p={[0, -0.6]} rad={1.3} h={1.2} base={4.4} c={P.cream} />
      <Dome p={[0, -0.6]} rad={1.3} base={5.6} c={P.brass} />
      <Flag p={[2.8, -2]} h={3.4} base={3.9} stripes={[P.gold, P.brass]} />
    </>
  );
}

function Embassy() {
  const houses: [number, number, string, string[]][] = [
    [-2.6, -2.4, '#F4E7D1', ['#FF9933', '#FFFFFF', '#138808']],
    [2.6, -2.4, '#EBE3D6', ['#012169', '#FFFFFF', '#C8102E']],
    [-2.6, 2.4, '#E9E1CF', ['#003399', '#FFCC00', '#003399']],
    [2.6, 2.4, '#F1E4D4', ['#B22234', '#FFFFFF', '#3C3B6E']],
  ];
  return (
    <>
      <Blob p={[0, 0]} w={12} d={12} o={0.35} />
      <Cyl p={[0, 0]} rad={1.1} h={0.4} c={P.stoneShade} />
      <mesh geometry={GEO.sphere} material={mat(P.sage)} position={[0, 1.1, 0]} scale={0.9} castShadow />
      {houses.map(([x, z, wall, flag]) => (
        <group key={`${x}${z}`}>
          <Block p={[x, z]} s={[3.2, 2.6, 2.8]} c={wall} />
          <Box p={[x, 2.75, z]} s={[3.4, 0.3, 3]} c={P.stone} />
          <Band p={[x, 1.5, z + (z > 0 ? -1.42 : 1.42)]} s={[2.2, 0.8, 0.06]} />
          <Flag p={[x + (x > 0 ? -1.2 : 0.4), z]} h={2.4} base={2.9} stripes={flag} />
        </group>
      ))}
    </>
  );
}

function Studio() {
  return (
    <>
      {/* Fountain at the centre of the plaza */}
      <Cyl p={[0, 0]} rad={2.2} h={0.6} c={P.stoneShade} />
      <mesh geometry={GEO.disc} material={mat('#8EC3CF', { rough: 0.2 })} position={[0, 0.62, 0]} rotation={[-Math.PI / 2, 0, 0]} scale={1.9} />
      <Cyl p={[0, 0]} rad={0.35} h={1.8} base={0.6} c={P.stone} />
      <Cyl p={[0, 0]} rad={0.9} h={0.2} base={2.4} c={P.brass} />
      {/* The studio pavilion on the plaza's north side */}
      <group position={[0, 0, -5.4]}>
        <Block p={[0, 0]} s={[6.4, 3, 3.6]} c={P.cream} />
        <Band p={[0, 1.4, 1.82]} s={[5.6, 2.2, 0.06]} />
        <Box p={[0, 3.15, 0.3]} s={[7.2, 0.3, 4.6]} c={P.timber} />
        {[-2.8, -1.4, 0, 1.4, 2.8].map((x) => (
          <Box key={x} p={[x, 1.6, 2.2]} s={[0.12, 3, 0.12]} c={P.timber} />
        ))}
        <Box p={[0, 3.6, -0.6]} s={[2.4, 0.6, 1.6]} c={P.brass} />
      </group>
      {[[-5.5, 3.5], [5.5, 3.5], [-6.2, -1], [6.2, -1]].map(([x, z]) => (
        <group key={`${x}${z}`}>
          <Cyl p={[x, z]} rad={0.7} h={0.6} c={P.stoneShade} low />
          <mesh geometry={GEO.ico} material={mat('#8FB06C')} position={[x, 1.6, z]} scale={1.05} castShadow />
        </group>
      ))}
      {[[-3, 5.6], [3, 5.6]].map(([x, z]) => (
        <Block key={x} p={[x, z]} s={[1.8, 0.45, 0.6]} c={P.timber} bevel={0.05} />
      ))}
    </>
  );
}

export const LANDMARKS: Record<DistrictId, { node: () => ReactNode; top: number }> = {
  mint: { node: Mint, top: 7.6 },
  market: { node: Market, top: 7.6 },
  branch: { node: Branch, top: 4.6 },
  registry: { node: Registry, top: 5 },
  watchtower: { node: Watchtower, top: 15.4 },
  recovery: { node: Recovery, top: 8.6 },
  observatory: { node: Observatory, top: 7 },
  modellab: { node: ModelLab, top: 5 },
  trading: { node: Trading, top: 4.6 },
  vault: { node: Vault, top: 4.6 },
  fortress: { node: Fortress, top: 8 },
  storm: { node: Storm, top: 12.4 },
  port: { node: Port, top: 7.8 },
  reporting: { node: Reporting, top: 19 },
  engineroom: { node: EngineRoom, top: 3.2 },
  townhall: { node: TownHall, top: 7.6 },
  embassy: { node: Embassy, top: 5.6 },
  studio: { node: Studio, top: 5 },
};
