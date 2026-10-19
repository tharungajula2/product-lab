'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useStore } from 'zustand';
import { activeDistrict, useCity, useCityApi, type CityStoreApi } from '../store';
import { labelAnchor } from './parts';
import { env } from './env';
import { fadeTexture, flatPlane, glowTexture, noRaycast } from './kit';
import { CameraRig, Controls, DIST } from './rig';
import { Atmosphere, Ground, Halos } from './scene';
import { CityModel } from './CityModel';
import { Clouds, Fireflies, Traffic } from './Life';

// The 3D city. Loaded only on city pages, through a dynamic import, so three.js never reaches
// any other page of the site.

/** Soft glow under what is hovered or focused, and a beacon of light over the focused building. */
function Highlights() {
  const api = useCityApi();
  const glow = useRef<THREE.Mesh>(null);
  const beacon = useRef<THREE.Mesh>(null);
  const area = useRef<THREE.Mesh>(null);
  const mats = useMemo(
    () => ({
      glow: new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
      area: new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
      beacon: new THREE.MeshBasicMaterial({ map: fadeTexture(), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide }),
    }),
    [],
  );
  const beaconGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true);
    g.translate(0, 0.5, 0);
    return g;
  }, []);
  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose());
      beaconGeo.dispose();
    },
    [mats, beaconGeo],
  );
  useFrame(({ clock }) => {
    const s = api.getState();
    const { layout } = s;
    const pulse = s.reducedMotion ? 1 : 1 + Math.sin(clock.elapsedTime * 2.2) * 0.05;
    const n = env.night;
    // Hover glow
    const g = glow.current;
    if (g) {
      const h = s.hovered;
      const b = h && layout.buildings[h];
      const d = h && !b ? layout.districts[h] : null;
      g.visible = !!(b || d);
      if (b) {
        g.position.set(b.x, 0.12, b.z);
        g.scale.setScalar(Math.max(b.w, b.d) * 2.6 * pulse);
        mats.glow.color.set(layout.districts[b.districtId].colour);
      } else if (d) {
        g.position.set(d.x, 0.12, d.z);
        g.scale.setScalar(d.landmark.r * 4.5 * pulse);
        mats.glow.color.set(d.colour);
      }
      mats.glow.opacity = 0.55 + 0.35 * n;
    }
    // Focus: a beacon over the building, a wash over the district
    const f = s.focus;
    const fb = f?.kind === 'building' ? layout.buildings[f.key] : null;
    const did = activeDistrict(s);
    const fd = did ? layout.districts[did] : null;
    const bc = beacon.current;
    if (bc) {
      bc.visible = !!fb;
      if (fb) {
        bc.position.set(fb.x, 0, fb.z);
        const r = Math.max(fb.w, fb.d) * 0.62;
        bc.scale.set(r, fb.h + 22, r);
        mats.beacon.color.set(layout.districts[fb.districtId].colour);
        mats.beacon.opacity = (0.32 + 0.3 * n) * (s.reducedMotion ? 1 : 0.85 + Math.sin(clock.elapsedTime * 1.6) * 0.15);
      }
    }
    const ar = area.current;
    if (ar) {
      ar.visible = !!fd;
      if (fd) {
        ar.position.set(fd.x, 0.07, fd.z);
        ar.scale.setScalar(fd.r * 2.7);
        mats.area.color.set(fd.colour);
        mats.area.opacity = 0.16 + 0.22 * n;
      }
    }
  });
  return (
    <>
      <mesh ref={area} geometry={flatPlane()} material={mats.area} raycast={noRaycast} renderOrder={3} visible={false} />
      <mesh ref={glow} geometry={flatPlane()} material={mats.glow} raycast={noRaycast} renderOrder={4} visible={false} />
      <mesh ref={beacon} geometry={beaconGeo} material={mats.beacon} raycast={noRaycast} renderOrder={5} visible={false} />
    </>
  );
}

