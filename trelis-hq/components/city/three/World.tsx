'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useStore } from 'zustand';
import { activeDistrict, useCity, useCityApi, type CityStoreApi } from '../store';
import { labelAnchor } from './parts';
import { env } from './env';
import { flatPlane, glowTexture, noRaycast } from './kit';
import { CameraRig, Controls, DIST } from './rig';
import { Atmosphere, Halos } from './scene';
import { CityModel } from './CityModel';
import { Clouds, Fireflies } from './Life';
import { worldTheme } from './themes';

// The 3D city. Loaded only on city pages, through a dynamic import, so three.js never reaches
// any other page of the site.

/**
 * Hover and selection.
 * Hover (subtle): a soft glow under the building plus a light tint (CityModel).
 * Selection (unmistakable, calm): the building takes its district tint, a solid ring in the
 * district colour hugs its footprint with a slow ripple going out from it, the district gets a
 * thin outline, and a map pin in the district colour with a contrasting rim floats above the
 * roof. The pin keeps the same size on screen at every zoom and draws over the city, so it reads
 * from any angle. Everything uses normal (not additive) blending, so it shows on the light sand
 * by day as well as at night. Reduced motion: no ripple, no bob, no pulse.
 */
const INK = new THREE.Color('#1F2A24');
const WHITE = new THREE.Color('#FFFFFF');

