'use client';

import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { useCityApi } from '../../engine/store';
import { Box, GEO, noRaycast } from '../../engine/three/prims';
import { pathTable, sampleAt } from '../../engine/kit/path';
import { BELT } from '../layout';
import { RULES } from '../sim/rules';
import type { Foundry } from '../sim/foundry';
import { N, neon } from './palette';
import { BENCH, BERTH, DRAFT_SPOTS, PORT_DOOR, QC_SPOTS, RAIL_X, RAIL_Y, RAIL_Z, READY_SPOTS, REVIEW_SPOTS, type Spot } from './spots';

// The living layer: everything here reads the foundry straight from the store's runtime every
// frame (no React re-render per frame). Crates are tasks, robots are agents, boats are shipped work.
// Robots and crates are drawn large enough to read from the default camera; rejected crates ride
// the overhead return rail from the QC Lab back to the queue.

const MAX_CRATES = 32;
const foundry = (api: ReturnType<typeof useCityApi>) => api.getState().runtime.state as Foundry;

/** Real-time clock for the living layer: gently faster at higher sim speeds, frozen when paused or reduced motion. */
function useLivingStep() {
  const api = useCityApi();
  return (dt: number) => {
    const { speed, reducedMotion } = api.getState();
    const playing = speed > 0 && !reducedMotion;
    return { step: playing ? Math.min(dt, 0.1) * Math.min(3, 1 + Math.log10(Math.max(1, speed))) : 0, reduced: reducedMotion };
  };
}

const smooth = (u: number) => u * u * (3 - 2 * u);

// ── Robots (agents) ────────────────────────────────────────────────────────────────────────

/** Where each robot is right now, shared with the crates that ride on them. */
const ROBOT_POS: [number, number, number][] = BENCH.map(([x, , z]) => [x, 0, z + 1]);
const ROBOT_SCALE = 1.5;
const ROBOT_Y = 0.18;
const CRATE_SCALE = 1.35;
const ROBOT_HUE = [N.cyan, N.violet, N.magenta, N.amber];
const GAUGE = { ok: new THREE.Color(N.mint), warn: new THREE.Color(N.amber), over: new THREE.Color(N.red) };
const PAUSED = new THREE.Color(N.white);

