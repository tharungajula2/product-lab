'use client';

import type { ReactNode } from 'react';
import * as THREE from 'three';
import { Block, Box, Cyl, Dome, Gable, GEO, GLOW, mat, noRaycast, type Vec } from '../../engine/three/prims';
import type { DistrictId } from '../content/types';
import { N, glass, glow, neon } from './palette';
import { PowerCore, QcLamps, Radar } from './Living';

// One procedural landmark per district, built in local coordinates around (0, 0); fronts face +z
// and +x (towards the default camera). Daylight: white and warm-grey buildings, indigo roofs and
// signage, real glow kept for the Power core and the QC scan. Each has its own silhouette at a scale that reads from the
// default view: cooling tower, colonnade, glass studio, factory hall, cranes, banners, drawer stack,
// dome and scanner arch, gate and booth, gantry and ship, beacon tower, the warm studio.

const win = GLOW.window;

function Band({ p, s }: { p: Vec; s: Vec }) {
  return <Box p={p} s={s} m={win} shadow={false} />;
}

function Neon({ p, s, c, ei, r }: { p: Vec; s: Vec; c: string; ei?: number; r?: Vec }) {
  return <Box p={p} s={s} m={neon(c, ei)} r={r} shadow={false} />;
}

function Ring({ y, rad, c, ei, lit }: { y: number; rad: number; c: string; ei?: number; lit?: boolean }) {
  return <mesh geometry={GEO.torus} material={lit ? glow(c, ei) : neon(c, ei)} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[rad, rad, 5]} raycast={noRaycast} />;
}

/** Hyperboloid cooling tower shell (open at the top). */
const towerShell = (() => {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    const y = t * 9.5;
    const r = 2.25 + 1.35 * Math.pow((t - 0.68) / 0.68, 2) * (t < 0.68 ? 1 : 0.35);
    pts.push(new THREE.Vector2(r, y));
  }
  const g = new THREE.LatheGeometry(pts, 24);
  return g;
})();
const shellMat = new THREE.MeshLambertMaterial({ color: '#EDEAE4', flatShading: true, side: THREE.DoubleSide });

/** Half a torus standing upright: an arch spanning x, open to the ground. */
const archGeo = new THREE.TorusGeometry(1, 0.12, 8, 24, Math.PI);

function Power() {
  return (
    <>
      <Cyl p={[0, 0]} rad={4.2} h={0.5} c={N.base} />
      <mesh geometry={towerShell} material={shellMat} position={[-1, 0.5, -1]} castShadow receiveShadow />
      {/* The core burns inside the throat; its glow spills over the rim */}
      <PowerCore p={[-1, 8.2, -1]} rad={2.05} h={1.5} />
      <group position={[-1, 0, -1]}>
        <Ring y={10.05} rad={2.62} c={N.violet} ei={2.2} lit />
        <Ring y={1.3} rad={3.45} c={N.cyan} ei={1.4} />
      </group>
      {/* Turbine hall and pylons */}
      <Block p={[3.4, 2.9]} s={[2.8, 2.6, 2.4]} base={0.5} c={N.wall} />
      <Band p={[3.4, 1.8, 4.12]} s={[2.2, 0.7, 0.06]} />
      <Neon p={[3.4, 3.05, 4.13]} s={[2.6, 0.12, 0.05]} c={N.violet} />
      {[[4.1, -2.6], [4.4, 0.4]].map(([x, z]) => (
        <group key={x}>
          <Cyl p={[x, z]} rad={0.12} h={5.6} c={N.metal} low />
          <Box p={[x, 5.3, z]} s={[1.6, 0.12, 0.12]} c={N.metal} />
          <mesh geometry={GEO.sphere} material={neon(N.cyan, 2)} position={[x, 5.7, z]} scale={0.18} raycast={noRaycast} />
        </group>
      ))}
    </>
  );
}

