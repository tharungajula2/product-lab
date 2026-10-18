'use client';

import type { ReactNode } from 'react';
import { Block, Box, Cone, Cyl, Dome, Gable, GEO, mat, noRaycast } from '../../engine/three/prims';
import type { DistrictId } from '../content/types';
import { V, glass, glow } from './palette';
import { Beacon, ModelTree, Spill, Sweep } from './Living';

// One procedural landmark per district, built in local coordinates around (0, 0), front towards +z.
// Cream stone, coral roofs, jade glass, warm gold: the valley at golden hour.

type Vec3 = [number, number, number];

function Window({ p, s }: { p: Vec3; s: Vec3 }) {
  return <Box p={p} s={s} m={glass('#BDEBF2', 0.7)} shadow={false} />;
}

function Source() {
  return (
    <>
      <Block p={[0, -2]} s={[5.4, 2.6, 3.4]} c={V.cream} />
      <Gable p={[0, -2]} w={5.8} d={3.8} h={1.5} base={2.6} c={V.roofCoral} />
      <Window p={[-1.5, 1.4, -0.28]} s={[1, 1, 0.06]} />
      <Window p={[1.5, 1.4, -0.28]} s={[1, 1, 0.06]} />
      {/* The spring: a basin with a glowing fountain of data */}
      <Cyl p={[0, 1.6]} rad={1.7} h={0.5} c={V.stone} />
      <Cyl p={[0, 1.6]} rad={1.35} h={0.1} base={0.5} m={glow(V.riverGlow, 0.7)} shadow={false} />
      <Cyl p={[0, 1.6]} rad={0.14} h={1.6} base={0.5} c={V.stoneDark} low />
      <mesh geometry={GEO.sphere} material={glow(V.mint, 1.6)} position={[0, 2.4, 1.6]} scale={0.36} raycast={noRaycast} />
      {/* Pump tower */}
      <Cyl p={[-3.4, -2.4]} rad={0.7} h={4} c={V.stone} />
      <Cone p={[-3.4, -2.4]} rad={1.0} h={1.1} c={V.roofJade} base={4} />
    </>
  );
}

function Sorting() {
  return (
    <>
      <Block p={[0, -2.2]} s={[8, 2.4, 2.6]} c={V.cream} />
      <Box p={[0, 2.6, -2.2]} s={[8.4, 0.3, 3]} c={V.roofJade} />
      <Window p={[0, 1.4, -0.88]} s={[6.4, 0.9, 0.06]} />
      {/* Sorting chutes feeding four bins */}
      {[-2.7, -0.9, 0.9, 2.7].map((x, i) => (
        <group key={x}>
          <Box p={[x, 1.3, 0.3]} s={[0.9, 0.12, 2]} c={V.stoneDark} r={[0.5, 0, 0]} />
          <Box p={[x, 0.45, 1.55]} s={[1.3, 0.9, 1.1]} c={[V.jade, V.coral, V.gold, V.jadeLite][i]} bevel={0.06} />
        </group>
      ))}
      <Box p={[0, 2.1, 0.3]} s={[7.4, 0.12, 0.5]} c={V.stoneDark} />
    </>
  );
}

function Lookout() {
  return (
    <>
      <Cyl p={[0, -1]} rad={4.4} h={1.1} c="#8FC9A5" />
      <Cyl p={[0, -1]} rad={3.2} h={1.1} base={1.1} c="#A3D8BC" />
      <Cyl p={[0, -1]} rad={1.9} h={1.9} base={2.2} c={V.cream} />
      <Dome p={[0, -1]} rad={2.0} c={V.roofCoral} base={4.1} squash={0.8} />
      <Box p={[1.3, 5.1, -1]} s={[2.4, 0.22, 0.28]} c={V.stoneDark} r={[0, 0, 0.5]} />
      <Window p={[0, 3, 0.9]} s={[0.8, 1, 0.06]} />
      {/* Winding steps up the hill */}
      {[0, 1, 2, 3].map((i) => (
        <Box key={i} p={[-2.6 + i * 0.1, 0.12 + i * 0.28, 2.4 - i * 0.8]} s={[1.4, 0.26, 0.7]} c={V.stone} />
      ))}
    </>
  );
}