function Robot({ i }: { i: number }) {
  const api = useCityApi();
  const time = useLivingStep();
  const group = useRef<THREE.Group>(null);
  const gauge = useRef<THREE.Mesh>(null);
  const eye = useRef<THREE.Mesh>(null);
  const gaugeMat = useMemo(() => new THREE.MeshBasicMaterial({ color: GAUGE.ok }), []);
  const eyeMat = useMemo(() => new THREE.MeshBasicMaterial({ color: ROBOT_HUE[i] }), [i]);
  const clock = useRef(i * 2.2);
  const heading = useRef(0);
  const home = useMemo<Spot>(() => [BENCH[i][0], 0, BENCH[i][2] + 1.1], [i]);
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const { step, reduced } = time(dt);
    clock.current += step;
    const s = foundry(api);
    const a = s.agents[i];
    const busy = a.task >= 0 && !reduced;
    // A tool trip to the Ports and back: out on the first half of the cycle, back on the second.
    const cycle = (clock.current * 0.1) % 1;
    const u = busy ? smooth(cycle < 0.5 ? cycle * 2 : (1 - cycle) * 2) : 0;
    const door = PORT_DOOR[i];
    const x = home[0] + (door[0] - home[0]) * u;
    const z = home[2] + (door[2] - home[2]) * u;
    if (busy && u > 0.01 && u < 0.99) {
      const want = Math.atan2(cycle < 0.5 ? door[0] - home[0] : home[0] - door[0], cycle < 0.5 ? door[2] - home[2] : home[2] - door[2]);
      heading.current += Math.atan2(Math.sin(want - heading.current), Math.cos(want - heading.current)) * 0.2;
    }
    const bob = busy && u > 0.01 && u < 0.99 ? Math.abs(Math.sin(clock.current * 9 + i)) * 0.1 : 0;
    g.position.set(x, ROBOT_Y + bob, z);
    g.rotation.y = heading.current;
    ROBOT_POS[i] = [x, ROBOT_Y + bob, z];
    const share = a.ctx / RULES.window;
    if (gauge.current) {
      gauge.current.scale.x = Math.max(0.05, Math.min(1.15, share)) * 1.5;
      gauge.current.position.x = -0.75 + gauge.current.scale.x / 2;
      gaugeMat.color.copy(a.pause > 0 ? PAUSED : share > 1 ? GAUGE.over : share > RULES.ctxWarn ? GAUGE.warn : GAUGE.ok);
    }
    if (eye.current) eyeMat.color.set(a.pause > 0 ? N.white : share > 1 ? N.red : ROBOT_HUE[i]);
  });
  return (
    <group
      ref={group}
      position={[home[0], ROBOT_Y, home[2]]}
      scale={ROBOT_SCALE}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (e.delta > 6) return; // a drag (pan) that ends on it is not a tap
        e.stopPropagation();
        api.getState().select(`agent:${i}`, false);
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = '';
      }}
    >
      <Box p={[0, 0.3, 0]} s={[0.9, 0.5, 0.8]} c={N.metal} bevel={0.08} />
      <Box p={[0, 1.05, 0]} s={[0.85, 0.9, 0.7]} c={N.wallLite} bevel={0.1} />
      <Box p={[0, 1.2, 0.36]} s={[0.5, 0.18, 0.04]} c={ROBOT_HUE[i]} shadow={false} />
      <Box p={[0, 1.8, 0]} s={[0.6, 0.45, 0.5]} c={N.white} bevel={0.08} />
      <mesh ref={eye} geometry={GEO.box} material={eyeMat} position={[0, 1.82, 0.26]} scale={[0.4, 0.12, 0.04]} raycast={noRaycast} />
      <Box p={[-0.55, 1.0, 0]} s={[0.15, 0.7, 0.2]} c={N.metal} />
      <Box p={[0.55, 1.0, 0]} s={[0.15, 0.7, 0.2]} c={N.metal} />
      {/* Context gauge: how full this agent's window is */}
      <Box p={[0, 2.4, 0]} s={[1.6, 0.14, 0.1]} c={N.dark} shadow={false} />
      <mesh ref={gauge} geometry={GEO.box} material={gaugeMat} position={[0, 2.4, 0.04]} scale={[1.5, 0.1, 0.1]} raycast={noRaycast} />
      {/* A generous invisible hit box, so the robot is easy to click */}
      <mesh geometry={GEO.box} position={[0, 1.2, 0]} scale={[1.8, 2.6, 1.6]}>
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  );
}

export function Robots() {
  return (
    <>
      {BENCH.map((_, i) => (
        <Robot key={i} i={i} />
      ))}
    </>
  );
}

// ── Task crates ────────────────────────────────────────────────────────────────────────────

// Crate colours carry meaning (the tour says so): cyan a clear spec, pink a vague one, amber rejected once, red more.
const CRATE = { clear: new THREE.Color('#22B5DE'), vague: new THREE.Color('#E45FB3'), rework: new THREE.Color('#EE9F2E'), stuck: new THREE.Color('#D9443F') };
const CRATE_MAT = new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true });

function crateColour(spec: number, tries: number) {
  return tries > 1 ? CRATE.stuck : tries === 1 ? CRATE.rework : spec < 0.6 ? CRATE.vague : CRATE.clear;
}

function makeCrateSlots() {
  return {
    slotOf: new Map<number, number>(),
    id: new Int32Array(MAX_CRATES).fill(-1),
    x: new Float32Array(MAX_CRATES),
    y: new Float32Array(MAX_CRATES),
    z: new Float32Array(MAX_CRATES),
    tint: new Int8Array(MAX_CRATES).fill(-1),
    free: Array.from({ length: MAX_CRATES }, (_, i) => MAX_CRATES - 1 - i),
    seen: new Uint8Array(MAX_CRATES),
  };
}

