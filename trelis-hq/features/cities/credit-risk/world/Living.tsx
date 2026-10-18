'use client';

import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useCityApi } from '../../engine/store';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Box, GEO, noRaycast, rbox } from '../../engine/three/prims';
import { pathTable, sampleAt } from '../../engine/kit/path';
import { DISTRICT_POS, PLAZA, ROAD, frontage } from '../layout';
import { bandOf, type BankState } from '../sim/bank';
import { RULES } from '../sim/rules';
import { P } from './palette';

// The living layer: everything here reads the bank straight from the store's runtime every frame
// (no React re-render per frame). Loans drive the Loan Loop as small vehicles; provisions pile up as
// gold in front of the Vault; the Fortress walls track CET1; storm clouds gather in a recession.

const BAND_COLOUR = { green: new THREE.Color('#5E9E5A'), amber: new THREE.Color('#E0A43A'), red: new THREE.Color('#C4553F') };
const MAX_CARS = 360;
const CAR_SCALE = 0.62;
const LOOP_SPEED = 4.2;
/** Share of healthy (green) loans drawn on the Loop, so cars read as cars with room between them. Every slipping loan is drawn. */
const GREEN_SHOWN = 0.45;

/** The painted part of a loan car (body and roof), coloured by days past due. */
function carBody() {
  const body = rbox(2.5, 0.7, 1.3, 0.22).clone();
  body.translate(0, 0.62, 0);
  const roof = rbox(1.25, 0.16, 1.08, 0.06).clone();
  roof.translate(-0.15, 1.42, 0);
  return mergeGeometries([body.toNonIndexed(), roof.toNonIndexed()])!;
}

/** The unpainted parts: glass cabin, four wheels and headlights, in their own colours (vertex colours). */
function carDetail() {
  const paint = (g: THREE.BufferGeometry, hex: string) => {
    const n = g.getAttribute('position').count;
    const c = new THREE.Color(hex);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3])), 3));
    return g;
  };
  const parts: THREE.BufferGeometry[] = [];
  const glass = new THREE.BoxGeometry(1.32, 0.42, 1.12).toNonIndexed();
  glass.translate(-0.15, 1.13, 0);
  parts.push(paint(glass, '#DDEBF0'));
  for (const x of [-0.78, 0.78])
    for (const z of [-0.62, 0.62]) {
      const w = new THREE.CylinderGeometry(0.3, 0.3, 0.22, 10).toNonIndexed();
      w.rotateX(Math.PI / 2);
      w.translate(x, 0.3, z);
      parts.push(paint(w, '#2E2B28'));
    }
  for (const z of [-0.42, 0.42]) {
    const l = new THREE.BoxGeometry(0.06, 0.16, 0.26).toNonIndexed();
    l.translate(1.26, 0.72, z);
    parts.push(paint(l, '#FFF4D6'));
  }
  return mergeGeometries(parts)!;
}
const CAR_BODY = carBody();
const CAR_DETAIL = carDetail();
const DETAIL_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

/** Shared clock for the living layer: advances with real time, gently faster at higher sim speeds, frozen when paused. */
function useLivingTime() {
  const api = useCityApi();
  return (dt: number) => {
    const { speed, reducedMotion } = api.getState();
    const playing = speed > 0 && !reducedMotion;
    return { step: playing ? Math.min(dt, 0.1) * Math.min(3, 1 + Math.log10(Math.max(1, speed))) : 0, reduced: reducedMotion };
  };
}

const bank = (api: ReturnType<typeof useCityApi>) => api.getState().runtime.state as BankState;

// ── Loan vehicles ──────────────────────────────────────────────────────────────────────────────

const ROAD_PATH = pathTable(ROAD, true);

/** Arc length along the Loan Loop nearest to a point. */
function arcNear(x: number, z: number): number {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < ROAD_PATH.pts.length; i++) {
    const d = Math.hypot(ROAD_PATH.pts[i][0] - x, ROAD_PATH.pts[i][1] - z);
    if (d < bestD) {
      bestD = d;
      best = ROAD_PATH.cum[i];
    }
  }
  return best;
}

