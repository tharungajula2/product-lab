'use client';

import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { useStore } from 'zustand';
import { daylight } from '../sim/loop';
import { useCityApi, type CameraCmd, type CityStoreApi } from '../store';
import { GEO, GLOW, mat, noRaycast } from './prims';

// The shared 3D stage: orthographic isometric camera, orbit controls with eased flights,
// day/night from the sim clock, projected labels, hover ring and the "read" glows.
// The city supplies its static world and ambient life as children.

const ISO_EL = Math.atan(1 / Math.SQRT2);
const HOME_AZ = Math.PI / 4;
const DIST = 260;

interface ControlsLike {
  target: THREE.Vector3;
  update: () => void;
  autoRotate: boolean;
  autoRotateSpeed: number;
  minZoom: number;
  maxZoom: number;
  addEventListener: (t: 'start', f: () => void) => void;
  removeEventListener: (t: 'start', f: () => void) => void;
}

interface Pose {
  target: THREE.Vector3;
  zoom: number;
  az: number;
  el: number;
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function readPose(camera: THREE.OrthographicCamera, controls: ControlsLike): Pose {
  const off = camera.position.clone().sub(controls.target);
  return { target: controls.target.clone(), zoom: camera.zoom, az: Math.atan2(off.x, off.z), el: Math.asin(THREE.MathUtils.clamp(off.y / off.length(), -1, 1)) };
}

function applyPose(p: Pose, camera: THREE.OrthographicCamera, controls: ControlsLike) {
  const off = new THREE.Vector3(Math.sin(p.az) * Math.cos(p.el), Math.sin(p.el), Math.cos(p.az) * Math.cos(p.el)).multiplyScalar(DIST);
  controls.target.copy(p.target);
  camera.position.copy(p.target).add(off);
  camera.zoom = p.zoom;
  camera.updateProjectionMatrix();
  controls.update();
}

/** Zoom (pixels per world unit) at which the city's bounds fit the canvas, leaving room for the HUD. */
function fitZoom(api: CityStoreApi, w: number, h: number, full: boolean) {
  const { bounds } = api.getState().layout;
  const right = new THREE.Vector3(Math.cos(HOME_AZ), 0, -Math.sin(HOME_AZ));
  const fwd = new THREE.Vector3(Math.sin(HOME_AZ), 0, Math.cos(HOME_AZ));
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const x of [bounds.minX, bounds.maxX])
    for (const z of [bounds.minZ, bounds.maxZ])
      for (const y of [0, 10]) {
        const p = new THREE.Vector3(x, y, z);
        const sx = p.dot(right);
        const sy = y * Math.cos(ISO_EL) - p.dot(fwd) * Math.sin(ISO_EL);
        minX = Math.min(minX, sx); maxX = Math.max(maxX, sx);
        minY = Math.min(minY, sy); maxY = Math.max(maxY, sy);
      }
  const padX = full ? 0 : w < 900 ? 24 : 120;
  const padY = full ? 0 : 170;
  const byW = (w - padX) / (maxX - minX);
  const byH = (h - padY) / (maxY - minY);
  // Portrait phones: fitting the full width leaves the city a thin strip, so crop the sides instead (pan reaches them).
  const zoom = !full && w < h ? Math.min(byH, byW * 1.7) : Math.min(byW, byH);
  return Math.max(1.2, zoom);
}