/** Arcs of light from the focused district to the districts it connects to, with sparks travelling along. */
function LinkArcs() {
  const api = useCityApi();
  const did = useStore(api, (s) => activeDistrict(s));
  const layout = useCity((s) => s.layout);
  const district = useCity((s) => (did ? s.byDistrict[did] : null));
  const arcs = useMemo(() => {
    if (!district) return [];
    const a = layout.districts[district.id];
    return district.links
      .map((id) => layout.districts[id])
      .filter(Boolean)
      .map((b) => {
        const dist = Math.hypot(b.x - a.x, b.z - a.z);
        const p0 = new THREE.Vector3(a.x, a.landmark.h * 0.7, a.z);
        const p2 = new THREE.Vector3(b.x, b.landmark.h * 0.7, b.z);
        const p1 = p0.clone().lerp(p2, 0.5).setY(Math.max(p0.y, p2.y) + 10 + dist * 0.18);
        const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
        const geo = new THREE.TubeGeometry(curve, 48, 0.28, 6, false);
        return { curve, geo, colour: a.colour };
      });
  }, [district, layout]);
  const mats = useMemo(
    () => ({
      line: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
      spark: new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
    }),
    [],
  );
  const sparkGeo = useMemo(() => new THREE.IcosahedronGeometry(0.55, 1), []);
  useEffect(() => () => arcs.forEach((a) => a.geo.dispose()), [arcs]);
  useEffect(
    () => () => {
      mats.line.dispose();
      mats.spark.dispose();
      sparkGeo.dispose();
    },
    [mats, sparkGeo],
  );
  const sparks = useRef<(THREE.Mesh | null)[]>([]);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const s = api.getState();
    if (arcs[0]) mats.line.color.set(arcs[0].colour);
    mats.line.opacity = (0.32 + 0.3 * env.night) * (s.reducedMotion ? 1 : 0.85 + Math.sin(clock.elapsedTime * 2) * 0.15);
    arcs.forEach((a, i) => {
      const m = sparks.current[i];
      if (!m) return;
      const t = s.reducedMotion ? 0.5 : (clock.elapsedTime * 0.28 + i * 0.37) % 1;
      a.curve.getPoint(t, tmp);
      m.position.copy(tmp);
    });
  });
  if (!arcs.length) return null;
  return (
    <group>
      {arcs.map((a, i) => (
        <group key={i}>
          <mesh geometry={a.geo} material={mats.line} raycast={noRaycast} renderOrder={6} />
          <mesh
            ref={(m) => {
              sparks.current[i] = m;
            }}
            geometry={sparkGeo}
            material={mats.spark}
            raycast={noRaycast}
          />
        </group>
      ))}
    </group>
  );
}

const PILL_H = 26;

/**
 * Moves the HTML name pills over their anchors every frame (no React). District pills always
 * show and nudge to a free spot when they would overlap. Building pills show for the hovered or
 * focused building, for the whole focused district once zoomed in, and everywhere when close;
 * a building pill that would overlap simply waits.
 */
