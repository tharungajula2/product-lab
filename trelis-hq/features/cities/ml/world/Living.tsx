'use client';

import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { useCity, useCityApi } from '../../engine/store';
import { Box, Cyl, GEO, mat, noRaycast } from '../../engine/three/prims';
import { pathTable, sampleAt } from '../../engine/kit/path';
import { RAIL_LINE, RIVER, STOPS } from '../layout';
import type { Train, Valley } from '../sim/valley';
import { V, glow } from './palette';

// The living layer: everything here reads the valley straight from the store's runtime every
// frame (no React re-render per frame). Trains are batches of loans, the tree at the Arena is the
// model, the river carries the data, and the Weather Station's flag follows PSI.

const MAX_TRAINS = 14;
const CARS = 3;
const CAR_GAP = 3.1;
const valley = (api: ReturnType<typeof useCityApi>) => api.getState().runtime.state as Valley;

/** Real-time clock for the living layer: gently faster at higher sim speeds, frozen when paused or reduced motion. */
function useLivingStep() {
  const api = useCityApi();
  return (dt: number) => {
    const { speed, reducedMotion } = api.getState();
    const playing = speed > 0 && !reducedMotion;
    return { step: playing ? Math.min(dt, 0.1) * Math.min(3, 1 + Math.log10(Math.max(1, speed))) : 0, reduced: reducedMotion };
  };
}

// ── Trains: batches of loans on the rail ─────────────────────────────────────────────────────

const RAIL = pathTable(RAIL_LINE);
/** Arc length of each station along the curved track. */
const STOP_S = STOPS.map(([x, z]) => {
  let best = 0, bestD = Infinity;
  RAIL.pts.forEach((p, i) => {
    const d = Math.hypot(p[0] - x, p[1] - z);
    if (d < bestD) {
      bestD = d;
      best = RAIL.cum[i];
    }
  });
  return best;
});

/** Distance along the rail of a train: the leg from its station to the next, by how much of the leg is left. */
function railDistance(t: Train): number {
  if (t.stage >= STOPS.length - 1) return STOP_S[STOPS.length - 1];
  const f = 1 - t.left / Math.max(1, t.dur);
  return STOP_S[t.stage] + (STOP_S[t.stage + 1] - STOP_S[t.stage]) * f;
}

const COLOUR = {
  loco: new THREE.Color(V.roofCoral),
  wagon: new THREE.Color(V.jade),
  retrainLoco: new THREE.Color(V.gold),
  retrainWagon: new THREE.Color(V.coral),
};
const TRAIN_MAT = mat('#ffffff');

function makeSlots() {
  return {
    slotOf: new Map<number, number>(),
    id: new Int32Array(MAX_TRAINS).fill(-1),
    s: new Float32Array(MAX_TRAINS),
    kind: new Int8Array(MAX_TRAINS).fill(-1),
    free: Array.from({ length: MAX_TRAINS }, (_, i) => MAX_TRAINS - 1 - i),
    seen: new Uint8Array(MAX_TRAINS),
  };
}