export function Crates() {
  const api = useCityApi();
  const time = useLivingStep();
  const ref = useRef<THREE.InstancedMesh>(null);
  const marker = useRef<THREE.Mesh>(null);
  const markerMat = useMemo(() => new THREE.MeshBasicMaterial({ color: api.getState().meta.accent.hex, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }), [api]);
  const slots = useRef<ReturnType<typeof makeCrateSlots> | null>(null);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), sc: new THREE.Vector3(), c: new THREE.Color() }), []);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    tmp.m.compose(tmp.p.set(0, -60, 0), tmp.q.identity(), tmp.sc.setScalar(0.0001));
    for (let i = 0; i < MAX_CRATES; i++) {
      mesh.setMatrixAt(i, tmp.m);
      mesh.setColorAt(i, CRATE.clear);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [tmp]);

  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const st = (slots.current ??= makeCrateSlots());
    const s = foundry(api);
    const { step, reduced } = time(dt);
    const sel = api.getState().selected;
    const selectedId = sel?.startsWith('task:') ? Number(sel.slice(5)) : -1;
    st.seen.fill(0);
    let recolour = false;
    const rank = { draft: 0, ready: 0, review: 0, qc: 0 };
    for (const t of s.tasks) {
      let i = st.slotOf.get(t.id);
      if (i === undefined) {
        const f = st.free.pop();
        if (f === undefined) continue;
        i = f;
        st.slotOf.set(t.id, i);
        st.id[i] = t.id;
        const first = DRAFT_SPOTS[0];
        st.x[i] = first[0];
        st.y[i] = first[1];
        st.z[i] = first[2];
        st.tint[i] = -1;
      }
      st.seen[i] = 1;
      const tint = t.tries > 1 ? 3 : t.tries === 1 ? 2 : t.spec < 0.6 ? 1 : 0;
      if (st.tint[i] !== tint) {
        mesh.setColorAt(i, crateColour(t.spec, t.tries));
        st.tint[i] = tint;
        recolour = true;
      }
      let spot: Spot;
      if (t.stage === 'draft') spot = DRAFT_SPOTS[rank.draft++ % DRAFT_SPOTS.length];
      else if (t.stage === 'ready') spot = READY_SPOTS[rank.ready++ % READY_SPOTS.length];
      else if (t.stage === 'work') {
        const rp = ROBOT_POS[t.agent] ?? BENCH[0];
        spot = [rp[0], rp[1] + 2.9 * ROBOT_SCALE + 0.4, rp[2]];
      } else if (t.stage === 'review') spot = REVIEW_SPOTS[rank.review++ % REVIEW_SPOTS.length];
      else spot = QC_SPOTS[rank.qc++ % QC_SPOTS.length];
      const k = reduced || step === 0 ? 1 : 1 - Math.exp(-(t.stage === 'work' ? 14 : 4) * Math.max(step, 0.016));
      // Only rejected work travels west: it climbs onto the return rail, rides it back, then drops into the queue.
      const back = !reduced && step > 0 && spot[0] < st.x[i] - 2 && st.x[i] > RAIL_X[0] - 2;
      if (back) {
        const up = 1 - Math.exp(-7 * step);
        st.y[i] += (RAIL_Y - 0.75 - st.y[i]) * up;
        st.z[i] += (RAIL_Z - st.z[i]) * up;
        if (st.y[i] > RAIL_Y - 1.4) st.x[i] = Math.max(spot[0] + 1.9, st.x[i] - step * 10);
      } else {
        st.x[i] += (spot[0] - st.x[i]) * k;
        st.y[i] += (spot[1] - st.y[i]) * k;
        st.z[i] += (spot[2] - st.z[i]) * k;
      }
      const sc = (selectedId === t.id ? 1.45 : 1) * CRATE_SCALE;
      tmp.m.compose(tmp.p.set(st.x[i], st.y[i], st.z[i]), tmp.q.identity(), tmp.sc.set(0.95 * sc, 0.8 * sc, 0.95 * sc));
      mesh.setMatrixAt(i, tmp.m);
    }
    // Shipped tasks leave the foundry: their crate goes aboard a boat (see Boats).
    for (let i = 0; i < MAX_CRATES; i++) {
      if (st.id[i] < 0 || st.seen[i]) continue;
      st.slotOf.delete(st.id[i]);
      st.id[i] = -1;
      st.tint[i] = -1;
      st.free.push(i);
      tmp.m.compose(tmp.p.set(0, -60, 0), tmp.q.identity(), tmp.sc.setScalar(0.0001));
      mesh.setMatrixAt(i, tmp.m);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (recolour && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    const mk = marker.current;
    if (mk) {
      const slot = selectedId >= 0 ? st.slotOf.get(selectedId) : undefined;
      mk.visible = slot !== undefined;
      if (slot !== undefined) mk.position.set(st.x[slot], st.y[slot] + 1.6, st.z[slot]);
    }
  });

  const pick = (e: ThreeEvent<PointerEvent | MouseEvent>) => (e.instanceId === undefined || !slots.current ? -1 : slots.current.id[e.instanceId]);
  return (
    <>
      <instancedMesh
        ref={ref}
        args={[GEO.box, CRATE_MAT, MAX_CRATES]}
        frustumCulled={false}
        onClick={(e) => {
          if (e.delta > 6) return; // a drag (pan) that ends on it is not a tap
          const id = pick(e);
          if (id < 0) return;
          e.stopPropagation();
          api.getState().select(`task:${id}`, false);
        }}
        onPointerOver={(e) => {
          if (pick(e) < 0) return;
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
        }}
      />
      <mesh ref={marker} geometry={GEO.torus} material={markerMat} rotation={[Math.PI / 2, 0, 0]} scale={[0.9, 0.9, 3]} visible={false} raycast={noRaycast} />
    </>
  );
}