function Highlights() {
  const api = useCityApi();
  const glow = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.Group>(null);
  const ripple = useRef<THREE.Mesh>(null);
  const area = useRef<THREE.Group>(null);
  const pin = useRef<THREE.Group>(null);

  const geo = useMemo(() => {
    const flat = <T extends THREE.BufferGeometry>(g: T) => {
      g.rotateX(-Math.PI / 2);
      return g;
    };
    const head = new THREE.SphereGeometry(1, 28, 18);
    head.translate(0, 2.55, 0);
    const tip = new THREE.ConeGeometry(0.66, 1.9, 28);
    tip.rotateX(Math.PI);
    tip.translate(0, 1.05, 0);
    return {
      band: flat(new THREE.RingGeometry(0.84, 1, 96)),
      edge: flat(new THREE.RingGeometry(1, 1.07, 96)),
      fill: flat(new THREE.CircleGeometry(0.84, 64)),
      thin: flat(new THREE.RingGeometry(0.985, 1, 160)),
      head,
      tip,
    };
  }, []);

  const mats = useMemo(() => {
    const flatMat = (o: number) =>
      new THREE.MeshBasicMaterial({ transparent: true, opacity: o, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    return {
      glow: new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
      band: flatMat(0.95),
      edge: flatMat(0.4),
      fill: flatMat(0.16),
      ripple: flatMat(0),
      area: flatMat(0.5),
      pin: new THREE.MeshBasicMaterial({ toneMapped: false, depthTest: false, depthWrite: false, transparent: true }),
      rim: new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.BackSide, toneMapped: false, depthTest: false, depthWrite: false, transparent: true }),
    };
  }, []);

  useEffect(
    () => () => {
      Object.values(mats).forEach((m) => m.dispose());
      Object.values(geo).forEach((g) => g.dispose());
    },
    [mats, geo],
  );

  useFrame(({ clock, camera }) => {
    const s = api.getState();
    const { layout } = s;
    const n = env.night;
    const still = s.reducedMotion;
    const t = clock.elapsedTime;

    // Hover: a soft glow, deliberately quieter than selection.
    const g = glow.current;
    if (g) {
      const h = s.hovered;
      const b = h && layout.buildings[h];
      const d = h && !b ? layout.districts[h] : null;
      g.visible = !!(b || d);
      const pulse = still ? 1 : 1 + Math.sin(t * 2.2) * 0.05;
      if (b) {
        g.position.set(b.x, b.y + 0.12, b.z);
        g.scale.setScalar(Math.max(b.w, b.d) * 2.6 * pulse);
        mats.glow.color.set(layout.districts[b.districtId].colour);
      } else if (d) {
        g.position.set(d.x, d.y + 0.12, d.z);
        g.scale.setScalar(d.landmark.r * 4.5 * pulse);
        mats.glow.color.set(d.colour);
      }
      mats.glow.opacity = 0.55 + 0.35 * n;
    }

    const f = s.focus;
    const fb = f?.kind === 'building' ? layout.buildings[f.key] : null;
    const did = activeDistrict(s);
    const fd = did ? layout.districts[did] : null;
    const colour = fd?.colour ?? '#2F5A3C';
    for (const m of [mats.band, mats.fill, mats.ripple, mats.area, mats.pin]) m.color.set(colour);
    // The rim and the ring's outer edge: dark ink by day, white at night, for contrast either way.
    mats.edge.color.copy(INK).lerp(WHITE, n);
    mats.edge.opacity = THREE.MathUtils.lerp(0.32, 0.75, n);
    mats.rim.color.copy(WHITE);

    // Footprint ring and ripple under the selected building (or round the selected landmark).
    const r = ring.current, rp = ripple.current;
    const target = fb ? { x: fb.x, y: fb.y, z: fb.z, rr: Math.max(fb.w, fb.d) * 0.74 + 1, top: fb.y + fb.h } : f?.kind === 'district' && fd ? { x: fd.x, y: fd.y, z: fd.z, rr: fd.landmark.r * 1.9 + 1.5, top: fd.y + fd.landmark.h } : null;
    if (r) {
      r.visible = !!target;
      if (target) {
        r.position.set(target.x, target.y + 0.16, target.z);
        r.scale.setScalar(target.rr);
        mats.fill.opacity = THREE.MathUtils.lerp(0.16, 0.24, n);
      }
    }
    if (rp) {
      rp.visible = !!target && !still;
      if (target && !still) {
        const k = (t % 2.6) / 2.6;
        rp.position.set(target.x, target.y + 0.17, target.z);
        rp.scale.setScalar(target.rr * (1 + 0.9 * k));
        mats.ripple.opacity = 0.6 * Math.pow(1 - k, 1.6);
      }
    }

    // The district's outline: thin, full strength when the district is open, quieter for a building.
    const a = area.current;
    if (a) {
      a.visible = !!fd;
      if (fd) {
        a.position.set(fd.x, fd.y + 0.15, fd.z);
        a.scale.setScalar(fd.r + 1.2);
        mats.area.opacity = f?.kind === 'district' ? 0.85 : 0.45;
      }
    }

    // The pin: constant size on screen, floating just above the roof.
    const p = pin.current;
    if (p) {
      p.visible = !!target;
      if (target) {
        const zoom = (camera as THREE.OrthographicCamera).zoom;
        const sc = THREE.MathUtils.clamp(9.5 / zoom, 0.35, 8);
        const bob = still ? 0 : Math.sin(t * 2) * 0.35 * sc;
        p.position.set(target.x, target.top + 0.9 + bob, target.z);
        p.scale.setScalar(sc);
      }
    }
  });

  return (
    <>
      <group ref={area} visible={false}>
        <mesh geometry={geo.thin} material={mats.area} raycast={noRaycast} renderOrder={3} />
      </group>
      <mesh ref={glow} geometry={flatPlane()} material={mats.glow} raycast={noRaycast} renderOrder={4} visible={false} />
      <group ref={ring} visible={false}>
        <mesh geometry={geo.fill} material={mats.fill} raycast={noRaycast} renderOrder={5} />
        <mesh geometry={geo.band} material={mats.band} raycast={noRaycast} renderOrder={6} />
        <mesh geometry={geo.edge} material={mats.edge} raycast={noRaycast} renderOrder={6} />
      </group>
      <mesh ref={ripple} geometry={geo.band} material={mats.ripple} raycast={noRaycast} renderOrder={6} visible={false} />
      <group ref={pin} visible={false}>
        <group scale={1.16} position={[0, -0.32, 0]}>
          <mesh geometry={geo.head} material={mats.rim} raycast={noRaycast} renderOrder={30} />
          <mesh geometry={geo.tip} material={mats.rim} raycast={noRaycast} renderOrder={30} />
        </group>
        <mesh geometry={geo.head} material={mats.pin} raycast={noRaycast} renderOrder={31} />
        <mesh geometry={geo.tip} material={mats.pin} raycast={noRaycast} renderOrder={31} />
      </group>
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
        const p0 = new THREE.Vector3(a.x, a.y + a.landmark.h * 0.7, a.z);
        const p2 = new THREE.Vector3(b.x, b.y + b.landmark.h * 0.7, b.z);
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
const NEAR_MAX = 12;

/**
 * Moves the HTML name pills over their anchors (no React). Only a few pills exist in the DOM:
 * the 12 district pills, plus building pills for the open district, the hovered building and
 * the buildings nearest the camera's centre once zoomed in (chosen here, a few times a second).
 * District pills nudge to a free spot when they would overlap; a building pill that would
 * overlap waits. Building pills fade with distance from the centre of view. When neither the
 * camera nor what is shown has changed, nothing is recomputed or written.
 */
function LabelProjector() {
  const api = useCityApi();
  const v = useMemo(() => new THREE.Vector3(), []);
  const scratch = useRef({
    placed: [] as [number, number, number, number][],
    sig: new Float64Array(20),
    lastLabels: 0,
    lastKey: '',
    nextNear: 0,
    written: new WeakMap<HTMLElement, string>(),
  });
  useFrame(({ camera, size, clock, controls }) => {
    const s = api.getState();
    const { runtime, layout, hovered, focus } = s;
    const sc = scratch.current;
    const zoom = (camera as THREE.OrthographicCamera).zoom;
    const near = zoom / env.fit;
    const target = (controls as unknown as { target?: THREE.Vector3 } | null)?.target;

    // Nearby buildings, refreshed a few times a second (they change the DOM, so not every frame).
    if (clock.elapsedTime >= sc.nextNear) {
      sc.nextNear = clock.elapsedTime + 0.35;
      let next: string[] = [];
      if (near > 2.6 && target) {
        const range = Math.min(size.width, size.height) / zoom / 1.6;
        next = Object.values(layout.buildings)
          .map((b) => ({ k: b.key, d: Math.hypot(b.x - target.x, b.z - target.z) }))
          .filter((x) => x.d < range)
          .sort((a, b) => a.d - b.d)
          .slice(0, NEAR_MAX)
          .map((x) => x.k);
      }
      const cur = s.nearLabels;
      if (next.length !== cur.length || next.some((k, i) => k !== cur[i])) api.setState({ nearLabels: next });
    }

    // Skip the whole pass when the view and the shown pills are unchanged.
    const m = camera.matrixWorld.elements, pm = camera.projectionMatrix.elements;
    const sig = [m[0], m[2], m[8], m[10], m[12], m[13], m[14], pm[0], pm[5], pm[12], pm[13], size.width, size.height, zoom];
    let same = runtime.labels.size === sc.lastLabels;
    for (let i = 0; i < sig.length; i++) {
      if (sc.sig[i] !== sig[i]) same = false;
      sc.sig[i] = sig[i];
    }
    const key = `${hovered}|${focus?.kind === 'building' ? focus.key : focus?.kind === 'district' ? focus.id : ''}|${s.nearLabels.join(',')}`;
    if (key !== sc.lastKey) same = false;
    if (same) return;
    sc.lastKey = key;
    sc.lastLabels = runtime.labels.size;

    const ad = activeDistrict(s);
    const fkey = focus?.kind === 'building' ? focus.key : null;
    const fdis = focus?.kind === 'district' ? focus.id : null;
    const placed = sc.placed;
    placed.length = 0;
    const free = (b: [number, number, number, number]) => {
      for (const o of placed) if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) return false;
      return true;
    };
    const write = (el: HTMLElement, vis: boolean, transform?: string, opacity?: string, active?: boolean) => {
      const val = vis ? `${transform}|${opacity}|${active}` : 'hidden';
      if (sc.written.get(el) === val) return;
      sc.written.set(el, val);
      el.style.visibility = vis ? 'visible' : 'hidden';
      if (!vis) return;
      el.style.transform = transform!;
      el.style.opacity = opacity!;
      el.dataset.active = String(active);
    };
    const fade = Math.min(size.width, size.height) / zoom;
    const items: { id: string; el: HTMLElement; x: number; y: number; w: number; pri: number; building: boolean; op: number }[] = [];
    for (const [id, el] of runtime.labels) {
      const building = id.includes('/');
      const b = building ? layout.buildings[id] : null;
      const active = id === hovered || id === fkey || id === fdis;
      if (b && !active && b.districtId === ad && near < 1.5 && !s.nearLabels.includes(id)) {
        write(el, false);
        continue;
      }
      const a = labelAnchor(layout, id);
      v.set(a[0], a[1], a[2]).project(camera);
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      if (x < -60 || x > size.width + 60 || y < -30 || y > size.height + 30 || v.z > 1) {
        write(el, false);
        continue;
      }
      let op = 1;
      if (b && !active && target) {
        const d = Math.hypot(b.x - target.x, b.z - target.z);
        op = THREE.MathUtils.clamp(1 - (d - fade * 0.28) / (fade * 0.4), 0.35, 1);
      }
      items.push({ id, el, x, y, w: Number(el.dataset.nw ?? 120), pri: active ? 0 : building ? (b!.districtId === ad ? 2 : 3) : 1, building, op });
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
        write(it.el, false);
        continue;
      }
      placed.push(hit ?? [it.x - hw, it.y - PILL_H, it.x + hw, it.y]);
      write(it.el, true, `translate3d(${Math.round(it.x + ox)}px, ${Math.round(it.y + oy)}px, 0) translate(-50%, -100%)`, it.op.toFixed(2), it.pri === 0);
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

/** Re-render on any store change (hover, focus, camera commands), since the loop is on demand. */
function DemandBridge() {
  const api = useCityApi();
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => api.subscribe(() => invalidate()), [api, invalidate]);
  return null;
}

/**
 * The frame loop runs on demand: the camera, damping, hover and moves ask for frames as they
 * need them. Between those, a low tick keeps the ambient life moving (12 fps when nothing is
 * selected, 24 fps while a building or district is open). The tick pauses while the pointer or
 * keyboard focus is in the note panel (reading), when the tab is hidden, and with reduced motion.
 */
function AmbientTick() {
  const api = useCityApi();
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let reading = false;
    const inPanel = (el: EventTarget | null) => el instanceof Element && !!el.closest('.city-panel');
    const onOver = (e: PointerEvent) => {
      reading = inPanel(e.target);
    };
    const onFocus = (e: FocusEvent) => {
      reading = inPanel(e.target);
    };
    document.addEventListener('pointerover', onOver, true);
    document.addEventListener('focusin', onFocus, true);
    let timer = 0;
    const loop = () => {
      const s = api.getState();
      const busy = !!s.focus && s.focus.kind !== 'welcome';
      if (!s.reducedMotion && !reading && !document.hidden && s.view === 'city') invalidate();
      timer = window.setTimeout(loop, busy ? 1000 / 24 : 1000 / 12);
    };
    loop();
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerover', onOver, true);
      document.removeEventListener('focusin', onFocus, true);
    };
  }, [api, invalidate]);
  return null;
}