export function Trains() {
  const api = useCityApi();
  const time = useLivingStep();
  const ref = useRef<THREE.InstancedMesh>(null);
  const marker = useRef<THREE.Mesh>(null);
  const markerMat = useMemo(() => new THREE.MeshBasicMaterial({ color: api.getState().meta.accent.hex, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }), [api]);
  const slots = useRef<ReturnType<typeof makeSlots> | null>(null);
  const tmp = useMemo(
    () => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), sc: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), smp: { x: 0, z: 0, heading: 0 } }),
    [],
  );
  const count = MAX_TRAINS * CARS;

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    tmp.m.compose(tmp.p.set(0, -60, 0), tmp.q.identity(), tmp.sc.setScalar(0.0001));
    for (let i = 0; i < count; i++) {
      mesh.setMatrixAt(i, tmp.m);
      mesh.setColorAt(i, COLOUR.wagon);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [count, tmp]);

  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const st = (slots.current ??= makeSlots());
    const s = valley(api);
    const { step, reduced } = time(dt);
    const sel = api.getState().selected;
    const selectedId = sel?.startsWith('train:') ? Number(sel.slice(6)) : -1;
    st.seen.fill(0);
    let recolour = false;
    for (const t of s.trains) {
      let i = st.slotOf.get(t.id);
      if (i === undefined) {
        const f = st.free.pop();
        if (f === undefined) continue;
        i = f;
        st.slotOf.set(t.id, i);
        st.id[i] = t.id;
        st.s[i] = railDistance(t);
        st.kind[i] = -1;
      }
      st.seen[i] = 1;
      const kind = t.kind === 'retrain' ? 1 : 0;
      if (st.kind[i] !== kind) {
        st.kind[i] = kind;
        for (let c = 0; c < CARS; c++) mesh.setColorAt(i * CARS + c, c === 0 ? (kind ? COLOUR.retrainLoco : COLOUR.loco) : kind ? COLOUR.retrainWagon : COLOUR.wagon);
        recolour = true;
      }
      const target = railDistance(t);
      const k = reduced || step === 0 ? 1 : 1 - Math.exp(-5 * Math.max(step, 0.016));
      st.s[i] += (target - st.s[i]) * k;
      const grow = selectedId === t.id ? 1.3 : 1;
      for (let c = 0; c < CARS; c++) {
        sampleAt(RAIL, Math.max(0, st.s[i] - c * CAR_GAP), tmp.smp);
        tmp.q.setFromAxisAngle(tmp.up, tmp.smp.heading);
        tmp.m.compose(tmp.p.set(tmp.smp.x, 0.78 * grow, tmp.smp.z), tmp.q, tmp.sc.set((c === 0 ? 2.5 : 2.7) * grow, (c === 0 ? 1.15 : 0.95) * grow, 1.25 * grow));
        mesh.setMatrixAt(i * CARS + c, tmp.m);
      }
    }
    // Scored trains leave the valley.
    for (let i = 0; i < MAX_TRAINS; i++) {
      if (st.id[i] < 0 || st.seen[i]) continue;
      st.slotOf.delete(st.id[i]);
      st.id[i] = -1;
      st.kind[i] = -1;
      st.free.push(i);
      tmp.m.compose(tmp.p.set(0, -60, 0), tmp.q.identity(), tmp.sc.setScalar(0.0001));
      for (let c = 0; c < CARS; c++) mesh.setMatrixAt(i * CARS + c, tmp.m);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (recolour && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    const mk = marker.current;
    if (mk) {
      const slot = selectedId >= 0 ? st.slotOf.get(selectedId) : undefined;
      mk.visible = slot !== undefined;
      if (slot !== undefined) {
        sampleAt(RAIL, st.s[slot], tmp.smp);
        mk.position.set(tmp.smp.x, 2.6, tmp.smp.z);
      }
    }
  });

  const pick = (e: ThreeEvent<PointerEvent | MouseEvent>) => (e.instanceId === undefined || !slots.current ? -1 : slots.current.id[Math.floor(e.instanceId / CARS)]);
  return (
    <>
      <instancedMesh
        ref={ref}
        args={[GEO.box, TRAIN_MAT, count]}
        frustumCulled={false}
        castShadow
        onClick={(e) => {
          if (e.delta > 6) return; // a drag (pan) that ends on it is not a tap
          const id = pick(e);
          if (id < 0) return;
          e.stopPropagation();
          api.getState().select(`train:${id}`, false);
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
      <mesh ref={marker} geometry={GEO.torus} material={markerMat} rotation={[Math.PI / 2, 0, 0]} scale={[1.1, 1.1, 3]} visible={false} raycast={noRaycast} />
    </>
  );
}

// ── The river: data flowing downstream ─────────────────────────────────────────────────────

const RIVER_PATH = pathTable(RIVER.line);
const DOTS = 110;

export function RiverFlow() {
  const time = useLivingStep();
  const dots = useCity((s) => (s.lite ? DOTS / 2 : DOTS));
  const ref = useRef<THREE.InstancedMesh>(null);
  const t = useRef(0);
  const lat = useMemo(() => Array.from({ length: DOTS }, (_, i) => Math.sin(i * 12.9898) * 0.75), []);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), sc: new THREE.Vector3(0.7, 0.06, 0.2), up: new THREE.Vector3(0, 1, 0), smp: { x: 0, z: 0, heading: 0 } }), []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color: V.riverGlow }), []);
  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const { step } = time(dt);
    t.current += step * 4;
    const L = RIVER_PATH.length;
    for (let i = 0; i < dots; i++) {
      const s = (i * (L / dots) + t.current) % L;
      sampleAt(RIVER_PATH, s, tmp.smp);
      const half = RIVER.half[Math.min(RIVER.half.length - 1, Math.round((s / L) * (RIVER.half.length - 1)))];
      const off = lat[i] * half;
      tmp.q.setFromAxisAngle(tmp.up, tmp.smp.heading);
      tmp.m.compose(tmp.p.set(tmp.smp.x + Math.sin(tmp.smp.heading) * off, 0.11, tmp.smp.z + Math.cos(tmp.smp.heading) * off), tmp.q, tmp.sc);
      mesh.setMatrixAt(i, tmp.m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh key={dots} ref={ref} args={[GEO.box, material, dots]} raycast={noRaycast} frustumCulled={false} />;
}

// ── The model: a tree that grows with its AUC ─────────────────────────────────────────────────

const FOLIAGE = new THREE.MeshLambertMaterial({ color: V.jade, flatShading: true });
const FOLIAGE_OK = new THREE.Color(V.jade);
const FOLIAGE_WARN = new THREE.Color(V.amber);
const FOLIAGE_BAD = new THREE.Color(V.red);

/** The model, standing in the Arena. It grows as AUC rises, turns amber when drift bites and red when a leak makes it too good to be true. */
export function ModelTree({ p }: { p: [number, number, number] }) {
  const api = useCityApi();
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const k = api.getState().kpis;
    const grow = 0.55 + Math.max(0, Math.min(1, ((k.auc ?? 0.6) - 0.5) / 0.2)) * 0.95;
    const sway = api.getState().reducedMotion ? 0 : Math.sin(clock.elapsedTime * 1.4) * 0.015;
    g.scale.setScalar(grow + sway);
    FOLIAGE.color.copy((k.leakHours ?? 0) > 0 ? FOLIAGE_BAD : (k.psiLevel ?? 0) >= 2 ? FOLIAGE_WARN : FOLIAGE_OK);
  });
  return (
    <group
      position={p}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        if (e.delta > 6) return; // a drag (pan) that ends on it is not a tap
        e.stopPropagation();
        api.getState().select('model', false);
      }}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = '';
      }}
    >
      <group ref={group}>
        <Cyl p={[0, 0]} rad={0.35} h={2.2} c={V.wood} low />
        <mesh geometry={GEO.sphere} material={FOLIAGE} position={[0, 2.6, 0]} scale={[1.7, 1.3, 1.7]} castShadow />
        <mesh geometry={GEO.sphere} material={FOLIAGE} position={[-0.9, 3.4, 0.3]} scale={[1.1, 0.9, 1.1]} castShadow />
        <mesh geometry={GEO.sphere} material={FOLIAGE} position={[0.9, 3.5, -0.2]} scale={[1.0, 0.85, 1.0]} castShadow />
        <mesh geometry={GEO.sphere} material={FOLIAGE} position={[0, 4.1, 0]} scale={[0.9, 0.7, 0.9]} castShadow />
      </group>
      <mesh geometry={GEO.box} position={[0, 2.4, 0]} scale={[3.6, 5.4, 3.6]}>
        <meshBasicMaterial visible={false} />
      </mesh>
    </group>
  );
}

