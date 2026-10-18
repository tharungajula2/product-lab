'use client';

import { OrbitControls } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { useStore } from 'zustand';
import { daylight } from '../sim/loop';
import { useCityApi, type CameraCmd, type CityStoreApi } from '../store';
import { GLOW, noRaycast } from './prims';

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

/** Space the HUD panels take on each side of the stage, in pixels: the world is framed between them. */
interface Insets {
  t: number;
  r: number;
  b: number;
  l: number;
}
const NO_INSETS: Insets = { t: 0, r: 0, b: 0, l: 0 };

/** Measures the HUD panels marked `data-hud="top" | "bottom" | "right"`, plus headroom for the name pills. */
function measureInsets(canvas: HTMLElement): Insets {
  const stage = canvas.closest('.city-stage');
  if (!stage) return { t: 60, r: 12, b: 60, l: 12 };
  const sr = stage.getBoundingClientRect();
  const out: Insets = { t: 12, r: 12, b: 12, l: 12 };
  stage.querySelectorAll<HTMLElement>('[data-hud]').forEach((el) => {
    const rc = el.getBoundingClientRect();
    if (!rc.width || !rc.height) return;
    const k = el.dataset.hud;
    if (k === 'top') out.t = Math.max(out.t, rc.bottom - sr.top + 8);
    else if (k === 'bottom') out.b = Math.max(out.b, sr.bottom - rc.top + 8);
    else if (k === 'right') out.r = Math.max(out.r, sr.right - rc.left + 8);
  });
  out.t += 30; // pills stand above the tallest landmarks
  return out;
}

/** The ground target that puts world point `c` at the centre of the framed area (not the canvas centre). */
function framed(c: THREE.Vector3, zoom: number, az: number, el: number, ins: Insets): THREE.Vector3 {
  const dx = (ins.l - ins.r) / 2;
  const dy = (ins.t - ins.b) / 2;
  const right = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az));
  const away = new THREE.Vector3(-Math.sin(az), 0, -Math.cos(az));
  const a = dx / zoom;
  const b = -dy / (zoom * Math.max(0.2, Math.sin(el)));
  return c.clone().addScaledVector(right, -a).addScaledVector(away, -b);
}

/** Zoom (pixels per world unit) at which the city's bounds fit between the HUD panels. */
function fitZoom(api: CityStoreApi, w: number, h: number, full: boolean, ins: Insets = NO_INSETS) {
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
  const fw = Math.max(120, w - (full ? 0 : ins.l + ins.r));
  const fh = Math.max(120, h - (full ? 0 : ins.t + ins.b));
  const byW = fw / (maxX - minX);
  const byH = fh / (maxY - minY);
  // Portrait phones: fitting the full width leaves the city a thin strip, so crop the sides instead (pan reaches them).
  const zoom = !full && w < h ? Math.min(byH, byW * 1.6) : Math.min(byW, byH);
  return Math.max(1.2, zoom);
}