function LabelProjector() {
  const api = useCityApi();
  const v = useMemo(() => new THREE.Vector3(), []);
  const scratch = useRef({ placed: [] as [number, number, number, number][] });
  useFrame(({ camera, size }) => {
    const s = api.getState();
    const { runtime, layout, hovered, focus } = s;
    const zoom = (camera as THREE.OrthographicCamera).zoom;
    const near = zoom / env.fit;
    const ad = activeDistrict(s);
    const fkey = focus?.kind === 'building' ? focus.key : null;
    const fdis = focus?.kind === 'district' ? focus.id : null;
    const placed = scratch.current.placed;
    placed.length = 0;
    const free = (b: [number, number, number, number]) => {
      for (const o of placed) if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) return false;
      return true;
    };
    const items: { id: string; el: HTMLElement; x: number; y: number; w: number; pri: number; building: boolean }[] = [];
    for (const [id, el] of runtime.labels) {
      const building = id.includes('/');
      const b = building ? layout.buildings[id] : null;
      let want = true;
      if (b) want = id === hovered || id === fkey || (b.districtId === ad && near > 1.7) || near > 3.4;
      if (!want) {
        if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden';
        continue;
      }
      const a = labelAnchor(layout, id);
      v.set(a[0], a[1], a[2]).project(camera);
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      if (x < -60 || x > size.width + 60 || y < -30 || y > size.height + 30 || v.z > 1) {
        el.style.visibility = 'hidden';
        continue;
      }
      const active = id === hovered || id === fkey || id === fdis;
      items.push({ id, el, x, y, w: Number(el.dataset.nw ?? 120), pri: active ? 0 : building ? (b!.districtId === ad ? 2 : 3) : 1, building });
    }
    items.sort((p, q) => p.pri - q.pri || q.y - p.y);
    for (const it of items) {
      const hw = it.w / 2 + 3;
      const tries: [number, number][] = it.building ? [[0, 0], [0, -PILL_H]] : [[0, 0], [0, -PILL_H], [hw + 4, -PILL_H / 2], [-hw - 4, -PILL_H / 2], [0, -PILL_H * 2], [0, PILL_H]];
      let hit: [number, number, number, number] | null = null;
      let ox = 0, oy = 0;
      for (const [tx, ty] of tries) {
        const box: [number, number, number, number] = [it.x + tx - hw, it.y + ty - PILL_H, it.x + tx + hw, it.y + ty];
        if (it.pri === 0 || free(box)) {
          hit = box;
          ox = tx;
          oy = ty;
          break;
        }
      }
      if (!hit && it.building) {
        it.el.style.visibility = 'hidden';
        continue;
      }
      placed.push(hit ?? [it.x - hw, it.y - PILL_H, it.x + hw, it.y]);
      it.el.style.visibility = 'visible';
      it.el.style.transform = `translate3d(${(it.x + ox).toFixed(1)}px, ${(it.y + oy).toFixed(1)}px, 0) translate(-50%, -100%)`;
      it.el.dataset.active = String(it.pri === 0);
    }
  });
  return null;
}

function ReadySignal() {
  const api = useCityApi();
  const frames = useRef(0);
  useEffect(() => () => api.setState({ ready: false }), [api]);
  useFrame(({ invalidate }) => {
    if (frames.current > 3) return;
    frames.current += 1;
    if (frames.current === 3) api.setState({ ready: true });
    else invalidate();
  });
  return null;
}

/** Re-render on any store change when the frame loop is on demand (reduced motion). */
function DemandBridge() {
  const api = useCityApi();
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => api.subscribe(() => invalidate()), [api, invalidate]);
  return null;
}

function useFrameloop(api: CityStoreApi): 'always' | 'demand' | 'never' {
  const reduced = useStore(api, (s) => s.reducedMotion);
  const shown = useStore(api, (s) => s.view === 'city');
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const on = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  if (hidden || !shown) return 'never';
  return reduced ? 'demand' : 'always';
}

export default function World() {
  const api = useCityApi();
  const lite = useCity((s) => s.lite);
  const name = useCity((s) => s.city.name);
  const frameloop = useFrameloop(api);
  const [dpr] = useState(() => (typeof window === 'undefined' ? 1 : Math.min(lite ? 1.5 : 2, window.devicePixelRatio || 1)));
  return (
    <Canvas
      orthographic
      shadows={!lite}
      dpr={dpr}
      frameloop={frameloop}
      camera={{ position: [DIST * 0.58, DIST * 0.58, DIST * 0.58], zoom: 2, near: 1, far: 1600 }}
      gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping, powerPreference: 'high-performance' }}
      onPointerMissed={() => api.getState().hover(null)}
      aria-label={`3D model of ${name}. Use the Directory, Brain view or Reading mode to reach every building with the keyboard.`}
      role="img"
    >
      <Atmosphere />
      <Ground />
      <Halos />
      <CityModel />
      <Traffic />
      <Clouds />
      <Fireflies />
      <Highlights />
      <LinkArcs />
      <LabelProjector />
      <Controls />
      <CameraRig />
      <ReadySignal />
      <DemandBridge />
    </Canvas>
  );
}