function CameraRig() {
  const api = useCityApi();
  const controls = useThree((s) => s.controls) as unknown as ControlsLike | null;
  const invalidate = useThree((s) => s.invalidate);
  const size = useThree((s) => s.size);
  const queue = useRef<(CameraCmd | { kind: 'cinema' })[]>([{ kind: 'fit' }]);
  const fly = useRef<{ from: Pose; to: Pose; t: number; dur: number } | null>(null);
  const { bounds } = api.getState().layout;
  const centre: [number, number] = [(bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2];

  useEffect(
    () =>
      api.subscribe((s, prev) => {
        if (s.camera && s.camera !== prev.camera) queue.current.push(s.camera.cmd);
        if (s.mode !== prev.mode) {
          if (s.mode === 'cinematic') queue.current.push({ kind: 'cinema' });
          else if (prev.mode === 'cinematic') queue.current.push({ kind: 'reset' });
        }
        invalidate();
      }),
    [api, invalidate],
  );

  useEffect(() => {
    if (!controls) return;
    const cancel = () => {
      fly.current = null;
    };
    controls.addEventListener('start', cancel);
    return () => controls.removeEventListener('start', cancel);
  }, [controls]);

  // Two-finger twist turns the city (orbit controls only pinch and pan with two fingers).
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    if (!controls) return;
    const el = gl.domElement;
    let last: number | null = null;
    const angle = (e: TouchEvent) => Math.atan2(e.touches[1].clientY - e.touches[0].clientY, e.touches[1].clientX - e.touches[0].clientX);
    const onStart = (e: TouchEvent) => {
      last = e.touches.length === 2 ? angle(e) : null;
    };
    const onMove = (e: TouchEvent) => {
      if (e.touches.length !== 2 || last === null) return;
      const a = angle(e);
      const d = wrap(a - last);
      last = a;
      if (Math.abs(d) < 0.002) return;
      const off = camera.position.clone().sub(controls.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), d);
      camera.position.copy(controls.target).add(off);
      controls.update();
      invalidate();
    };
    const onEnd = (e: TouchEvent) => {
      last = e.touches.length === 2 ? angle(e) : null;
    };
    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: true });
    el.addEventListener('touchend', onEnd, { passive: true });
    el.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, [controls, gl, camera, invalidate]);

  // Re-frame when the stage changes size, unless a show mode owns the camera.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = window.setTimeout(() => {
      if (api.getState().mode === 'explore') queue.current.push({ kind: 'reset' });
      invalidate();
    }, 120);
    return () => window.clearTimeout(t);
  }, [size.width, size.height, api, invalidate]);

  useFrame((state, dt) => {
    // Read the controls from the frame state, so nothing captured at render time is mutated.
    const controls = state.controls as unknown as ControlsLike | null;
    if (!controls) return;
    const camera = state.camera as THREE.OrthographicCamera;
    const { mode, reducedMotion } = api.getState();
    controls.autoRotate = mode === 'cinematic' && !reducedMotion;
    controls.autoRotateSpeed = 0.4;
    const fit = fitZoom(api, state.size.width, state.size.height, false);
    const home = new THREE.Vector3(centre[0], 0, centre[1]);
    // Zoom and pan limits follow the fitted view, so the city can never be lost off screen.
    controls.minZoom = fit * 0.5;
    controls.maxZoom = fit * 8;
    const t = controls.target;
    const cx = THREE.MathUtils.clamp(t.x, bounds.minX, bounds.maxX);
    const cz = THREE.MathUtils.clamp(t.z, bounds.minZ, bounds.maxZ);
    if (cx !== t.x || cz !== t.z) {
      camera.position.x += cx - t.x;
      camera.position.z += cz - t.z;
      t.set(cx, t.y, cz);
    }
    for (const c of queue.current.splice(0)) {
      const base = fly.current?.to ?? readPose(camera, controls);
      const go = (to: Partial<Pose>, dur: number) => {
        fly.current = { from: readPose(camera, controls), to: { ...base, ...to }, t: 0, dur: reducedMotion ? 0.001 : dur };
      };
      if (c.kind === 'fit') applyPose({ target: home, zoom: fit, az: HOME_AZ, el: ISO_EL }, camera, controls);
      else if (c.kind === 'zoomIn') go({ zoom: Math.min(fit * 8, base.zoom * 1.35) }, 0.4);
      else if (c.kind === 'zoomOut') go({ zoom: Math.max(fit * 0.5, base.zoom / 1.35) }, 0.4);
      else if (c.kind === 'rotateLeft') go({ az: base.az + Math.PI / 4 }, 0.7);
      else if (c.kind === 'rotateRight') go({ az: base.az - Math.PI / 4 }, 0.7);
      else if (c.kind === 'reset') go({ target: home, zoom: fit, az: HOME_AZ, el: ISO_EL }, 1.1);
      else if (c.kind === 'focus') go({ target: new THREE.Vector3(c.x, 0, c.z), zoom: Math.max(Math.min(base.zoom, fit * 4), fit * 2.6) }, 1.1);
      else if (c.kind === 'shot') {
        const s = c.shot;
        go({ target: new THREE.Vector3(s.x, 0, s.z), zoom: fit * s.zoom, az: HOME_AZ + (s.az ?? 0), el: s.el ?? ISO_EL }, c.dur ?? 2);
      } else if (c.kind === 'cinema') {
        go({ target: home, zoom: fitZoom(api, state.size.width, state.size.height, true) * 1.05, el: 0.5 }, 2.4);
      }
    }
    const f = fly.current;
    if (!f) return;
    f.t = Math.min(1, f.t + dt / f.dur);
    const e = easeInOut(f.t);
    applyPose(
      {
        target: f.from.target.clone().lerp(f.to.target, e),
        zoom: Math.exp(THREE.MathUtils.lerp(Math.log(f.from.zoom), Math.log(f.to.zoom), e)),
        az: f.from.az + wrap(f.to.az - f.from.az) * e,
        el: THREE.MathUtils.lerp(f.from.el, f.to.el, e),
      },
      camera,
      controls,
    );
    if (f.t >= 1) fly.current = null;
    else invalidate();
  });
  return null;
}