// ── Beacons and weather ───────────────────────────────────────────────────────────────────────

const BEACON = { ok: new THREE.Color(V.mint), watch: new THREE.Color(V.amber), bad: new THREE.Color(V.red) };

/** A lamp that reads the model: green when PSI is stable, amber on watch, red once the shift line is crossed or a leak is flagged. */
export function Beacon({ p, kind }: { p: [number, number, number]; kind: 'psi' | 'leak' }) {
  const api = useCityApi();
  const m = useMemo(() => new THREE.MeshBasicMaterial({ color: BEACON.ok }), []);
  useFrame(({ clock }) => {
    const k = api.getState().kpis;
    const level = kind === 'psi' ? (k.psiLevel ?? 0) : (k.leakHours ?? 0) > 0 ? 2 : 0;
    m.color.copy(level >= 2 ? BEACON.bad : level === 1 ? BEACON.watch : BEACON.ok);
    const blink = level >= 2 && !api.getState().reducedMotion ? 0.65 + Math.sin(clock.elapsedTime * 7) * 0.35 : 1;
    m.color.multiplyScalar(blink);
  });
  return <mesh geometry={GEO.sphere} material={m} position={p} scale={0.38} raycast={noRaycast} />;
}

const CLOUD = { fair: new THREE.Color('#FFFDF6'), storm: new THREE.Color('#6D7A8F') };
const CLOUD_MAT = new THREE.MeshLambertMaterial({ color: CLOUD.fair, flatShading: true, transparent: true, opacity: 0.94 });
const CLOUDS = [
  { x: 52, z: -28, y: 15, s: 1.2 }, { x: 70, z: -12, y: 17, s: 1.0 }, { x: 84, z: -30, y: 14, s: 1.4 },
  { x: 60, z: -34, y: 18, s: 0.9 }, { x: 78, z: -4, y: 16, s: 1.1 }, { x: 46, z: -16, y: 16, s: 1.0 }, { x: 88, z: -20, y: 18, s: 1.2 },
];