function Forge() {
  return (
    <>
      <Block p={[0, -2.2]} s={[6.4, 3, 3.4]} c={V.stone} />
      <Gable p={[0, -2.2]} w={6.8} d={3.8} h={1.4} base={3} c={V.roofCoral} />
      <Cyl p={[2.2, -3]} rad={0.55} h={4.6} base={3} c={V.stoneDark} />
      <Box p={[0, 1.2, -0.46]} s={[2, 1.5, 0.08]} m={glow(V.coral, 1.5)} shadow={false} />
      <Box p={[0, 0.3, -0.46]} s={[2.4, 0.5, 0.1]} c={V.ink} />
      {/* Anvil, ingots and sparks */}
      <Box p={[2.1, 0.45, 1.3]} s={[1.2, 0.9, 0.7]} c={V.ink} bevel={0.06} />
      <Box p={[-2.3, 0.2, 1.2]} s={[0.9, 0.4, 0.5]} c={V.gold} bevel={0.05} />
      <Box p={[-2.1, 0.55, 1.2]} s={[0.9, 0.4, 0.5]} c={V.gold} bevel={0.05} />
      {[-0.6, 0.2, 0.9].map((x, i) => (
        <mesh key={x} geometry={GEO.sphere} material={glow(V.gold, 2)} position={[x, 1.8 + i * 0.4, 0.4]} scale={0.1} raycast={noRaycast} />
      ))}
    </>
  );
}

function Dam() {
  return (
    <>
      {/* The wall runs across the river, north to south */}
      <Block p={[0, 0]} s={[2.4, 3.2, 12.4]} c={V.stone} bevel={0.1} />
      <Box p={[0, 3.3, 0]} s={[2.9, 0.25, 12.8]} c={V.stoneDark} />
      {[-4.5, -1.5, 1.5, 4.5].map((z) => (
        <Box key={z} p={[0, 3.9, z]} s={[2.5, 1, 0.4]} c={V.stone} bevel={0.05} />
      ))}
      <Spill p={[1.5, 0.3, 0]} w={11} />
      {/* The gate lamp turns red when a leak is flagged */}
      <Cyl p={[0, 0]} rad={0.12} h={1.7} base={4.4} c={V.ink} low />
      <Beacon p={[0, 6.4, 0]} kind="leak" />
      {/* Control hut on the bank */}
      <Block p={[-3.4, 7]} s={[2.2, 1.8, 1.8]} c={V.cream} />
      <Gable p={[-3.4, 7]} w={2.6} d={2.2} h={0.9} base={1.8} c={V.roofCoral} />
    </>
  );
}

function Training() {
  return (
    <>
      <Cyl p={[0, -1.5]} rad={4.2} h={0.18} c="#8ED08F" low />
      <Cyl p={[0, -1.5]} rad={4.25} h={0.06} base={0.16} c={V.white} low shadow={false} />
      <Cyl p={[0, -1.5]} rad={3.9} h={0.2} c="#8ED08F" low shadow={false} />
      {/* Three hurdles and a goal */}
      {[-2.2, 0, 2.2].map((x, i) => (
        <group key={x}>
          {[-0.5, 0.5].map((dz) => (
            <Box key={dz} p={[x, 0.45, -1.5 + dz]} s={[0.1, 0.9, 0.1]} c={V.stoneDark} />
          ))}
          <Box p={[x, 0.85, -1.5]} s={[0.12, 0.14, 1.2]} c={[V.coral, V.gold, V.jade][i]} />
        </group>
      ))}
      <Box p={[0, 0.9, -4.6]} s={[3, 0.1, 0.1]} c={V.white} />
      {[-1.5, 1.5].map((x) => (
        <Box key={x} p={[x, 0.45, -4.6]} s={[0.1, 0.9, 0.1]} c={V.white} />
      ))}
      <Block p={[3.9, -3.2]} s={[1.8, 1.5, 1.6]} c={V.cream} />
      <Gable p={[3.9, -3.2]} w={2.1} d={1.9} h={0.7} base={1.5} c={V.roofJade} />
    </>
  );
}