const SKY = { day: new THREE.Color('#f1e4cc'), dusk: new THREE.Color('#f0b47e'), night: new THREE.Color('#18203a') };
const SUN = { day: new THREE.Color('#fff2dc'), dusk: new THREE.Color('#ffb070'), moon: new THREE.Color('#9fb2e0') };
const HEMI = { sky: new THREE.Color('#fff8ec'), skyNight: new THREE.Color('#4a5a8a'), ground: new THREE.Color('#d8c7a4'), groundNight: new THREE.Color('#252a3e') };
const WHITE = new THREE.Color('#ffffff');
const INK = new THREE.Color('#2a2418');

/** Sun, sky and night glow from the sim clock. Sky colour is painted by the stage behind a transparent canvas. */
function DayNight() {
  const api = useCityApi();
  const lite = useStore(api, (s) => s.lite);
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const bg = useMemo(() => new THREE.Color(), []);
  const tmp = useMemo(() => new THREE.Color(), []);
  const last = useRef('');
  useFrame(({ gl }) => {
    const { runtime } = api.getState();
    if (!sun.current || !hemi.current) return;
    const { meta } = api.getState();
    const hour = meta.hour ?? (meta.night ? 23 : (runtime.sim.minutes(runtime.state) % 1440) / 60);
    const day = daylight(hour);
    const d = (hour - 6) / 13;
    const up = d > 0 && d < 1;
    const el = up ? Math.sin(Math.PI * d) : 0;
    const dusk = up ? day * (1 - Math.min(1, Math.max(0, (el - 0.1) / 0.35))) : 0;
    if (up) sun.current.position.set(Math.cos(Math.PI * d) * 120, 30 + el * 120, 70);
    else sun.current.position.set(-60, 120, 80);
    sun.current.intensity = up ? 0.5 + 2.1 * day : 0.7;
    sun.current.color.copy(up ? SUN.day : SUN.moon).lerp(SUN.dusk, dusk);
    hemi.current.intensity = 1.0 + 0.6 * day;
    hemi.current.color.copy(HEMI.skyNight).lerp(HEMI.sky, day);
    hemi.current.groundColor.copy(HEMI.groundNight).lerp(HEMI.ground, day);
    GLOW.window.emissiveIntensity = (1 - day) * 1.15;
    GLOW.lamp.emissiveIntensity = (1 - day) * 2.4;
    GLOW.pool.opacity = (1 - day) * 0.5;
    bg.copy(SKY.night).lerp(SKY.day, day).lerp(SKY.dusk, dusk * 0.8);
    const sky = `#${bg.getHexString()}`;
    if (sky !== last.current) {
      last.current = sky;
      const stage = gl.domElement.closest('.city-stage') as HTMLElement | null;
      if (stage) {
        stage.style.setProperty('--sky', sky);
        stage.style.setProperty('--sky-hi', `#${tmp.copy(bg).lerp(WHITE, 0.35).getHexString()}`);
        stage.style.setProperty('--sky-lo', `#${tmp.copy(bg).lerp(INK, 0.14).getHexString()}`);
      }
    }
  });
  return (
    <>
      <hemisphereLight ref={hemi} args={['#fff8ec', '#d8c7a4', 1.5]} />
      <directionalLight
        ref={sun}
        castShadow
        position={[80, 120, 70]}
        intensity={2.4}
        shadow-mapSize={lite ? [1024, 1024] : [2048, 2048]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.1}
        shadow-camera-left={-110}
        shadow-camera-right={110}
        shadow-camera-top={90}
        shadow-camera-bottom={-90}
        shadow-camera-near={1}
        shadow-camera-far={420}
      />
    </>
  );
}