// ── Boats: one leaves the Dock for every task shipped ────────────────────────────────────────

const BOATS = 5;
const SAIL_SECONDS = 20;

export function Boats() {
  const api = useCityApi();
  const time = useLivingStep();
  const group = useRef<THREE.Group>(null);
  const boats = useRef(Array.from({ length: BOATS }, () => ({ t: -1, lane: 0 })));
  const last = useRef(-1);
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const { kpis } = api.getState();
    const shipped = kpis.shipped ?? 0;
    const { step, reduced } = time(dt);
    if (last.current < 0) last.current = shipped;
    if (shipped > last.current) {
      const free = boats.current.find((b) => b.t < 0);
      if (free && !reduced) {
        free.t = 0;
        free.lane = shipped % 3;
      }
      last.current = shipped;
    }
    boats.current.forEach((b, i) => {
      const m = g.children[i];
      if (b.t < 0) {
        m.visible = false;
        return;
      }
      b.t += step / SAIL_SECONDS;
      if (b.t >= 1) {
        b.t = -1;
        m.visible = false;
        return;
      }
      m.visible = true;
      const run = smooth(b.t);
      m.position.set(BERTH[0] + run * 20, BERTH[1] + Math.sin(b.t * 30 + i) * 0.04, BERTH[2] + (b.lane - 1) * run * 14);
      m.rotation.y = -Math.atan2((b.lane - 1) * 14, 20);
      const shrink = b.t > 0.75 ? 1 - (b.t - 0.75) / 0.25 : 1;
      m.scale.setScalar(Math.max(0.05, shrink) * 1.6);
    });
  });
  return (
    <group ref={group}>
      {Array.from({ length: BOATS }, (_, i) => (
        <group key={i} visible={false}>
          <Box p={[0, 0.2, 0]} s={[4, 0.7, 1.5]} c={N.wall} bevel={0.2} />
          <Box p={[0, 0.58, 0]} s={[4.05, 0.1, 1.55]} c={N.cyan} shadow={false} />
          <Box p={[-1.1, 1.0, 0]} s={[1, 0.9, 1]} c={N.wallLite} bevel={0.1} />
          <Box p={[0.6, 0.95, 0]} s={[1.1, 0.8, 0.95]} c={N.cyan} shadow={false} />
          <mesh geometry={GEO.sphere} position={[-1.1, 1.7, 0]} scale={0.15} raycast={noRaycast}>
            <meshBasicMaterial color={N.amber} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// ── Belt pulses: light running along the Build Line ─────────────────────────────────────────

const BELT_PATH = pathTable(BELT);

/** The overhead return rail from the QC Lab back to the queue, lit amber: the rework loop made visible. */
export function ReturnRail() {
  const posts: number[] = [];
  for (let x = RAIL_X[0]; x <= RAIL_X[1]; x += 7) posts.push(x);
  const len = RAIL_X[1] - RAIL_X[0];
  const mid = (RAIL_X[0] + RAIL_X[1]) / 2;
  return (
    <group>
      <Box p={[mid, RAIL_Y, RAIL_Z]} s={[len, 0.3, 0.5]} c={N.metal} shadow={false} />
      <mesh geometry={GEO.box} material={neon(N.amber, 1.5)} position={[mid, RAIL_Y - 0.17, RAIL_Z]} scale={[len, 0.05, 0.3]} raycast={noRaycast} />
      {posts.map((x) => (
        <Box key={x} p={[x, RAIL_Y / 2, RAIL_Z - 0.45]} s={[0.22, RAIL_Y, 0.22]} c={N.metal} shadow={false} />
      ))}
    </group>
  );
}

export function BeltPulses({ y = 0.1 }: { y?: number }) {
  const time = useLivingStep();
  const ref = useRef<THREE.InstancedMesh>(null);
  const t = useRef(0);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), sc: new THREE.Vector3(0.9, 0.05, 0.22), up: new THREE.Vector3(0, 1, 0), smp: { x: 0, z: 0, heading: 0 } }), []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: N.violet }), []);
  const count = Math.floor(BELT_PATH.length / 4);
  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const { step } = time(dt);
    t.current += step * 3.2;
    for (let i = 0; i < count; i++) {
      sampleAt(BELT_PATH, (i * 4 + t.current) % BELT_PATH.length, tmp.smp);
      tmp.q.setFromAxisAngle(tmp.up, tmp.smp.heading);
      tmp.m.compose(tmp.p.set(tmp.smp.x, y, tmp.smp.z), tmp.q, tmp.sc);
      mesh.setMatrixAt(i, tmp.m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[GEO.box, material, count]} raycast={noRaycast} frustumCulled={false} />;
}