function Arena() {
  const seats = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2);
  return (
    <>
      <Cyl p={[0, -4.2]} rad={3.5} h={0.14} c="#8ED08F" low />
      {/* Stands in a ring, with coral banners */}
      {seats.map((a, i) => (
        <group key={i} position={[Math.sin(a) * 3.9, 0, -4.2 + Math.cos(a) * 3.9]} rotation={[0, a, 0]}>
          <Box p={[0, 0.9, 0]} s={[2.5, 1.8, 1.1]} c={V.cream} bevel={0.06} />
          <Box p={[0, 1.95, -0.1]} s={[2.5, 0.3, 1.3]} c={i % 2 ? V.roofCoral : V.roofJade} />
        </group>
      ))}
      {/* Floodlights */}
      {[-4.4, 4.4].map((x) => (
        <group key={x}>
          <Cyl p={[x, -4.2]} rad={0.12} h={5} c={V.stoneDark} low />
          <Box p={[x, 5.2, -4.2]} s={[0.8, 0.5, 0.3]} m={glow(V.gold, 1.2)} shadow={false} />
        </group>
      ))}
      {/* The model, growing at centre field */}
      <ModelTree p={[0, 0.1, -4.2]} />
    </>
  );
}

function Balance() {
  return (
    <>
      <Block p={[0, -1.6]} s={[3.2, 0.6, 2.2]} c={V.stone} />
      <Cyl p={[0, -1.6]} rad={0.28} h={4.8} base={0.6} c={V.stoneDark} />
      <group position={[0, 5.4, -1.6]} rotation={[0, 0, 0.22]}>
        <Box p={[0, 0, 0]} s={[6.4, 0.26, 0.4]} c={V.gold} bevel={0.05} />
        {/* Heavy pan: one big coral stone (the rare defaults, weighted up) */}
        <Cyl p={[-3, 0]} rad={1.1} h={0.12} base={-2.2} c={V.stoneDark} />
        <Box p={[-3, -1.8, 0]} s={[0.9, 0.9, 0.9]} c={V.coral} bevel={0.15} />
        <Box p={[-3, -1, 0]} s={[0.04, 1.8, 0.04]} c={V.ink} />
        {/* Light pan: a heap of small jade pebbles */}
        <Cyl p={[3, 0]} rad={1.1} h={0.12} base={-2.2} c={V.stoneDark} />
        <Box p={[3, -1, 0]} s={[0.04, 1.8, 0.04]} c={V.ink} />
        {[-0.5, 0, 0.5].flatMap((x) => [-0.3, 0.3].map((z) => <mesh key={`${x}${z}`} geometry={GEO.ico} material={mat(V.jade)} position={[3 + x, -2, z]} scale={0.22} castShadow />))}
      </group>
    </>
  );
}

function Test() {
  return (
    <>
      <Cyl p={[0, -3.4]} rad={3.7} h={0.14} c="#6B6458" low />
      <Cyl p={[0, -3.4]} rad={2.1} h={0.18} c="#8ED08F" low shadow={false} />
      {/* Timing gantry over the start line */}
      {[-1, 1].map((s) => (
        <Box key={s} p={[s * 1.3, 1.3, -0.3]} s={[0.25, 2.6, 0.25]} c={V.stoneDark} />
      ))}
      <Box p={[0, 2.7, -0.3]} s={[3.1, 0.4, 0.35]} c={V.roofCoral} />
      <Box p={[0, 2.75, -0.1]} s={[2.4, 0.22, 0.06]} m={glow(V.mint, 1.4)} shadow={false} />
      {/* Stands and three toy cars */}
      <Block p={[0, -7.4]} s={[6, 1.4, 1.2]} c={V.cream} />
      <Box p={[0, 1.6, -7.4]} s={[6.2, 0.2, 1.6]} c={V.roofJade} />
      {[[-2.2, -3.2], [2.3, -4.6], [0.4, -6.6]].map(([x, z], i) => (
        <Box key={i} p={[x, 0.3, z]} s={[0.9, 0.35, 0.5]} c={[V.coral, V.gold, V.jade][i]} bevel={0.08} />
      ))}
    </>
  );
}

function Lighthouse() {
  return (
    <>
      <Cyl p={[0, -1.5]} rad={3.2} h={0.9} c="#A9AD9C" low />
      <Cyl p={[0, -1.5]} rad={1.3} h={7.2} base={0.9} c={V.white} />
      {[1.6, 3.8, 6].map((b) => (
        <Cyl key={b} p={[0, -1.5]} rad={1.33} h={0.8} base={b} c={V.roofCoral} />
      ))}
      <Cyl p={[0, -1.5]} rad={1.75} h={0.3} base={8.1} c={V.stoneDark} />
      <Cyl p={[0, -1.5]} rad={0.95} h={1.3} base={8.4} m={glow(V.gold, 1.6)} shadow={false} />
      <Cone p={[0, -1.5]} rad={1.3} h={1.1} base={9.7} c={V.roofCoral} />
      <group position={[0, 9, -1.5]}>
        <Sweep>
          <Box p={[3.8, 0, 0]} s={[7.4, 0.28, 0.9]} m={mat(V.gold, { opacity: 0.45, emissive: V.gold, ei: 0.9 })} shadow={false} />
        </Sweep>
      </group>
    </>
  );
}