/**
 * Positions the HTML labels over their districts every frame, as name pills (number + name).
 * A name only opens where it clears every other label, so pills never overlap at any zoom;
 * the hovered or selected district always shows its name.
 */
function LabelProjector({ anchors }: { anchors: Record<string, [number, number, number]> }) {
  const api = useCityApi();
  const v = useMemo(() => new THREE.Vector3(), []);
  const scratch = useRef({ pts: new Map<string, { x: number; y: number; w: number; vis: boolean }>(), open: [] as [number, number, number, number][] });
  useFrame(({ camera, size }) => {
    const { runtime, hovered, selected, layout } = api.getState();
    const { pts, open } = scratch.current;
    pts.clear();
    open.length = 0;
    for (const [id, el] of runtime.labels) {
      const a = anchors[id] ?? [layout.districts[id]?.x ?? 0, 8, layout.districts[id]?.z ?? 0];
      v.set(a[0], a[1], a[2]).project(camera);
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      const vis = !(x < -40 || x > size.width + 40 || y < -20 || y > size.height + 20);
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.style.visibility = vis ? 'visible' : 'hidden';
      pts.set(id, { x, y, w: Number(el.dataset.nw ?? 120), vis });
    }
    const BUBBLE = 13;
    const H = 24;
    const hits = (b: [number, number, number, number], id: string) => {
      for (const o of open) if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) return true;
      for (const [oid, p] of pts) {
        if (oid === id || !p.vis) continue;
        if (b[0] < p.x + BUBBLE && b[2] > p.x - BUBBLE && b[1] < p.y && b[3] > p.y - H) return true;
      }
      return false;
    };
    const order = [...runtime.labels.keys()].sort((m, n) => Number(n === selected || n === hovered) - Number(m === selected || m === hovered));
    for (const id of order) {
      const el = runtime.labels.get(id)!;
      const p = pts.get(id)!;
      const forced = id === hovered || id === selected;
      const box: [number, number, number, number] = [p.x - p.w / 2 - 2, p.y - H, p.x + p.w / 2 + 2, p.y];
      const show = p.vis && (forced || !hits(box, id));
      if (show) open.push(box);
      el.dataset.open = String(show);
    }
  });
  return null;
}

/** Accent ring under the hovered or selected district. */
function HoverRing({ color }: { color: string }) {
  const api = useCityApi();
  const ref = useRef<THREE.Mesh>(null);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }), [color]);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const { hovered, selected, layout, reducedMotion } = api.getState();
    const id = hovered ?? selected;
    const p = id ? layout.districts[id] : null;
    m.visible = !!p;
    if (!p) return;
    const pulse = reducedMotion ? 1 : 1 + Math.sin(clock.elapsedTime * 3) * 0.03;
    m.position.set(p.x, 0.12, p.z);
    m.scale.setScalar((p.r + 1.2) * pulse);
  });
  return <mesh ref={ref} geometry={GEO.ring} material={material} rotation={[-Math.PI / 2, 0, 0]} raycast={noRaycast} renderOrder={2} />;
}