function CameraRig() {
  const api = useCityApi();
  const controls = useThree((s) => s.controls) as unknown as ControlsLike | null;
  const invalidate = useThree((s) => s.invalidate);
  const size = useThree((s) => s.size);
  const queue = useRef<(CameraCmd | { kind: 'cinema' })[]>([{ kind: 'fit' }]);
  const insets = useRef<Insets | null>(null);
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
      insets.current = null;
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
    if (queue.current.length || !insets.current) insets.current = measureInsets(state.gl.domElement);
    const ins = insets.current;
    const fit = fitZoom(api, state.size.width, state.size.height, false, ins);
    const mid = new THREE.Vector3(centre[0], 0, centre[1]);
    const home = framed(mid, fit, HOME_AZ, ISO_EL, ins);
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
      if (c.kind === 'fit') {
        // Opening shot: a short eased fly-in from high and wide. Skipped with reduced motion; any tap or drag cancels it.
        if (reducedMotion) applyPose({ target: home, zoom: fit, az: HOME_AZ, el: ISO_EL }, camera, controls);
        else {
          applyPose({ target: mid, zoom: fit * 0.55, az: HOME_AZ - 0.7, el: 1.1 }, camera, controls);
          fly.current = { from: readPose(camera, controls), to: { target: home, zoom: fit, az: HOME_AZ, el: ISO_EL }, t: 0, dur: 3.4 };
        }
      }
      else if (c.kind === 'zoomIn') go({ zoom: Math.min(fit * 8, base.zoom * 1.35) }, 0.4);
      else if (c.kind === 'zoomOut') go({ zoom: Math.max(fit * 0.5, base.zoom / 1.35) }, 0.4);
      else if (c.kind === 'rotateLeft') go({ az: base.az + Math.PI / 4 }, 0.7);
      else if (c.kind === 'rotateRight') go({ az: base.az - Math.PI / 4 }, 0.7);
      else if (c.kind === 'reset') go({ target: home, zoom: fit, az: HOME_AZ, el: ISO_EL }, 1.1);
      else if (c.kind === 'focus') {
        const z = Math.max(Math.min(base.zoom, fit * 4), fit * 2.6);
        go({ target: framed(new THREE.Vector3(c.x, 0, c.z), z, base.az, base.el, ins), zoom: z }, 1.1);
      }
      else if (c.kind === 'shot') {
        const s = c.shot;
        const az = HOME_AZ + (s.az ?? 0), el = s.el ?? ISO_EL;
        go({ target: framed(new THREE.Vector3(s.x, 0, s.z), fit * s.zoom, az, el, ins), zoom: fit * s.zoom, az, el }, c.dur ?? 2);
      } else if (c.kind === 'cinema') {
        go({ target: mid, zoom: fitZoom(api, state.size.width, state.size.height, true) * 1.05, el: 0.5 }, 2.4);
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
    const tune = meta.light;
    const day = daylight(hour);
    const d = (hour - 6) / 13;
    const up = d > 0 && d < 1;
    const el = up ? Math.sin(Math.PI * d) : 0;
    const dusk = up ? day * (1 - Math.min(1, Math.max(0, (el - 0.1) / 0.35))) : 0;
    if (up) sun.current.position.set(Math.cos(Math.PI * d) * 120, 30 + el * 120, 70);
    else sun.current.position.set(-60, 120, 80);
    sun.current.intensity = (up ? 0.5 + 2.1 * day : 0.7) * (tune?.sunBoost ?? 1);
    sun.current.color.copy(up ? SUN.day : SUN.moon).lerp(SUN.dusk, dusk);
    if (tune?.sun) sun.current.color.lerp(tmp.set(tune.sun), 0.6);
    hemi.current.intensity = 1.0 + 0.6 * day;
    hemi.current.color.copy(HEMI.skyNight).lerp(HEMI.sky, day);
    hemi.current.groundColor.copy(HEMI.groundNight).lerp(HEMI.ground, day);
    GLOW.window.emissiveIntensity = (1 - day) * 1.15;
    GLOW.lamp.emissiveIntensity = (1 - day) * 2.4;
    GLOW.pool.opacity = (1 - day) * 0.5;
    bg.copy(SKY.night).lerp(SKY.day, day).lerp(SKY.dusk, dusk * 0.8);
    if (tune?.sky) bg.lerp(tmp.set(tune.sky), 0.75 * day);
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
 * Pills that would collide are nudged up, down or sideways to a free spot, so names stay readable
 * at the default camera; only when no spot is free does a pill fold to its number. The hovered or
 * selected district's pill is placed first and takes the city accent.
 */
const PILL_H = 26;
function LabelProjector({ anchors }: { anchors: Record<string, [number, number, number]> }) {
  const api = useCityApi();
  const v = useMemo(() => new THREE.Vector3(), []);
  const scratch = useRef({ pts: new Map<string, { x: number; y: number; w: number; vis: boolean }>(), placed: [] as [number, number, number, number][] });
  useFrame(({ camera, size }) => {
    const { runtime, hovered, selected, layout } = api.getState();
    const { pts, placed } = scratch.current;
    pts.clear();
    placed.length = 0;
    for (const [id, el] of runtime.labels) {
      const a = anchors[id] ?? [layout.districts[id]?.x ?? 0, 8, layout.districts[id]?.z ?? 0];
      v.set(a[0], a[1], a[2]).project(camera);
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height;
      const vis = !(x < -40 || x > size.width + 40 || y < -20 || y > size.height + 20);
      el.style.visibility = vis ? 'visible' : 'hidden';
      pts.set(id, { x, y, w: Number(el.dataset.nw ?? 120), vis });
    }
    const free = (b: [number, number, number, number]) => {
      for (const o of placed) if (b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]) return false;
      return true;
    };
    const active = (id: string) => id === selected || id === hovered;
    const order = [...runtime.labels.keys()].sort((m, n) => Number(active(n)) - Number(active(m)) || pts.get(n)!.y - pts.get(m)!.y);
    for (const id of order) {
      const el = runtime.labels.get(id)!;
      const p = pts.get(id)!;
      let ox = 0, oy = 0, open = true;
      if (p.vis) {
        const hw = p.w / 2 + 3;
        const tries: [number, number][] = [[0, 0], [0, -PILL_H], [hw + 4, -PILL_H / 2], [-hw - 4, -PILL_H / 2], [0, -PILL_H * 2], [hw + 4, PILL_H / 2], [-hw - 4, PILL_H / 2], [0, PILL_H]];
        let hit: [number, number, number, number] | null = null;
        for (const [tx, ty] of tries) {
          const box: [number, number, number, number] = [p.x + tx - hw, p.y + ty - PILL_H, p.x + tx + hw, p.y + ty];
          if (active(id) || free(box)) {
            ox = tx;
            oy = ty;
            hit = box;
            break;
          }
        }
        if (hit) placed.push(hit);
        else {
          open = false;
          placed.push([p.x - 13, p.y - PILL_H, p.x + 13, p.y]);
        }
      }
      el.style.transform = `translate3d(${(p.x + ox).toFixed(1)}px, ${(p.y + oy).toFixed(1)}px, 0) translate(-50%, -100%)`;
      el.dataset.open = String(open);
      el.dataset.active = String(active(id));
    }
  });
  return null;
}

/** Soft radial glow texture, shared by the hover and read glows. */
let glowTex: THREE.Texture | null = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.55, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(cv);
  return glowTex;
}
const glowPlane = (() => {
  const g = new THREE.PlaneGeometry(1, 1);
  g.rotateX(-Math.PI / 2);
  return g;
})();