function Library() {
  const cols = [-4, -2.4, -0.8, 0.8, 2.4, 4];
  return (
    <>
      {/* Podium with steps */}
      <Block p={[0, 0]} s={[11, 0.5, 8]} c={N.concrete} bevel={0.06} />
      <Block p={[0, 3.6]} s={[9, 0.4, 1]} base={0.5} c={N.concrete} bevel={0.04} />
      {/* Hall behind the colonnade; its stacks glow through */}
      <Block p={[0, -1]} s={[9.6, 5, 5]} base={0.5} c={N.base} />
      {[0, 1, 2].map((r) => (
        <Band key={r} p={[0, 1.4 + r * 1.3, 1.52]} s={[8.2, 0.7, 0.06]} />
      ))}
      {[-3, -1, 1, 3].map((x) => (
        <Box key={x} p={[x, 2.7, 1.56]} s={[0.12, 4, 0.06]} c={N.dark} shadow={false} />
      ))}
      {/* Colonnade and pediment */}
      {cols.map((x) => (
        <Cyl key={x} p={[x, 2.6]} rad={0.34} h={4.6} base={0.5} c={N.white} />
      ))}
      <Box p={[0, 5.3, 1]} s={[10, 0.5, 4.4]} c={N.wallLite} bevel={0.05} />
      <Gable p={[0, 1]} w={10.4} d={4.6} h={1.7} base={5.55} c={N.wallLite} />
      <Neon p={[0, 5.3, 3.24]} s={[9.6, 0.1, 0.05]} c={N.amber} />
    </>
  );
}

function Drafting() {
  return (
    <>
      <Block p={[0, -1]} s={[8.4, 0.4, 6.4]} c={N.concrete} bevel={0.05} />
      {/* The glass studio, framed */}
      <Box p={[0, 2.3, -1]} s={[8, 3.8, 6]} m={glass('#8FE6FF', 0.28)} shadow={false} />
      {[-4, 4].flatMap((x) => [-4, 2].map((z) => <Box key={`${x}${z}`} p={[x, 2.3, z]} s={[0.2, 3.8, 0.2]} c={N.metal} />))}
      {/* Sloped skylight roof */}
      <Box p={[0, 4.6, -1]} s={[8.4, 0.25, 6.6]} r={[0.18, 0, 0]} c={N.roof} />
      <Neon p={[0, 4.15, 2.1]} s={[8.2, 0.1, 0.06]} c={N.cyan} />
      {/* Drafting tables inside, tilted, lit cyan */}
      {[-2.6, 0, 2.6].flatMap((x) =>
        [-2.4, 0.2].map((z) => (
          <group key={`${x}${z}`}>
            <Box p={[x, 0.9, z]} s={[0.12, 1, 0.12]} c={N.metal} shadow={false} />
            <Box p={[x, 1.45, z]} s={[1.9, 0.08, 1.3]} r={[-0.4, 0, 0]} m={neon(N.cyan, 0.9)} shadow={false} />
          </group>
        )),
      )}
      {/* Blueprint tables in the forecourt, where new tasks wait */}
      {[-2.4, -0.8, 0.8, 2.4].map((x) => (
        <Box key={x} p={[x, 0.3, 3.4]} s={[1.4, 0.6, 1]} c={N.base} bevel={0.05} />
      ))}
    </>
  );
}

function Workshop() {
  return (
    <>
      <Block p={[0, -5.4]} s={[15, 0.4, 7]} c={N.concrete} bevel={0.05} />
      {/* Big factory hall with a saw-tooth roof */}
      <Block p={[0, -6]} s={[13.6, 4.6, 5]} base={0.4} c={N.wall} />
      {[-5.1, -1.7, 1.7, 5.1].map((x) => (
        <group key={x}>
          <Box p={[x, 6, -6]} s={[3.3, 0.25, 5]} r={[0, 0, 0.5]} c={N.roof} />
          <Box p={[x + 1.05, 5.7, -6]} s={[0.12, 1.1, 4.8]} m={win} shadow={false} />
        </group>
      ))}
      <Band p={[0, 2.6, -3.48]} s={[12.4, 1.2, 0.06]} />
      <Neon p={[0, 4.6, -3.47]} s={[13.4, 0.14, 0.05]} c={N.amber} />
      {/* The conveyor runs right through the hall */}
      <Box p={[0, 0.85, -6]} s={[15.4, 0.3, 1.5]} c={N.dark} />
      <Neon p={[0, 1.02, -6]} s={[15.4, 0.04, 1.2]} c={N.violet} ei={1.1} />
      {[-7.5, 7.5].map((x) => (
        <Box key={x} p={[x, 0.5, -6]} s={[0.3, 0.7, 1.6]} c={N.metal} />
      ))}
      {/* Chimneys and sign */}
      {[-5.6, 5.6].map((x) => (
        <group key={x}>
          <Cyl p={[x, -7.6]} rad={0.5} h={4.2} base={5} c={N.metal} />
          <Ring y={9.0} rad={0.55} c={N.magenta} />
        </group>
      ))}
      <Neon p={[0, 7.4, -3.6]} s={[4.6, 0.9, 0.12]} c={N.magenta} ei={1.5} />
      {/* Four benches in the yard */}
      {[-4.5, -1.5, 1.5, 4.5].map((x) => (
        <group key={x}>
          <Box p={[x, 0.45, -1.2]} s={[2, 0.9, 1.2]} c={N.base} bevel={0.05} />
          <Neon p={[x, 0.93, -1.2]} s={[1.8, 0.04, 1]} c={N.violet} ei={0.8} />
        </group>
      ))}
    </>
  );
}

