'use client';

import type { ReactNode } from 'react';
import { Block, Box, Cone, Cyl, Dome, Gable, GEO, GLOW, mat, noRaycast } from '../../engine/three/prims';
import type { DistrictId } from '../content/types';
import { N, glass, neon } from './palette';
import { PowerCore, QcLamps, Radar } from './Living';

// One procedural landmark per district, built in local coordinates around (0, 0).
// Indigo stone, neon edges, glowing amber windows (the shared night-glow material).

const win = GLOW.window;

function Band({ p, s }: { p: [number, number, number]; s: [number, number, number] }) {
  return <Box p={p} s={s} m={win} shadow={false} />;
}

function Neon({ p, s, c, ei }: { p: [number, number, number]; s: [number, number, number]; c: string; ei?: number }) {
  return <Box p={p} s={s} m={neon(c, ei)} shadow={false} />;
}

function Ring({ y, rad, c }: { y: number; rad: number; c: string }) {
  return <mesh geometry={GEO.torus} material={neon(c)} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[rad, rad, 5]} raycast={noRaycast} />;
}

function Power() {
  return (
    <>
      <Cyl p={[0, 0]} rad={3.4} h={0.8} c={N.base} />
      <Cyl p={[0, 0]} rad={2.3} h={2} base={0.8} c={N.wall} />
      <PowerCore p={[0, 2.8, 0]} rad={1.35} h={5.4} />
      <Ring y={4} rad={1.9} c={N.violet} />
      <Ring y={6} rad={1.9} c={N.cyan} />
      <Cyl p={[0, 0]} rad={1.7} h={0.5} base={8.2} c={N.metal} />
      <Cone p={[0, 0]} rad={1.2} h={1.4} base={8.7} c={N.violet} />
      {[-3.6, 3.6].map((x) => (
        <group key={x}>
          <Block p={[x, 1.6]} s={[1.2, 3.4, 1.2]} c={N.wall} bevel={0.08} />
          <Neon p={[x, 3.5, 2.22]} s={[0.7, 0.12, 0.05]} c={N.cyan} />
          <Band p={[x, 1.8, 2.22]} s={[0.5, 1.4, 0.05]} />
        </group>
      ))}
      <Block p={[0, 3.9]} s={[7.8, 0.12, 0.6]} c={N.metal} bevel={0.02} />
    </>
  );
}

function Library() {
  return (
    <>
      <Block p={[0, 0.4]} s={[9.4, 3, 5]} c={N.wall} />
      <Gable p={[0, 0.4]} w={9.8} d={5.4} h={1.6} base={3} c={N.base} />
      {[-3.4, -1.7, 0, 1.7, 3.4].map((x) => (
        <Box key={x} p={[x, 1.6, 2.94]} s={[0.9, 1.5, 0.06]} m={win} shadow={false} />
      ))}
      <Neon p={[0, 3.2, 2.95]} s={[9.2, 0.1, 0.05]} c={N.amber} />
      {/* The index tower: a tall, narrow card catalogue */}
      <Block p={[-4.6, -1.8]} s={[2.2, 6.4, 2.2]} c={N.wallLite} />
      <Band p={[-4.6, 4.2, -0.68]} s={[1.5, 3.2, 0.06]} />
      <Neon p={[-4.6, 6.5, -1.8]} s={[2.3, 0.14, 2.3]} c={N.cyan} />
      {/* Reading lamps in the yard */}
      {[-2.6, 0, 2.6].map((x) => (
        <group key={x}>
          <Cyl p={[x, 4.2]} rad={0.5} h={0.4} c={N.metal} />
          <mesh geometry={GEO.sphere} material={neon(N.amber, 2.4)} position={[x, 1.5, 4.2]} scale={0.22} raycast={noRaycast} />
          <Cyl p={[x, 4.2]} rad={0.05} h={1.2} base={0.3} c={N.metal} low shadow={false} />
        </group>
      ))}
    </>
  );
}