/** Shadows are drawn once into a static shadow map, and again only when the light moves (theme change). */
function StaticShadows() {
  const gl = useThree((s) => s.gl);
  const frames = useRef(0);
  const lastN = useRef(-1);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
  }, [gl]);
  useFrame(() => {
    // The first few frames (everything mounted), then whenever day and night ease.
    if (frames.current < 4) {
      frames.current += 1;
      gl.shadowMap.needsUpdate = true;
    }
    if (env.night !== lastN.current) {
      lastN.current = env.night;
      gl.shadowMap.needsUpdate = true;
    }
  });
  return null;
}

/** Pixel ratio capped at 2 (1.5 on phones); steps down when frames run slow, and back up when there is headroom. */
const DPR_MAX = 2;
const DPR_MAX_LITE = 1.5;
const DPR_MIN = 1;
function AdaptiveDpr({ lite }: { lite: boolean }) {
  const setDpr = useThree((s) => s.setDpr);
  const dpr = useThree((s) => s.viewport.dpr);
  const sample = useRef({ last: 0, sum: 0, n: 0, good: 0 });
  const cap = useMemo(() => (typeof window === 'undefined' ? 1 : Math.min(lite ? DPR_MAX_LITE : DPR_MAX, window.devicePixelRatio || 1)), [lite]);
  useFrame(() => {
    const now = performance.now();
    const s = sample.current;
    const dt = now - s.last;
    s.last = now;
    // Only continuous frames say anything about speed (on-demand gaps are not slowness).
    if (dt <= 0 || dt > 70) return;
    s.sum += dt;
    s.n += 1;
    if (s.n < 45) return;
    const avg = s.sum / s.n;
    s.sum = 0;
    s.n = 0;
    if (avg > 25 && dpr > DPR_MIN) {
      s.good = 0;
      setDpr(Math.max(DPR_MIN, Math.round((dpr - 0.25) * 4) / 4));
    } else if (avg < 15 && dpr < cap) {
      s.good += 1;
      if (s.good >= 4) {
        s.good = 0;
        setDpr(Math.min(cap, dpr + 0.25));
      }
    } else s.good = 0;
  });
  return null;
}