// ── Glow that follows the numbers ───────────────────────────────────────────────────────────

const CORE_MAT = new THREE.MeshStandardMaterial({ color: '#2a1c66', emissive: new THREE.Color(N.violet), emissiveIntensity: 1.4, roughness: 0.3, flatShading: true });

/** The Power Station core burns brighter the more agents are at work. */
export function PowerCore({ p, rad, h }: { p: [number, number, number]; rad: number; h: number }) {
  const api = useCityApi();
  useFrame(({ clock }) => {
    const k = api.getState().kpis;
    const load = (k.working ?? 0) / RULES.agents;
    CORE_MAT.emissiveIntensity = 0.9 + load * 1.5 + (api.getState().reducedMotion ? 0 : Math.sin(clock.elapsedTime * 2.2) * 0.25);
  });
  return <mesh geometry={GEO.cyl} material={CORE_MAT} position={[p[0], p[1] + h / 2, p[2]]} scale={[rad, h, rad]} raycast={noRaycast} />;
}

const LAMP_PASS = new THREE.MeshBasicMaterial({ color: N.mint, transparent: true });
const LAMP_FAIL = new THREE.MeshBasicMaterial({ color: N.red, transparent: true });

/** The QC gate lamps: green flashes for a pass, red for a reject. */
export function QcLamps({ p }: { p: [number, number, number] }) {
  const api = useCityApi();
  const seen = useRef({ shipped: -1, rejects: -1 });
  const glow = useRef({ pass: 0.25, fail: 0.25 });
  useFrame((_, dt) => {
    const { kpis } = api.getState();
    const shipped = kpis.shipped ?? 0, rejects = kpis.rejects ?? 0;
    if (seen.current.shipped < 0) seen.current = { shipped, rejects };
    if (shipped > seen.current.shipped) glow.current.pass = 1;
    if (rejects > seen.current.rejects) glow.current.fail = 1;
    seen.current = { shipped, rejects };
    glow.current.pass = Math.max(0.25, glow.current.pass - dt * 0.8);
    glow.current.fail = Math.max(0.25, glow.current.fail - dt * 0.8);
    LAMP_PASS.opacity = glow.current.pass;
    LAMP_FAIL.opacity = glow.current.fail;
  });
  return (
    <>
      <mesh geometry={GEO.sphere} material={LAMP_PASS} position={[p[0] - 0.9, p[1], p[2]]} scale={0.34} raycast={noRaycast} />
      <mesh geometry={GEO.sphere} material={LAMP_FAIL} position={[p[0] + 0.9, p[1], p[2]]} scale={0.34} raycast={noRaycast} />
    </>
  );
}

/** A radar arm sweeping round the Control Tower. */
export function Radar({ children }: { children: ReactNode }) {
  const time = useLivingStep();
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += time(dt).step * 1.4;
  });
  return <group ref={ref}>{children}</group>;
}