/** A ship-to-shore crane: legs, a boom pointing +z, a lit cab. */
function Crane({ x, c }: { x: number; c: string }) {
  return (
    <group position={[x, 0, 0]}>
      {[-0.8, 0.8].flatMap((dx) => [-1.6, 1.2].map((z) => <Box key={`${dx}${z}`} p={[dx, 3, z]} s={[0.25, 6, 0.25]} c={N.metal} />))}
      <Box p={[0, 6.1, -0.2]} s={[2, 0.4, 3.2]} c={N.metal} />
      <Box p={[0, 6.6, 1.6]} s={[0.5, 0.35, 8]} c={c} />
      <Box p={[0, 7.6, -0.6]} s={[0.25, 2.2, 0.25]} c={N.metal} />
      <Box p={[0, 5.5, 0.6]} s={[1, 0.8, 1]} m={win} />
      <mesh geometry={GEO.sphere} material={neon(N.red, 2.2)} position={[0, 8.8, -0.6]} scale={0.16} raycast={noRaycast} />
    </group>
  );
}

function Ports() {
  return (
    <>
      {/* A slip of harbour water with a row of cranes over it */}
      <Block p={[0, 0]} s={[10.6, 0.4, 9]} c={N.concrete} bevel={0.05} />
      <Box p={[0, 0.42, 2.6]} s={[9.6, 0.06, 3]} m={mat(N.water, { emissive: '#0d2a66', ei: 0.7 })} shadow={false} />
      <Crane x={-3.4} c={N.cyan} />
      <Crane x={0} c={N.magenta} />
      <Crane x={3.4} c={N.amber} />
      {/* The socket wall on the north edge: where the robots plug in */}
      <Block p={[0, -3.6]} s={[9.6, 2.2, 0.8]} c={N.wall} base={0.4} />
      {[N.cyan, N.violet, N.magenta, N.amber, N.mint, N.cyan].map((c, i) => (
        <Neon key={i} p={[-3.6 + i * 1.44, 1.6, -3.18]} s={[0.8, 0.6, 0.05]} c={c} ei={1.4} />
      ))}
    </>
  );
}

function Guild() {
  const banners = [N.violet, N.cyan, N.magenta, N.amber];
  return (
    <>
      <Block p={[0, 0]} s={[9, 0.4, 8]} c={N.concrete} bevel={0.05} />
      <Block p={[0, -0.8]} s={[7.4, 3.6, 4.8]} base={0.4} c={N.wall} />
      <Gable p={[0, -0.8]} w={7.8} d={5.2} h={3} base={4} c={N.roof} />
      {/* Corner turret */}
      <Cyl p={[-3.4, 1.2]} rad={1} h={6.2} base={0.4} c={N.wallLite} />
      <mesh geometry={GEO.cone} material={mat(N.roof)} position={[-3.4, 7.6, 1.2]} scale={[1.25, 2.2, 1.25]} castShadow />
      <Band p={[-3.4, 4.6, 2.18]} s={[0.5, 0.9, 0.06]} />
      {/* Arched door and windows */}
      <Box p={[0.8, 1.3, 1.64]} s={[1.4, 1.8, 0.06]} m={neon(N.amber, 0.9)} shadow={false} />
      <Band p={[2.7, 2.6, 1.64]} s={[1.2, 0.9, 0.06]} />
      {/* Banners on the front */}
      {banners.map((c, i) => (
        <group key={i}>
          <Box p={[-1.6 + i * 1.6, 5.3, 2.6]} s={[0.08, 4.2, 0.08]} c={N.metal} shadow={false} />
          <Neon p={[-1.6 + i * 1.6 + 0.4, 5.2, 2.6]} s={[0.75, 1.9, 0.05]} c={c} ei={1.1} />
        </group>
      ))}
    </>
  );
}