/** Districts light up as you read them: a glowing ground ring and a lantern above each read district. */
function ReadGlows({ color }: { color: string }) {
  const api = useCityApi();
  const read = useStore(api, (s) => s.progress.read);
  const layout = useStore(api, (s) => s.layout);
  const total = useStore(api, (s) => s.meta.districts.length);
  const complete = read.length === total;
  const lantern = useMemo(() => mat(color, { emissive: color, ei: 1.2, rough: 0.4 }), [color]);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false }), [color]);
  const group = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!group.current || api.getState().reducedMotion) return;
    group.current.children.forEach((c, i) => {
      if (c.userData.bob) c.position.y = c.userData.bob + Math.sin(clock.elapsedTime * 1.6 + i) * 0.35;
    });
  });
  return (
    <group ref={group}>
      {read.map((id) => {
        const p = layout.districts[id];
        if (!p) return null;
        const y = 15 + (complete ? 2 : 0);
        return (
          <group key={id}>
            <mesh geometry={GEO.ring} material={ringMat} position={[p.x, 0.1, p.z]} rotation={[-Math.PI / 2, 0, 0]} scale={p.r + 0.6} raycast={noRaycast} />
            <mesh geometry={GEO.sphere} material={lantern} position={[p.x, y, p.z]} scale={0.6} userData={{ bob: y }} raycast={noRaycast} />
          </group>
        );
      })}
    </group>
  );
}

function ReadySignal() {
  const api = useCityApi();
  const frames = useRef(0);
  useEffect(() => () => api.getState().setReady(false), [api]);
  useFrame(() => {
    if (frames.current > 3) return;
    frames.current += 1;
    if (frames.current === 3) api.getState().setReady(true);
  });
  return null;
}

/** Keeps rendering while the sim runs or a show mode is on; renders on demand when paused; stops when the tab is hidden. */
function useFrameloop(api: CityStoreApi): 'always' | 'demand' | 'never' {
  const speed = useStore(api, (s) => s.speed);
  const mode = useStore(api, (s) => s.mode);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const on = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  if (hidden) return 'never';
  return speed > 0 || mode !== 'explore' ? 'always' : 'demand';
}

export function CityCanvas({ children, anchors, label }: { children: ReactNode; anchors: Record<string, [number, number, number]>; label: string }) {
  const api = useCityApi();
  const frameloop = useFrameloop(api);
  const accent = api.getState().meta.accent.hex;
  const centre = api.getState().layout.centre;
  const lite = useStore(api, (s) => s.lite);
  const [dpr] = useState(() => (typeof window === 'undefined' ? 1 : Math.min(lite ? 1.5 : 2, window.devicePixelRatio || 1)));
  return (
    <Canvas
      orthographic
      shadows={lite ? 'basic' : true}
      dpr={dpr}
      frameloop={frameloop}
      camera={{ position: [centre[0] + DIST * 0.58, DIST * 0.58, centre[1] + DIST * 0.58], zoom: 4, near: 1, far: 1200 }}
      gl={{ antialias: true, alpha: true, toneMapping: THREE.NeutralToneMapping, powerPreference: 'high-performance' }}
      onPointerMissed={() => api.getState().select(null, false)}
      aria-label={label}
    >
      <DayNight />
      {children}
      <HoverRing color={accent} />
      <ReadGlows color={accent} />
      <LabelProjector anchors={anchors} />
      <OrbitControls
        makeDefault
        target={[centre[0], 0, centre[1]]}
        enableDamping
        dampingFactor={0.1}
        screenSpacePanning={false}
        minPolarAngle={0.3}
        maxPolarAngle={1.2}
        minZoom={1}
        maxZoom={60}
        mouseButtons={{ LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }}
        touches={{ ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN }}
      />
      <CameraRig />
      <ReadySignal />
    </Canvas>
  );
}

/** Wraps a district's landmark: hover and click select it. */
export function DistrictHit({ id, children }: { id: string; children: ReactNode }) {
  const api = useCityApi();
  return (
    <group
      onPointerOver={(e) => {
        e.stopPropagation();
        api.getState().hover(id);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        api.getState().hover(null);
        document.body.style.cursor = '';
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (e.delta > 6) return; // a pan that ends on a district is not a tap
        api.getState().select(id);
      }}
    >
      {children}
    </group>
  );
}