const S_BRANCH = arcNear(...frontage('branch'));
const S_WATCH = arcNear(...frontage('watchtower'));
const S_DOCKS = arcNear(...frontage('recovery'));

/** Spots on an arc of radius r around (cx, cz), centred on angle `mid` (ground plane: x = cos, z = sin). */
function arc(cx: number, cz: number, r: number, n: number, mid: number, spread: number, y = 0.06): [number, number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const a = mid - spread / 2 + (spread * i) / Math.max(1, n - 1);
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r, y];
  });
}

/** Parking: an arc behind the Watchtower (away from the road); rows on the Recovery Docks pier, then arcs either side. */
const WATCH_SPOTS: [number, number, number][] = (() => {
  const w = DISTRICT_POS.watchtower;
  const away = Math.atan2(-(PLAZA[1] - w.z), -(PLAZA[0] - w.x));
  return [...arc(w.x, w.z, w.r + 1.4, 12, away, Math.PI * 0.95), ...arc(w.x, w.z, w.r + 2.7, 16, away, Math.PI * 0.95), ...arc(w.x, w.z, w.r + 4, 20, away, Math.PI * 0.95)];
})();
const DOCK_SPOTS: [number, number, number][] = (() => {
  const d = DISTRICT_POS.recovery;
  const out: [number, number, number][] = [];
  for (const z of [-4.6, -6.1, -7.5]) for (let i = 0; i < 6; i++) out.push([d.x - 2.5 + i, d.z + z, 0.53]);
  for (const r of [d.r + 1.5, d.r + 2.8]) out.push(...arc(d.x, d.z, r, 9, 0, Math.PI * 0.45), ...arc(d.x, d.z, r, 9, Math.PI, Math.PI * 0.45));
  return out;
})();

function makeSlots() {
  return {
    slotOf: new Map<number, number>(),
    id: new Int32Array(MAX_CARS).fill(-1),
    s: new Float32Array(MAX_CARS),
    mode: new Uint8Array(MAX_CARS),
    x: new Float32Array(MAX_CARS),
    z: new Float32Array(MAX_CARS),
    y: new Float32Array(MAX_CARS),
    h: new Float32Array(MAX_CARS),
    band: new Int8Array(MAX_CARS).fill(-1),
    free: Array.from({ length: MAX_CARS }, (_, i) => MAX_CARS - 1 - i),
    seen: new Uint8Array(MAX_CARS),
  };
}
type Slots = ReturnType<typeof makeSlots>;

// Materials the frame loop changes live at module level (one world per page), like the kit's GLOW materials.
const LOAN_MAT = new THREE.MeshLambertMaterial({ flatShading: true });
const BEACON_MAT = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#5E9E5A', emissiveIntensity: 1.3, roughness: 0.4 });
const FRONT_MAT = new THREE.MeshLambertMaterial({ color: '#5E6573', flatShading: true, transparent: true, opacity: 0, depthWrite: false });

const MODE = { loop: 0, toWatch: 1, atWatch: 2, toDocks: 3, atDocks: 4 } as const;