function Drafting() {
  return (
    <>
      <Block p={[0, -1.6]} s={[7.6, 3.2, 3.6]} c={N.wall} />
      <Box p={[0, 3.4, -1.6]} s={[7.8, 0.3, 3.8]} c={N.base} />
      {/* Skylight over the drafting tables */}
      <Box p={[0, 3.7, -1.6]} s={[5.6, 0.18, 2.4]} m={glass('#7FD8FF', 0.55)} shadow={false} />
      <Band p={[0, 1.5, 0.22]} s={[6.2, 1.2, 0.06]} />
      <Neon p={[0, 3.1, 0.24]} s={[7.4, 0.1, 0.05]} c={N.cyan} />
      {/* Blueprint tables */}
      {[-2.4, -0.8, 0.8, 2.4].map((x) => (
        <group key={x}>
          <Box p={[x, 0.45, 3.1]} s={[1.5, 0.9, 1.2]} c={N.base} bevel={0.05} />
          <Neon p={[x, 0.93, 3.1]} s={[1.3, 0.04, 1]} c={N.cyan} ei={0.9} />
        </group>
      ))}
      <Cyl p={[-3.9, -2.8]} rad={0.14} h={3.4} base={3.4} c={N.metal} low />
    </>
  );
}

function Workshop() {
  return (
    <>
      {/* Hall at the back; the benches stand in the yard in front of it */}
      <Block p={[0, -5.5]} s={[14, 3.6, 3]} c={N.wall} />
      {[-4.7, 0, 4.7].map((x) => (
        <Gable key={x} p={[x, -5.5]} w={4.6} d={3.2} h={1.5} base={3.6} c={N.base} />
      ))}
      <Band p={[0, 1.6, -3.94]} s={[12.4, 1.2, 0.06]} />
      <Neon p={[0, 3.5, -3.94]} s={[13.6, 0.12, 0.05]} c={N.amber} />
      {[-5.6, 5.6].map((x) => (
        <Cyl key={x} p={[x, -6.2]} rad={0.45} h={3.2} base={4} c={N.metal} />
      ))}
      <Neon p={[0, 7.4, -5.5]} s={[3.6, 0.7, 0.1]} c={N.magenta} />
      {/* Four benches */}
      {[-4.5, -1.5, 1.5, 4.5].map((x) => (
        <group key={x}>
          <Box p={[x, 0.45, -1.2]} s={[2, 0.9, 1.2]} c={N.base} bevel={0.05} />
          <Neon p={[x, 0.93, -1.2]} s={[1.8, 0.04, 1]} c={N.violet} ei={0.8} />
        </group>
      ))}
      {/* Gantry crane over the yard */}
      {[-7, 7].map((x) => (
        <Box key={x} p={[x, 2.2, -3.2]} s={[0.3, 4.4, 0.3]} c={N.metal} />
      ))}
      <Box p={[0, 4.5, -3.2]} s={[14.4, 0.3, 0.4]} c={N.metal} />
    </>
  );
}

function Ports() {
  const colours = [N.cyan, N.violet, N.magenta, N.amber, N.mint, N.cyan];
  return (
    <>
      <Block p={[0, -1.5]} s={[8.4, 4.6, 1.4]} c={N.wall} />
      {/* The patch panel: a wall of sockets */}
      {[0, 1, 2].map((r) =>
        colours.map((c, i) => <Neon key={`${r}${i}`} p={[-3.3 + i * 1.32, 1.2 + r * 1.1, -0.74]} s={[0.7, 0.5, 0.06]} c={c} ei={1.4} />),
      )}
      {/* Arch and cables */}
      {[-4.7, 4.7].map((x) => (
        <Box key={x} p={[x, 1.6, 1.4]} s={[0.4, 3.2, 0.4]} c={N.metal} />
      ))}
      <Box p={[0, 3.3, 1.4]} s={[9.8, 0.4, 0.5]} c={N.metal} />
      <Neon p={[0, 3.55, 1.65]} s={[9.4, 0.08, 0.05]} c={N.cyan} />
      {colours.slice(0, 4).map((c, i) => (
        <Box key={i} p={[-3 + i * 2, 1.7, 1.4]} s={[0.1, 3.2, 0.1]} c={c} shadow={false} />
      ))}
    </>
  );
}

function Guild() {
  return (
    <>
      <Block p={[0, 0]} s={[7, 3.2, 4.6]} c={N.wall} />
      <Gable p={[0, 0]} w={7.4} d={5} h={2} base={3.2} c={N.base} />
      {/* Recipe cards racked on the facade */}
      {[-2.4, -0.8, 0.8, 2.4].map((x, i) => (
        <Box key={x} p={[x, 1.7, 2.34]} s={[1, 1.5, 0.06]} m={neon([N.violet, N.cyan, N.magenta, N.amber][i], 0.9)} shadow={false} />
      ))}
      <Box p={[0, 0.5, 2.34]} s={[1.6, 1, 0.06]} c={N.dark} shadow={false} />
      {/* Banner */}
      <Cyl p={[3.9, 2.4]} rad={0.07} h={5} c={N.metal} low shadow={false} />
      <Neon p={[4.5, 4.4, 2.4]} s={[1.2, 1.6, 0.05]} c={N.violet} />
    </>
  );
}