/** Clouds over the Weather Station: a few in fair weather, more as PSI rises, dark in a drift storm. */
export function Clouds() {
  const api = useCityApi();
  const time = useLivingStep();
  const group = useRef<THREE.Group>(null);
  const drift = useRef(0);
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const k = api.getState().kpis;
    const storm = (k.stormHours ?? 0) > 0;
    const level = k.psiLevel ?? 0;
    const shown = storm ? CLOUDS.length : level >= 1 ? 5 : 3;
    drift.current += time(dt).step * 0.5;
    CLOUD_MAT.color.lerp(storm || level >= 2 ? CLOUD.storm : CLOUD.fair, 0.05);
    g.children.forEach((c, i) => {
      c.visible = i < shown;
      const cl = CLOUDS[i];
      c.position.set(cl.x + Math.sin(drift.current * 0.3 + i * 2) * 3, cl.y + Math.sin(drift.current * 0.5 + i) * 0.3, cl.z);
    });
  });
  return (
    <group ref={group}>
      {CLOUDS.map((cl, i) => (
        <group key={i} scale={cl.s} position={[cl.x, cl.y, cl.z]}>
          <mesh geometry={GEO.sphere} material={CLOUD_MAT} scale={[2.6, 1.1, 1.6]} raycast={noRaycast} />
          <mesh geometry={GEO.sphere} material={CLOUD_MAT} position={[1.6, -0.1, 0.2]} scale={[1.8, 0.9, 1.3]} raycast={noRaycast} />
          <mesh geometry={GEO.sphere} material={CLOUD_MAT} position={[-1.6, -0.2, -0.1]} scale={[1.6, 0.8, 1.2]} raycast={noRaycast} />
        </group>
      ))}
    </group>
  );
}

/** A beam sweeping round the Lighthouse. */
export function Sweep({ children }: { children: ReactNode }) {
  const time = useLivingStep();
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += time(dt).step * 1.1;
  });
  return <group ref={ref}>{children}</group>;
}

/** Spilling water at the Dam: pale ribbons that shimmer. */
export function Spill({ p, w }: { p: [number, number, number]; w: number }) {
  const api = useCityApi();
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const still = api.getState().reducedMotion || api.getState().speed === 0;
    g.children.forEach((c, i) => {
      c.scale.y = still ? 1 : 0.9 + Math.sin(clock.elapsedTime * 5 + i * 1.7) * 0.1;
    });
  });
  return (
    <group ref={ref} position={p}>
      {[-0.35, 0, 0.35].map((f, i) => (
        <Box key={i} p={[0, 0.5, f * w]} s={[0.25, 1.3, w * 0.2]} m={glow(V.riverGlow, 0.5)} shadow={false} />
      ))}
    </group>
  );
}