const hash = (n: number) => {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function LoanTraffic() {
  const api = useCityApi();
  const time = useLivingTime();
  const ref = useRef<THREE.InstancedMesh>(null);
  const detail = useRef<THREE.InstancedMesh>(null);
  const marker = useRef<THREE.Mesh>(null);
  const markerMat = useMemo(() => new THREE.MeshBasicMaterial({ color: api.getState().meta.accent.hex, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide }), [api]);
  // Per-slot state in flat arrays (created on the first frame): loan id, loop arc, mode, position, heading, band.
  const slots = useRef<Slots | null>(null);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), sc: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), smp: { x: 0, z: 0, heading: 0 } }), []);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    tmp.m.compose(tmp.p.set(0, -60, 0), tmp.q.identity(), tmp.sc.setScalar(0.0001));
    for (let i = 0; i < MAX_CARS; i++) {
      mesh.setMatrixAt(i, tmp.m);
      mesh.setColorAt(i, BAND_COLOUR.green);
      detail.current?.setMatrixAt(i, tmp.m);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    if (detail.current) detail.current.instanceMatrix.needsUpdate = true;
  }, [tmp]);

  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const st = (slots.current ??= makeSlots());
    const s = bank(api);
    const { step, reduced } = time(dt);
    const L = ROAD_PATH.length;
    st.seen.fill(0);
    let colours = false;
    let watchRank = 0, dockRank = 0;
    const sel = api.getState().selected;
    const selectedId = sel?.startsWith('loan:') ? Number(sel.slice(5)) : -1;
    for (const loan of s.loans) {
      let i = st.slotOf.get(loan.id);
      const band = bandOf(loan);
      const b = band === 'green' ? 0 : band === 'amber' ? 1 : 2;
      if (i === undefined) {
        const f = st.free.pop();
        if (f === undefined) continue;
        i = f;
        st.slotOf.set(loan.id, i);
        st.id[i] = loan.id;
        const fresh = loan.born === s.month && s.month > 0;
        st.s[i] = fresh ? S_BRANCH : hash(loan.id) * L;
        sampleAt(ROAD_PATH, st.s[i], tmp.smp);
        st.x[i] = tmp.smp.x;
        st.z[i] = tmp.smp.z;
        st.h[i] = tmp.smp.heading;
        st.y[i] = 0.06;
        // Loans already slipping when first seen start parked where they belong.
        st.mode[i] = b === 1 ? MODE.atWatch : b === 2 ? MODE.atDocks : MODE.loop;
        st.band[i] = -1;
      }
      st.seen[i] = 1;
      if (st.band[i] !== b) {
        mesh.setColorAt(i, BAND_COLOUR[band]);
        colours = true;
        st.band[i] = b;
      }
      // Mode changes: slip → drive on to the Watchtower; default → on to the Docks; cure → rejoin the loop.
      const m = st.mode[i];
      if (b === 0 && m !== MODE.loop) {
        st.mode[i] = MODE.loop;
        st.s[i] = m === MODE.atDocks || m === MODE.toDocks ? S_DOCKS : S_WATCH;
      } else if (b === 1 && m !== MODE.toWatch && m !== MODE.atWatch) st.mode[i] = MODE.toWatch;
      else if (b === 2 && m !== MODE.toDocks && m !== MODE.atDocks) st.mode[i] = m === MODE.atWatch ? MODE.atDocks : MODE.toDocks;

      const mode = st.mode[i];
      let tx: number, tz: number, ty = 0.06, rate: number;
      if (mode === MODE.loop || mode === MODE.toWatch || mode === MODE.toDocks) {
        const hurry = mode === MODE.loop ? 1 : 3;
        const adv = LOOP_SPEED * (0.85 + hash(loan.id + 7) * 0.3) * hurry * step;
        if (mode !== MODE.loop) {
          const target = mode === MODE.toWatch ? S_WATCH : S_DOCKS;
          const ahead = (((target - st.s[i]) % L) + L) % L;
          if (ahead <= adv + 0.01 || reduced) st.mode[i] = mode === MODE.toWatch ? MODE.atWatch : MODE.atDocks;
        }
        st.s[i] += adv;
        sampleAt(ROAD_PATH, st.s[i], tmp.smp);
        const lane = loan.id % 2 ? 1.2 : -1.2;
        tx = tmp.smp.x + Math.sin(tmp.smp.heading) * lane;
        tz = tmp.smp.z + Math.cos(tmp.smp.heading) * lane;
        rate = 8;
      } else if (mode === MODE.atWatch) {
        const spot = WATCH_SPOTS[watchRank++ % WATCH_SPOTS.length];
        tx = spot[0];
        tz = spot[1];
        ty = spot[2];
        rate = 2.2;
      } else {
        const spot = DOCK_SPOTS[dockRank++ % DOCK_SPOTS.length];
        tx = spot[0];
        tz = spot[1];
        ty = spot[2];
        rate = 2.2;
      }
      const k = reduced || step === 0 ? 1 : 1 - Math.exp(-rate * Math.max(step, 0.016));
      const dx = (tx - st.x[i]) * k, dz = (tz - st.z[i]) * k;
      st.x[i] += dx;
      st.z[i] += dz;
      st.y[i] += (ty - st.y[i]) * k;
      if (dx * dx + dz * dz > 1e-5) st.h[i] = Math.atan2(-dz, dx);
      else if (mode === MODE.atWatch || mode === MODE.atDocks) {
        // Parked: face the landmark.
        const c = mode === MODE.atWatch ? DISTRICT_POS.watchtower : DISTRICT_POS.recovery;
        const want = Math.atan2(-(c.z - st.z[i]), c.x - st.x[i]);
        st.h[i] += Math.atan2(Math.sin(want - st.h[i]), Math.cos(want - st.h[i])) * (reduced ? 1 : 0.1);
      }
      const selected = selectedId === loan.id;
      // Only a share of the healthy loans is drawn on the Loop; every slipping loan (and the selected one) is.
      const shown = selected || b > 0 || st.mode[i] !== MODE.loop || hash(loan.id + 3) < GREEN_SHOWN;
      tmp.q.setFromAxisAngle(tmp.up, st.h[i]);
      tmp.m.compose(tmp.p.set(st.x[i], shown ? st.y[i] : -60, st.z[i]), tmp.q, tmp.sc.setScalar(!shown ? 0.0001 : selected ? CAR_SCALE * 1.5 : CAR_SCALE));
      mesh.setMatrixAt(i, tmp.m);
      detail.current?.setMatrixAt(i, tmp.m);
    }
    // Loans that left the book (repaid, or recovered and written off) disappear.
    for (let i = 0; i < MAX_CARS; i++) {
      if (st.id[i] < 0 || st.seen[i]) continue;
      st.slotOf.delete(st.id[i]);
      st.id[i] = -1;
      st.band[i] = -1;
      st.free.push(i);
      tmp.m.compose(tmp.p.set(0, -60, 0), tmp.q.identity(), tmp.sc.setScalar(0.0001));
      mesh.setMatrixAt(i, tmp.m);
      detail.current?.setMatrixAt(i, tmp.m);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (detail.current) detail.current.instanceMatrix.needsUpdate = true;
    if (colours && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    // Accent ring over the selected vehicle.
    const mk = marker.current;
    if (mk) {
      const slot = selectedId >= 0 ? st.slotOf.get(selectedId) : undefined;
      mk.visible = slot !== undefined;
      if (slot !== undefined) mk.position.set(st.x[slot], st.y[slot] + 1.9, st.z[slot]);
    }
  });

  const pick = (e: ThreeEvent<PointerEvent | MouseEvent>) => (e.instanceId === undefined || !slots.current ? -1 : slots.current.id[e.instanceId]);
  return (
    <>
      <instancedMesh
        ref={ref}
        args={[CAR_BODY, LOAN_MAT, MAX_CARS]}
        castShadow
        frustumCulled={false}
        onClick={(e) => {
          if (e.delta > 6) return; // a drag (pan) that ends on it is not a tap
          const id = pick(e);
          if (id < 0) return;
          e.stopPropagation();
          api.getState().select(`loan:${id}`, false);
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
      <instancedMesh ref={detail} args={[CAR_DETAIL, DETAIL_MAT, MAX_CARS]} frustumCulled={false} raycast={noRaycast} />
      <mesh ref={marker} geometry={GEO.torus} material={markerMat} rotation={[Math.PI / 2, 0, 0]} scale={[0.9, 0.9, 3]} visible={false} raycast={noRaycast} />
    </>
  );
}

// ── Provision Vault: one gold bar per ₹1 crore of ECL (up to 42) ──────────────────────────────

const BAR_SPOTS: [number, number, number][] = (() => {
  const out: [number, number, number][] = [];
  for (let lvl = 0; lvl < 6; lvl++) {
    const cols = 6 - lvl;
    for (let r = 0; r < 2; r++) for (let c = 0; c < cols; c++) out.push([(c - (cols - 1) / 2) * 0.95, 0.18 + lvl * 0.37, 2.75 + r * 0.56]);
  }
  return out;
})();
export const BARS_MAX = BAR_SPOTS.length;

export function GoldPile() {
  const api = useCityApi();
  const ref = useRef<THREE.InstancedMesh>(null);
  const shown = useRef(-1);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ color: P.gold, roughness: 0.3, metalness: 0.7, flatShading: true }), []);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3() }), []);
  useFrame((_, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    const { kpis, reducedMotion } = api.getState();
    const want = Math.min(BARS_MAX, Math.round(kpis.ecl ?? 0));
    const prev = shown.current;
    const next = prev < 0 || reducedMotion ? want : prev + Math.sign(want - prev) * Math.min(Math.abs(want - prev), Math.max(1, dt * 14));
    if (Math.round(next) === Math.round(prev)) {
      shown.current = next;
      return;
    }
    shown.current = next;
    const n = Math.round(next);
    BAR_SPOTS.forEach(([x, y, z], i) => {
      tmp.m.compose(tmp.p.set(x, i < n ? y : -5, z), tmp.q, tmp.s.set(i < n ? 0.9 : 0.0001, 0.36, 0.5));
      mesh.setMatrixAt(i, tmp.m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[GEO.box, material, BARS_MAX]} castShadow receiveShadow raycast={noRaycast} frustumCulled={false} />;
}

// ── Capital Fortress: wall height tracks CET1 (16% target = 3.2 units), with a red line at the 7% minimum plus buffer ──

const wallHeight = (cet1: number) => Math.max(0.4, Math.min(6, (cet1 / RULES.cet1Target) * 3.2));

export function FortressWalls({ w, t }: { w: number; t: number }) {
  const api = useCityApi();
  const walls = useRef<THREE.Group>(null);
  const crown = useRef<THREE.Group>(null);
  const h = useRef(-1);
  useFrame((_, dt) => {
    if (!walls.current || !crown.current) return;
    const { kpis, reducedMotion } = api.getState();
    const want = wallHeight(kpis.cet1 ?? RULES.cet1Target);
    h.current = h.current < 0 || reducedMotion ? want : h.current + (want - h.current) * (1 - Math.exp(-dt * 2.5));
    walls.current.scale.y = h.current;
    crown.current.position.y = h.current;
  });
  const line = wallHeight(RULES.cet1MinPlusBuffer);
  const red = '#C4553F';
  return (
    <>
      <group ref={walls}>
        <Box p={[0, 0.5, -w / 2]} s={[w, 1, t]} c={P.stoneShade} />
        <Box p={[0, 0.5, w / 2]} s={[w, 1, t]} c={P.stoneShade} />
        <Box p={[-w / 2, 0.5, 0]} s={[t, 1, w]} c={P.stoneShade} />
        <Box p={[w / 2, 0.5, 0]} s={[t, 1, w]} c={P.stoneShade} />
      </group>
      <group ref={crown}>
        {[-4, -2, 0, 2, 4].map((x) => (
          <Box key={x} p={[x, 0.25, w / 2]} s={[0.8, 0.5, t]} c={P.stoneShade} />
        ))}
      </group>
      {/* The regulatory line: 7% CET1 (4.5% minimum + 2.5% conservation buffer) */}
      <Box p={[0, line, -w / 2]} s={[w + 0.1, 0.12, t + 0.14]} c={red} shadow={false} />
      <Box p={[0, line, w / 2]} s={[w + 0.1, 0.12, t + 0.14]} c={red} shadow={false} />
      <Box p={[-w / 2, line, 0]} s={[t + 0.14, 0.12, w + 0.1]} c={red} shadow={false} />
      <Box p={[w / 2, line, 0]} s={[t + 0.14, 0.12, w + 0.1]} c={red} shadow={false} />
    </>
  );
}

// ── Watchtower beacon ─────────────────────────────────────────────────────────────────────────

const BEACON = { green: new THREE.Color('#5E9E5A'), amber: new THREE.Color('#E0A43A'), red: new THREE.Color('#D2452F') };

export function Beacon({ y }: { y: number }) {
  const api = useCityApi();
  useFrame(({ clock }) => {
    const material = BEACON_MAT;
    const { kpis, reducedMotion } = api.getState();
    const share = (kpis.amber ?? 0) / Math.max(1, kpis.loans ?? 1);
    const c = share < 0.03 ? BEACON.green : share < 0.08 ? BEACON.amber : BEACON.red;
    material.emissive.copy(c);
    material.color.copy(c);
    material.emissiveIntensity = c === BEACON.red && !reducedMotion ? 1.1 + Math.sin(clock.elapsedTime * 5) * 0.6 : 1.3;
  });
  return <mesh geometry={GEO.sphere} material={BEACON_MAT} position={[0, y, 0]} scale={0.55} raycast={noRaycast} />;
}

// ── Storm: the station's clouds darken and grow; a cloud bank rolls over the city ──────────────

const CLOUD = { calm: new THREE.Color('#E6E9EE'), storm: new THREE.Color('#5E6573') };

function useStorm() {
  const api = useCityApi();
  const level = useRef(0);
  return (dt: number) => {
    const { kpis, reducedMotion } = api.getState();
    const want = (kpis.recession ?? 0) > 0 ? 1 : 0;
    level.current = reducedMotion ? want : level.current + (want - level.current) * (1 - Math.exp(-dt * 0.8));
    return level.current;
  };
}

export function StormClouds() {
  const storm = useStorm();
  const group = useRef<THREE.Group>(null);
  const material = useMemo(() => new THREE.MeshLambertMaterial({ color: CLOUD.calm, flatShading: true, transparent: true, opacity: 0.92 }), []);
  const puffs: [number, number, number, number][] = [[-1, 11, -1, 1.6], [0.6, 11.4, 0, 1.3], [-2.4, 10.8, 0.4, 1.1], [1.6, 10.9, -1.2, 1], [0.2, 10.6, 1.4, 1.2], [-1.8, 11.5, -2, 1.1]];
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const k = storm(dt);
    material.color.copy(CLOUD.calm).lerp(CLOUD.storm, k);
    g.scale.setScalar(1 + 0.6 * k);
    g.children.forEach((c, i) => (c.visible = i < 4 || k > 0.05));
  });
  return (
    <group ref={group} position={[0, 11, 0]}>
      {puffs.map(([x, y, z, s], i) => (
        <mesh key={i} geometry={GEO.sphere} material={material} position={[x, y - 11, z]} scale={s} raycast={noRaycast} />
      ))}
    </group>
  );
}

/** A bank of dark clouds circling the city while the recession lasts. */
export function StormFront() {
  const storm = useStorm();
  const time = useLivingTime();
  const group = useRef<THREE.Group>(null);
  const angle = useRef(0);
  const clusters = useMemo(
    () =>
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 9) * Math.PI * 2;
        const r = 30 + (i % 3) * 9;
        return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 21 + (i % 2) * 2.5, s: 2.6 + (i % 3) * 0.7 };
      }),
    [],
  );
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const k = storm(dt);
    angle.current += time(dt).step * 0.04;
    g.rotation.y = angle.current;
    g.visible = k > 0.01;
    FRONT_MAT.opacity = 0.82 * k;
    g.scale.setScalar(0.6 + 0.4 * k);
  });
  return (
    <group position={[PLAZA[0], 0, PLAZA[1]]}>
      <group ref={group} visible={false}>
        {clusters.map((c, i) => (
          <group key={i} position={[c.x, c.y, c.z]}>
            {[[0, 0, 0, 1], [1.3, -0.3, 0.5, 0.75], [-1.2, -0.2, -0.4, 0.8], [0.3, 0.5, -0.9, 0.7]].map(([x, y, z, s], j) => (
              <mesh key={j} geometry={GEO.sphere} material={FRONT_MAT} position={[x * c.s, y * c.s, z * c.s]} scale={s * c.s} raycast={noRaycast} />
            ))}
          </group>
        ))}
      </group>
    </group>
  );
}