function Archive() {
  return (
    <>
      <Block p={[0, 0]} s={[8.6, 0.4, 8.6]} c={N.concrete} bevel={0.05} />
      {/* A tall archive, its fronts made of lit drawers */}
      <Block p={[0, -0.5]} s={[6, 10.4, 5.6]} base={0.4} c={N.wall} />
      {Array.from({ length: 7 }, (_, r) =>
        [-2.1, -0.7, 0.7, 2.1].map((x, i) => (
          <Neon key={`f${r}${i}`} p={[x, 1.4 + r * 1.32, 2.34]} s={[1.1, 0.8, 0.06]} c={(r + i) % 3 === 0 ? N.cyan : N.violet} ei={(r * 7 + i * 3) % 5 === 0 ? 0.35 : 0.9} />
        )),
      )}
      {Array.from({ length: 7 }, (_, r) =>
        [-2.3, -0.9, 0.5].map((z, i) => (
          <Neon key={`s${r}${i}`} p={[3.04, 1.4 + r * 1.32, z]} s={[0.06, 0.8, 1.1]} c={(r + i) % 3 === 1 ? N.cyan : N.violet} ei={(r * 5 + i) % 4 === 0 ? 0.35 : 0.85} />
        )),
      )}
      <Box p={[0, 11.05, -0.5]} s={[6.6, 0.5, 6.2]} c={N.wallLite} bevel={0.06} />
      <Neon p={[0, 11.35, 2.62]} s={[6.4, 0.1, 0.06]} c={N.cyan} />
    </>
  );
}

function QcLab() {
  return (
    <>
      <Block p={[0, -1.5]} s={[11, 0.4, 9]} c={N.concrete} bevel={0.05} />
      {/* Glass dome on a lit drum */}
      <Cyl p={[0, -2.2]} rad={4} h={1.4} base={0.4} c={N.wall} />
      <Ring y={1.85} rad={4.02} c={N.mint} ei={1.6} lit />
      <mesh geometry={GEO.dome} material={glass('#9BFFD8', 0.32)} position={[0, 1.8, -2.2]} scale={[3.85, 3.6, 3.85]} />
      <mesh geometry={GEO.dome} position={[0, 1.8, -2.2]} scale={[3.95, 3.7, 3.95]} raycast={noRaycast}>
        <meshLambertMaterial color={N.metal} wireframe />
      </mesh>
      <Cyl p={[0, -2.2]} rad={1.1} h={1.6} base={1.8} m={neon(N.mint, 0.8)} shadow={false} />
      {/* The scanner arch straddles the Build Line */}
      <group position={[0, 0, 6.5]} rotation={[0, Math.PI / 2, 0]}>
        <mesh geometry={archGeo} material={mat(N.metal)} scale={[3.2, 3.6, 3]} castShadow />
        <mesh geometry={archGeo} material={glow(N.mint, 1.4)} scale={[3.2, 3.6, 1.2]} position={[0, 0, 0.32]} raycast={noRaycast} />
      </group>
      <QcLamps p={[0, 4.3, 6.5]} />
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
      <Block p={[0, 0]} s={[10, 0.4, 7]} c={N.concrete} bevel={0.05} />
      {/* The gate: two pylons and a lintel */}
      {[-3.4, 3.4].map((x) => (
        <group key={x}>
          <Block p={[x, -0.6]} s={[1.8, 6.4, 1.8]} base={0.4} c={N.wall} />
          {[1.6, 3.2, 4.8].map((y) => (
            <Neon key={y} p={[x, y, 0.32]} s={[1.82, 0.14, 0.06]} c={N.red} ei={1.1} />
          ))}
        </group>
      ))}
      <Box p={[0, 6.4, -0.6]} s={[8.8, 1, 1.9]} c={N.wallLite} bevel={0.06} />
      <Neon p={[0, 6.4, 0.38]} s={[4.4, 0.5, 0.05]} c={N.red} ei={1.4} />
      {/* Barrier boom across the street */}
      <Box p={[-2.2, 0.9, 2.4]} s={[0.6, 1, 0.6]} c={N.dark} />
      <Box p={[0.1, 1.35, 2.4]} s={[4.4, 0.2, 0.2]} m={neon(N.amber, 1.4)} shadow={false} />
      {[-1.2, 0.2, 1.6].map((x) => (
        <Box key={x} p={[x, 1.35, 2.52]} s={[0.5, 0.21, 0.02]} m={neon(N.red, 1.6)} shadow={false} />
      ))}
      {/* Guard booth */}
      <Block p={[3.4, 2.6]} s={[2, 2.2, 1.8]} base={0.4} c={N.wallLite} />
      <Band p={[3.4, 1.8, 3.52]} s={[1.5, 0.7, 0.06]} />
      <Box p={[3.4, 2.75, 2.6]} s={[2.4, 0.2, 2.2]} c={N.roof} />
    </>
  );
}