function Archive() {
  return (
    <>
      <Block p={[0, 0]} s={[8, 2.6, 5]} c={N.wall} />
      {/* Barrel-vaulted roof */}
      <mesh geometry={GEO.cyl} material={mat(N.base)} position={[0, 2.6, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1.9, 8.2, 1.9]} castShadow receiveShadow />
      {/* Drawers of memory */}
      {[0, 1].map((r) =>
        [-2.6, -1.3, 0, 1.3, 2.6].map((x, i) => <Neon key={`${r}${x}`} p={[x, 0.7 + r * 0.9, 2.54]} s={[1, 0.6, 0.06]} c={i % 2 ? N.cyan : N.violet} ei={0.7} />),
      )}
      <Neon p={[0, 3.6, 2.2]} s={[2.4, 0.1, 0.05]} c={N.cyan} />
    </>
  );
}

function QcLab() {
  return (
    <>
      {/* The glass lab, with the check gate in front */}
      <Block p={[0, -2.2]} s={[9, 3.8, 4.4]} c={N.base} />
      <Box p={[0, 2.0, 0.01]} s={[8.2, 2.6, 0.08]} m={glass('#7FD8FF', 0.4)} shadow={false} />
      <Box p={[0, 4, -2.2]} s={[9.2, 0.3, 4.6]} c={N.wall} />
      <Neon p={[0, 3.7, 0.08]} s={[8.6, 0.1, 0.05]} c={N.mint} />
      {/* Gate frame with pass / reject lamps */}
      {[-3.2, 3.2].map((x) => (
        <Box key={x} p={[x, 1.5, 2.6]} s={[0.4, 3, 0.4]} c={N.metal} />
      ))}
      <Box p={[0, 3.1, 2.6]} s={[6.8, 0.5, 0.5]} c={N.metal} />
      <QcLamps p={[0, 3.1, 2.9]} />
      {/* The two check benches */}
      {[-2.2, 2.2].map((x) => (
        <group key={x}>
          <Box p={[x, 0.5, 2.6]} s={[1.8, 1, 1.4]} c={N.base} bevel={0.05} />
          <Neon p={[x, 1.03, 2.6]} s={[1.6, 0.04, 1.2]} c={N.mint} ei={0.8} />
        </group>
      ))}
    </>
  );
}

function Gatehouse() {
  return (
    <>
      {[-3.2, 3.2].map((x) => (
        <group key={x}>
          <Block p={[x, 0]} s={[2.2, 5, 2.2]} c={N.wall} />
          <Box p={[x, 5.2, 0]} s={[2.6, 0.4, 2.6]} c={N.base} />
          <Band p={[x, 3.5, 1.12]} s={[0.6, 1, 0.06]} />
        </group>
      ))}
      <Block p={[0, 0]} s={[4.2, 1.6, 1.8]} base={3.4} c={N.base} />
      <Neon p={[0, 4.3, 0.96]} s={[3.4, 0.5, 0.05]} c={N.red} ei={1.2} />
      {/* Boom barrier across the street */}
      <Box p={[0, 0.5, 2.8]} s={[0.5, 1, 0.5]} c={N.dark} />
      <Box p={[1.8, 1.1, 2.8]} s={[3.8, 0.18, 0.18]} m={neon(N.amber, 1.4)} shadow={false} />
      <Cyl p={[-3.2, 3.1]} rad={0.1} h={1.4} c={N.red} low shadow={false} />
    </>
  );
}

function Dock() {
  return (
    <>
      {/* Quay extending into the harbour */}
      <Box p={[4.5, 0.2, 2.5]} s={[10, 0.8, 7]} c={N.wall} bevel={0.1} />
      <Neon p={[9.4, 0.62, 2.5]} s={[0.12, 0.1, 6.8]} c={N.cyan} />
      {[-0.5, 3, 6].map((z) => (
        <Cyl key={z} p={[9, z + 1]} rad={0.2} h={0.5} base={0.6} c={N.metal} low />
      ))}
      {/* Warehouse */}
      <Block p={[-1.5, -2.5]} s={[6, 3, 4]} c={N.wall} />
      <Gable p={[-1.5, -2.5]} w={6.4} d={4.4} h={1.2} base={3} c={N.base} />
      <Band p={[-1.5, 1.6, -0.48]} s={[4.6, 0.9, 0.06]} />
      {/* Crane */}
      {[3.6, 6.4].map((x) => (
        <group key={x}>
          <Box p={[x, 3.6, -0.5]} s={[0.35, 6.4, 0.35]} c={N.metal} />
          <Box p={[x, 3.6, 5.5]} s={[0.35, 6.4, 0.35]} c={N.metal} />
        </group>
      ))}
      <Box p={[5, 6.9, 2.5]} s={[3.6, 0.45, 8]} c={N.metal} />
      <Neon p={[5, 7.22, 2.5]} s={[3.2, 0.08, 7.6]} c={N.amber} />
      <Box p={[5, 5.7, 2.5]} s={[0.4, 1.8, 0.4]} c={N.dark} />
      <Box p={[5, 4.6, 2.5]} s={[1.4, 0.8, 1.4]} m={neon(N.cyan, 0.9)} shadow={false} />
    </>
  );
}