/** A soft accent glow under the hovered or selected district (no hard rings). */
function HoverGlow({ color }: { color: string }) {
  const api = useCityApi();
  const ref = useRef<THREE.Mesh>(null);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color, map: glowTexture(), transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending }), [color]);
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const { hovered, selected, layout, reducedMotion } = api.getState();
    const id = hovered ?? selected;
    const p = id ? layout.districts[id] : null;
    m.visible = !!p;
    if (!p) return;
    const pulse = reducedMotion ? 1 : 1 + Math.sin(clock.elapsedTime * 2.4) * 0.04;
    m.position.set(p.x, 0.3, p.z);
    m.scale.setScalar((p.r + 3) * 2 * pulse);
  });
  return <mesh ref={ref} geometry={glowPlane} material={material} raycast={noRaycast} renderOrder={2} />;
}

/** Districts glow faintly once read; the pill carries a gold check (see Labels). */
function ReadGlows({ color }: { color: string }) {
  const api = useCityApi();
  const read = useStore(api, (s) => s.progress.read);
  const layout = useStore(api, (s) => s.layout);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ color, map: glowTexture(), transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }), [color]);
  return (
    <group>
      {read.map((id) => {
        const p = layout.districts[id];
        if (!p) return null;
        return <mesh key={id} geometry={glowPlane} material={material} position={[p.x, 0.28, p.z]} scale={(p.r + 2) * 2} raycast={noRaycast} />;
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
  const fog = api.getState().meta.light?.fog;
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
      {fog ? <fog attach="fog" args={fog} /> : null}
      {children}
      <HoverGlow color={accent} />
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