function Dock() {
  return (
    <>
      {/* Quay apron out to the water's edge */}
      <Block p={[2.5, 0]} s={[14.6, 0.4, 12]} c={N.concrete} bevel={0.05} />
      {/* Warehouse */}
      <Block p={[-3, -3]} s={[6, 3.4, 4.6]} base={0.4} c={N.wall} />
      <Gable p={[-3, -3]} w={6.4} d={5} h={1.3} base={3.8} c={N.roof} />
      <Band p={[-3, 1.8, -0.68]} s={[4.6, 0.9, 0.06]} />
      {/* Gantry crane: legs on the quay, girder out over the ship */}
      {[-0.5, 6].map((z) =>
        [2.4, 4.8].map((x) => <Box key={`${x}${z}`} p={[x, 4.4, z]} s={[0.4, 8.8, 0.4]} c={N.metal} />),
      )}
      <Box p={[8.9, 9, -0.5]} s={[13.4, 0.6, 0.7]} c={N.amber} />
      <Box p={[8.9, 9, 6]} s={[13.4, 0.6, 0.7]} c={N.amber} />
      {[-0.5, 6].map((z) => (
        <Box key={z} p={[3.6, 8.6, z]} s={[2.8, 0.4, 0.5]} c={N.metal} />
      ))}
      <Box p={[11.5, 8.3, 2.75]} s={[1.6, 0.9, 5]} c={N.dark} />
      <Box p={[11.5, 6.6, 2.75]} s={[0.08, 2.6, 0.08]} c={N.metal} shadow={false} />
      <Box p={[11.5, 5, 2.75]} s={[2.6, 1.1, 1.2]} m={neon(N.cyan, 0.9)} shadow={false} />
      <mesh geometry={GEO.sphere} material={neon(N.red, 2.2)} position={[15, 9.6, 2.75]} scale={0.2} raycast={noRaycast} />
      {/* The docked ship alongside the quay */}
      <group position={[13.2, -0.1, 2.75]}>
        <Box p={[0, 0.5, 0]} s={[3.6, 1.6, 15]} c={N.wall} bevel={0.2} />
        <Neon p={[0, 1.35, 0]} s={[3.62, 0.1, 15]} c={N.cyan} ei={1.2} />
        {[-4.5, -2, 0.5, 3].map((z, i) => (
          <Box key={z} p={[0, 2, z]} s={[2.8, 1.3, 2.2]} c={[N.cyan, N.magenta, N.amber, N.violet][i]} />
        ))}
        <Block p={[0, -6]} s={[3, 2.8, 2.2]} base={1.3} c={N.wallLite} />
        <Band p={[0, 3.6, -4.88]} s={[2.6, 0.6, 0.06]} />
      </group>
    </>
  );
}