function Harbour() {
  return (
    <>
      {/* A stone quay across the river mouth */}
      <Box p={[0, 0.25, 0]} s={[13, 0.5, 7.4]} c={V.stone} bevel={0.08} />
      <Box p={[0, 0.55, 0]} s={[13.1, 0.1, 7.5]} c={V.stoneDark} shadow={false} />
      {/* Cargo crane lifting the model */}
      {[-1.2, 1.2].map((z) => (
        <Box key={z} p={[3.2, 2.4, z]} s={[0.3, 4.4, 0.3]} c={V.roofCoral} />
      ))}
      <Box p={[3.2, 4.7, 0]} s={[0.5, 0.4, 3.6]} c={V.roofCoral} />
      <Box p={[3.2, 3.1, 0.8]} s={[0.04, 3, 0.04]} c={V.ink} />
      <Box p={[3.2, 1.5, 0.8]} s={[1.1, 0.9, 1.1]} m={glow(V.mint, 0.9)} bevel={0.08} />
      {/* Containers */}
      {[[-4.4, -1.8, V.jade], [-4.4, 0.4, V.coral], [-2.9, -1.8, V.gold], [-2.9, 0.4, V.jadeDeep]].map(([x, z, c], i) => (
        <Box key={i} p={[x as number, 1.1, z as number]} s={[1.2, 1.1, 1.8]} c={c as string} bevel={0.05} />
      ))}
      {/* The ship waiting downstream */}
      <Box p={[9.2, 0.7, 0.4]} s={[7.5, 1.3, 2.6]} c={V.cream} bevel={0.2} />
      <Box p={[9.2, 1.4, 0.4]} s={[7.55, 0.12, 2.65]} c={V.roofCoral} shadow={false} />
      <Box p={[7.6, 2.1, 0.4]} s={[1.8, 1.4, 1.8]} c={V.white} bevel={0.1} />
      <Box p={[10.4, 1.9, 0.4]} s={[1.6, 0.8, 1.9]} c={V.jade} bevel={0.1} />
    </>
  );
}

function Weather() {
  return (
    <>
      <Cyl p={[0, -2]} rad={3.6} h={0.9} c="#9ACDA6" />
      <Cyl p={[0, -2]} rad={0.2} h={9} base={0.9} c={V.stoneDark} low />
      <Cyl p={[0, -2]} rad={0.7} h={0.3} base={5} c={V.stone} low />
      {/* Anemometer cups spinning on the mast */}
      <group position={[0, 10.2, -2]}>
        <Sweep>
          {[0, 1, 2].map((i) => (
            <mesh key={i} geometry={GEO.sphere} material={mat(V.coral)} position={[Math.cos((i * Math.PI * 2) / 3) * 0.9, 0, Math.sin((i * Math.PI * 2) / 3) * 0.9]} scale={0.3} castShadow />
          ))}
        </Sweep>
      </group>
      <Beacon p={[0, 11.1, -2]} kind="psi" />
      {/* Instrument shed and rain gauge */}
      <Block p={[-2.4, -0.4]} s={[2.4, 1.8, 1.8]} c={V.cream} />
      <Gable p={[-2.4, -0.4]} w={2.8} d={2.2} h={0.9} base={1.8} c={V.roofJade} />
      <Cyl p={[2.4, 0.2]} rad={0.35} h={0.9} c={V.white} />
    </>
  );
}

export const LANDMARKS: Record<DistrictId, { node: () => ReactNode; top: number }> = {
  source: { node: Source, top: 6 },
  sorting: { node: Sorting, top: 4.6 },
  lookout: { node: Lookout, top: 7.4 },
  forge: { node: Forge, top: 8 },
  dam: { node: Dam, top: 6.6 },
  training: { node: Training, top: 4.4 },
  arena: { node: Arena, top: 9 },
  balance: { node: Balance, top: 7.6 },
  test: { node: Test, top: 5.4 },
  lighthouse: { node: Lighthouse, top: 11.8 },
  harbour: { node: Harbour, top: 6.6 },
  weather: { node: Weather, top: 12.6 },
};