function useFrameloop(api: CityStoreApi): 'demand' | 'never' {
  const shown = useStore(api, (s) => s.view === 'city');
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const on = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return hidden || !shown ? 'never' : 'demand';
}

export default function World() {
  const api = useCityApi();
  const lite = useCity((s) => s.lite);
  const name = useCity((s) => s.city.name);
  const theme = worldTheme(useCity((s) => s.layout.theme));
  // The scenery tones are the theme's; set before any frame reads them.
  env.tones = theme.tones;
  const { Ground, Life } = theme;
  const frameloop = useFrameloop(api);
  const [dpr] = useState(() => (typeof window === 'undefined' ? 1 : Math.min(lite ? DPR_MAX_LITE : DPR_MAX, window.devicePixelRatio || 1)));
  return (
    <Canvas
      orthographic
      shadows={!lite}
      dpr={dpr}
      frameloop={frameloop}
      camera={{ position: [DIST * 0.58, DIST * 0.58, DIST * 0.58], zoom: 2, near: 1, far: 1600 }}
      gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping, powerPreference: 'high-performance' }}
      onPointerMissed={() => api.getState().hover(null)}
      aria-label={`3D model of ${name}. Use the Directory or Reading mode to reach every building with the keyboard.`}
      role="img"
    >
      <Atmosphere />
      <Ground />
      <Halos />
      <CityModel />
      <Life />
      <Clouds />
      <Fireflies />
      <Highlights />
      <LinkArcs />
      <LabelProjector />
      <Controls />
      <CameraRig />
      <ReadySignal />
      <DemandBridge />
      <AmbientTick />
      <AdaptiveDpr lite={lite} />
      {lite ? null : <StaticShadows />}
    </Canvas>
  );
}