function Tower() {
  return (
    <>
      <Block p={[0, 0]} s={[6, 0.4, 6]} c={N.concrete} bevel={0.05} />
      <Block p={[0, 0]} s={[3.6, 2, 3.6]} base={0.4} c={N.wall} />
      <Cyl p={[0, 0]} rad={1.15} h={11} base={2.4} c={N.wallLite} />
      <Band p={[0, 7.5, 1.15]} s={[0.35, 6, 0.06]} />
      {/* The cab: a flared glass band */}
      <Cyl p={[0, 0]} rad={2.3} h={0.4} base={13.2} c={N.metal} />
      <Cyl p={[0, 0]} rad={2.1} h={1.5} base={13.6} m={glass('#9BFFD8', 0.5)} shadow={false} />
      <Ring y={14.35} rad={2.12} c={N.mint} ei={1.8} />
      <Cyl p={[0, 0]} rad={2.4} h={0.35} base={15.1} c={N.roof} />
      {/* Mast and beacon */}
      <Cyl p={[0, 0]} rad={0.08} h={2.6} base={15.45} c={N.metal} low shadow={false} />
      <mesh geometry={GEO.sphere} material={neon(N.red, 3)} position={[0, 18.2, 0]} scale={0.38} raycast={noRaycast} />
      <Radar>
        <Box p={[1.2, 15.7, 0]} s={[2.4, 0.12, 0.7]} c={N.metal} />
        <Box p={[2.3, 16, 0]} s={[0.1, 0.7, 1]} m={neon(N.mint, 1.4)} shadow={false} />
      </Radar>
    </>
  );
}

function Studio() {
  const bulbs = Array.from({ length: 9 }, (_, i) => -4 + i);
  return (
    <>
      <Block p={[0, 0]} s={[12, 0.4, 10]} c={N.concrete} bevel={0.05} />
      {/* Warm garden in front: the end of the line */}
      <Box p={[0, 0.44, 3.4]} s={[9, 0.06, 3]} m={mat('#3E3A66')} shadow={false} />
      {/* The studio: a long low pavilion with a warm glass front */}
      <Block p={[0, -1.6]} s={[9.6, 4, 5]} base={0.4} c={N.wall} />
      <Box p={[0, 2.4, 0.92]} s={[8.4, 3.2, 0.08]} m={mat('#FFD79A', { emissive: '#FFB84D', ei: 1.25 })} shadow={false} />
      {[-2.8, 0, 2.8].map((x) => (
        <Box key={x} p={[x, 2.4, 0.98]} s={[0.12, 3.2, 0.06]} c={N.dark} shadow={false} />
      ))}
      {/* Roof terrace with a canopy */}
      <Box p={[0, 4.55, -1.6]} s={[10.4, 0.3, 5.8]} c={N.roof} bevel={0.05} />
      <Block p={[-2.6, -2.6]} s={[3.6, 1.8, 2.6]} base={4.7} c={N.wallLite} />
      <Band p={[-2.6, 5.6, -1.28]} s={[3, 0.8, 0.06]} />
      <Neon p={[0, 4.75, 1.32]} s={[10.2, 0.1, 0.06]} c={N.amber} ei={1.6} />
      {/* String lights over the garden */}
      {bulbs.map((x) => (
        <mesh key={x} geometry={GEO.sphere} material={neon(N.warm, 2.2)} position={[x, 2.6 - Math.abs(x) * 0.08, 4.6]} scale={0.13} raycast={noRaycast} />
      ))}
      {[-4.6, 4.6].map((x) => (
        <Box key={x} p={[x, 1.5, 4.6]} s={[0.1, 2.2, 0.1]} c={N.metal} shadow={false} />
      ))}
      <Dome p={[3.4, 3.4]} rad={0.9} c="#4A6A5A" base={0.4} />
    </>
  );
}

export const LANDMARKS: Record<DistrictId, { node: () => ReactNode; top: number }> = {
  power: { node: Power, top: 10.6 },
  library: { node: Library, top: 7.4 },
  drafting: { node: Drafting, top: 5 },
  workshop: { node: Workshop, top: 9.2 },
  ports: { node: Ports, top: 9 },
  guild: { node: Guild, top: 9.8 },
  archive: { node: Archive, top: 11.6 },
  qclab: { node: QcLab, top: 5.8 },
  gatehouse: { node: Gatehouse, top: 7 },
  dock: { node: Dock, top: 10 },
  tower: { node: Tower, top: 18.6 },
  studio: { node: Studio, top: 6.6 },
};