function Tower() {
  return (
    <>
      <Block p={[0, 0]} s={[3.4, 1, 3.4]} c={N.base} />
      <Cyl p={[0, 0]} rad={1.2} h={9} base={1} c={N.wall} />
      <Band p={[0, 6, 1.2]} s={[0.4, 3.2, 0.06]} />
      <Cyl p={[0, 0]} rad={2.1} h={0.4} base={10} c={N.metal} />
      <Cyl p={[0, 0]} rad={1.5} h={1.4} base={10.4} c={N.base} />
      <Band p={[0, 11, 1.52]} s={[1.6, 0.6, 0.06]} />
      <Ring y={10.2} rad={2.1} c={N.cyan} />
      <Cyl p={[0, 0]} rad={0.08} h={2.4} base={11.8} c={N.metal} low shadow={false} />
      <mesh geometry={GEO.sphere} material={neon(N.red, 2.4)} position={[0, 14.4, 0]} scale={0.24} raycast={noRaycast} />
      <Radar>
        <Box p={[1.1, 12.1, 0]} s={[2.2, 0.12, 0.7]} c={N.metal} />
        <Dome p={[2.1, 0.6]} rad={0.5} c={N.white} base={11.9} squash={0.6} />
        <Box p={[2.15, 12.35, 0]} s={[0.08, 0.5, 0.7]} m={neon(N.mint, 1.4)} shadow={false} />
      </Radar>
    </>
  );
}

function Studio() {
  return (
    <>
      {/* A loft on stilts, warm light in a cold night */}
      {[-3, 3].flatMap((x) => [-2, 2].map((z) => <Cyl key={`${x}${z}`} p={[x, z]} rad={0.25} h={2.4} c={N.metal} low />))}
      <Box p={[0, 2.6, 0]} s={[8.4, 0.3, 5.4]} c={N.base} bevel={0.06} />
      <Block p={[0, 0]} s={[7.6, 3, 4.6]} base={2.75} c={N.wall} />
      <Box p={[0, 4.2, 2.34]} s={[6.4, 1.8, 0.08]} m={mat('#FFD79A', { emissive: '#FFB84D', ei: 1.1 })} shadow={false} />
      <Box p={[0, 5.9, 0]} s={[8.2, 0.3, 5.2]} c={N.base} />
      <Neon p={[0, 5.7, 2.6]} s={[8, 0.1, 0.06]} c={N.violet} />
      <Box p={[0, 3.4, 3.6]} s={[2.2, 0.15, 1.2]} c={N.metal} />
      <Neon p={[0, 3.6, 3.6]} s={[0.9, 0.5, 0.05]} c={N.cyan} ei={1.4} />
      {/* Stairs down to the foundry */}
      {[0, 1, 2, 3, 4].map((i) => (
        <Box key={i} p={[4.9, 0.25 + i * 0.5, 1.6 - i * 0.7]} s={[1.2, 0.5, 0.7]} c={N.wallLite} />
      ))}
    </>
  );
}

export const LANDMARKS: Record<DistrictId, { node: () => ReactNode; top: number }> = {
  power: { node: Power, top: 10.6 },
  library: { node: Library, top: 8 },
  drafting: { node: Drafting, top: 5 },
  workshop: { node: Workshop, top: 8.8 },
  ports: { node: Ports, top: 5.8 },
  guild: { node: Guild, top: 6.6 },
  archive: { node: Archive, top: 5.2 },
  qclab: { node: QcLab, top: 5.8 },
  gatehouse: { node: Gatehouse, top: 7 },
  dock: { node: Dock, top: 9.2 },
  tower: { node: Tower, top: 15.4 },
  studio: { node: Studio, top: 7.8 },
};

