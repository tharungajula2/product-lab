'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useCityApi, type CameraCmd } from '../store';
import { env, wake } from './env';

// Camera: an orthographic view over a city model with a free orbit camera.
// Mouse: left-drag rotates (around the city centre, or the open building), right- or
// shift-drag pans, wheel zooms toward the pointer. Touch: one finger rotates, two fingers pan and
// pinch. Damping is light, so the city answers at once and settles quickly. The camera never dips
// under the land (elevation 22°–75°) and its target never leaves the disc.
// Keys arrive as camera commands from the city (arrows pan, Q/E rotate, +/- zoom).
// Short eased moves handle building and district focus, the tour and Reset view.
// The HUD panels are kept clear with a camera view offset, so the orbit centre stays on the
// subject while the subject sits in the free space beside the panel.

export const ISO_EL = Math.atan(1 / Math.SQRT2);
export const HOME_AZ = Math.PI / 4;
export const DIST = 420;
/** Vertical angle limits: never below the ground, never straight overhead (22°–75°). */
const MIN_EL = THREE.MathUtils.degToRad(22);
/** Zoom range, relative to the zoom at which the whole disc fits. */
const MIN_ZOOM = 0.85;
/**
 * Street level: 40× the whole-disc zoom shows about 8 m of the city top to bottom, what you see
 * standing 4–6 m from something (the camera is orthographic, so closeness is its zoom, not a distance).
 */
const MAX_ZOOM = 40;
/** Past this zoom (the old limit) the view counts as "close": the pitch eases down and labels thin out. */
const CLOSE_FROM = 8;
/** At full zoom the camera looks down at no more than this (still never below MIN_EL). */
const CLOSE_EL = THREE.MathUtils.degToRad(34);

/** 0 up to the old zoom limit, rising smoothly to 1 at street level. `ratio` = zoom / whole-disc zoom. */
export function closeness(ratio: number) {
  const t = THREE.MathUtils.clamp(Math.log(ratio / CLOSE_FROM) / Math.log(MAX_ZOOM / CLOSE_FROM), 0, 1);
  return t * t * (3 - 2 * t);
}
/** The orbit target stays within this share of the disc's radius. */
const KEEP_IN = 0.78;
const MAX_EL = THREE.MathUtils.degToRad(75);

interface Pose {
  target: THREE.Vector3;
  zoom: number;
  az: number;
  el: number;
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

function readPose(camera: THREE.OrthographicCamera, controls: OrbitControls): Pose {
  const off = camera.position.clone().sub(controls.target);
  return {
    target: controls.target.clone(),
    zoom: camera.zoom,
    az: Math.atan2(off.x, off.z),
    el: Math.asin(THREE.MathUtils.clamp(off.y / off.length(), -1, 1)),
  };
}

function applyPose(p: Pose, camera: THREE.OrthographicCamera, controls: OrbitControls) {
  const el = THREE.MathUtils.clamp(p.el, MIN_EL, MAX_EL);
  const off = new THREE.Vector3(Math.sin(p.az) * Math.cos(el), Math.sin(el), Math.cos(p.az) * Math.cos(el)).multiplyScalar(DIST);
  controls.target.copy(p.target);
  camera.position.copy(p.target).add(off);
  camera.zoom = p.zoom;
  camera.updateProjectionMatrix();
  controls.update();
}

interface Insets {
  t: number;
  r: number;
  b: number;
  l: number;
}

/** Space taken by HUD panels marked data-hud="top|bottom|right|left", in pixels. */
function measureInsets(canvas: HTMLElement): Insets {
  const stage = canvas.closest('.city-stage');
  const out: Insets = { t: 12, r: 12, b: 12, l: 12 };
  if (!stage) return out;
  const sr = stage.getBoundingClientRect();
  stage.querySelectorAll<HTMLElement>('[data-hud]').forEach((el) => {
    const rc = el.getBoundingClientRect();
    if (!rc.width || !rc.height) return;
    const k = el.dataset.hud;
    if (k === 'top') out.t = Math.max(out.t, rc.bottom - sr.top + 8);
    else if (k === 'bottom') out.b = Math.max(out.b, sr.bottom - rc.top + 8);
    else if (k === 'right') out.r = Math.max(out.r, sr.right - rc.left + 8);
    else if (k === 'left') out.l = Math.max(out.l, rc.right - sr.left + 8);
  });
  out.t += 24;
  return out;
}

function fitZoom(radius: number, w: number, h: number, ins: Insets) {
  const fw = Math.max(160, w - ins.l - ins.r);
  const fh = Math.max(160, h - ins.t - ins.b);
  const byW = fw / (radius * 2.04);
  const byH = fh / (radius * 2 * Math.sin(ISO_EL) + 34 * Math.cos(ISO_EL));
  // Portrait phones: crop the sides rather than shrink the city to a strip (panning reaches them).
  const z = w < h ? Math.min(byH, byW * 1.55) : Math.min(byW, byH);
  return Math.max(0.6, z);
}

/** Orbit controls made the default controls of the scene. */
export function Controls() {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const set = useThree((s) => s.set);
  const invalidate = useThree((s) => s.invalidate);
  const controls = useMemo(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enableDamping = true;
    c.dampingFactor = 0.14;
    c.rotateSpeed = 0.75;
    c.panSpeed = 0.9;
    c.zoomSpeed = 1.6;
    c.zoomToCursor = true;
    c.screenSpacePanning = false;
    // Polar angle is measured from straight down: 90° − elevation.
    c.minPolarAngle = Math.PI / 2 - MAX_EL;
    c.maxPolarAngle = Math.PI / 2 - MIN_EL;
    // Left rotates (shift/ctrl + left pans, built in), right pans, wheel or middle zooms.
    c.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    c.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    return c;
  }, [camera, gl]);
  useEffect(() => {
    set({ controls });
    const onChange = () => {
      wake(300);
      invalidate();
    };
    controls.addEventListener('change', onChange);
    return () => {
      controls.removeEventListener('change', onChange);
      controls.dispose();
      set({ controls: null });
    };
  }, [controls, set, invalidate]);
  useFrame(() => {
    // update() returns true while damping is still settling: keep frames coming until it stops.
    if (controls.update()) invalidate();
  }, -1);
  return null;
}

export function CameraRig() {
  const api = useCityApi();
  const controls = useThree((s) => s.controls) as OrbitControls | null;
  const invalidate = useThree((s) => s.invalidate);
  const size = useThree((s) => s.size);
  const queue = useRef<CameraCmd[]>([]);
  const started = useRef(false);
  const insets = useRef<Insets | null>(null);
  const offset = useRef('');
  /** A move in progress; `hop` pulls the camera back mid-flight on long journeys (a gentle arc). */
  const fly = useRef<{ from: Pose; to: Pose; t: number; dur: number; hop: number } | null>(null);
  /** After a `look` with `orbit`: the camera circles its target slowly until the next drag or command. */
  const orbit = useRef(false);
  const radius = api.getState().layout.radius;
  // The world's reach from its centre: the rim and plinth (radius), the clouds (up to ~266 m out and
  // up) and the hero's spire (~210 m) all sit inside radius + 12, so the near plane is as far out as it can be.
  const BOUND = radius + 12;
  const camRef = useRef<{ cam: THREE.OrthographicCamera; c: OrbitControls } | null>(null);

  // Keep the pose when the world is rebuilt (a quality change), so the view stays where it was.
  useEffect(
    () => () => {
      const r = camRef.current;
      if (!r) return;
      const p = readPose(r.cam, r.c);
      api.getState().runtime.pose = { tx: p.target.x, ty: p.target.y, tz: p.target.z, zoom: p.zoom, az: p.az, el: p.el };
    },
    [api],
  );

  useEffect(
    () =>
      api.subscribe((s, prev) => {
        if (s.camera && s.camera !== prev.camera) queue.current.push(s.camera.cmd);
        if (s.focus !== prev.focus || s.mode !== prev.mode || s.hudWidth !== prev.hudWidth) insets.current = null;
        invalidate();
      }),
    [api, invalidate],
  );

  // Any drag or wheel cancels a move in progress.
  useEffect(() => {
    if (!controls) return;
    const cancel = () => {
      fly.current = null;
      orbit.current = false;
    };
    controls.addEventListener('start', cancel);
    return () => controls.removeEventListener('start', cancel);
  }, [controls]);

  // Re-frame after the stage changes size.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = window.setTimeout(() => {
      insets.current = null;
      const s = api.getState();
      if (s.focus?.kind === 'building') queue.current.push({ kind: 'building', key: s.focus.key });
      else if (!s.focus) queue.current.push({ kind: 'home' });
      else if (s.focus.kind === 'welcome') queue.current.push({ kind: 'welcome' });
      invalidate();
    }, 160);
    return () => window.clearTimeout(t);
  }, [size.width, size.height, api, invalidate]);

  useFrame((state, dt) => {
    const c = state.controls as OrbitControls | null;
    if (!c) return;
    const cam = state.camera as THREE.OrthographicCamera;
    camRef.current = { cam, c };
    const s = api.getState();
    const { reducedMotion, layout } = s;
    if (queue.current.length || !insets.current) insets.current = measureInsets(state.gl.domElement);
    const ins = insets.current;
    const { width: W, height: H } = state.size;
    const fit = fitZoom(radius, W, H, ins);
    env.fit = fit;
    c.minZoom = fit * MIN_ZOOM;
    c.maxZoom = fit * MAX_ZOOM;
    // Close up, the steepest allowed view eases from 75° down to 34°, so street level feels like
    // standing in the city. It follows the (damped) zoom, so the camera settles lower smoothly.
    c.minPolarAngle = Math.PI / 2 - THREE.MathUtils.lerp(MAX_EL, CLOSE_EL, closeness(cam.zoom / fit));

    // Depth range: just round the world (the disc, the plinth below it, the clouds above), measured
    // from where the camera is now. Only changes when the camera moves by more than half a metre.
    const dc = cam.position.length();
    const zn = Math.max(0.5, dc - BOUND), zf = dc + BOUND;
    if (Math.abs(cam.near - zn) > 0.5 || Math.abs(cam.far - zf) > 0.5) {
      cam.near = zn;
      cam.far = zf;
      cam.updateProjectionMatrix();
    }

    // Shift the picture so the orbit centre sits in the middle of the free space.
    const ox = Math.round((ins.r - ins.l) / 2), oy = Math.round((ins.b - ins.t) / 2);
    const key = `${W}|${H}|${ox}|${oy}`;
    if (key !== offset.current) {
      offset.current = key;
      if (ox || oy) cam.setViewOffset(W, H, ox, oy, W, H);
      else cam.clearViewOffset();
    }

    // Keep the target over the disc.
    const t = c.target;
    const len = Math.hypot(t.x, t.z);
    if (len > radius * KEEP_IN) {
      const k = (radius * KEEP_IN) / len;
      cam.position.x += t.x * k - t.x;
      cam.position.z += t.z * k - t.z;
      t.set(t.x * k, t.y, t.z * k);
    }

    const hp = layout.home;
    const home: Pose = { target: new THREE.Vector3(hp?.x ?? 0, hp?.y ?? 0, hp?.z ?? 0), zoom: fit, az: hp?.az ?? HOME_AZ, el: ISO_EL };
    const buildingPose = (k: string, from: Pose): Partial<Pose> | null => {
      const b = layout.buildings[k];
      if (!b) return null;
      const z = THREE.MathUtils.clamp(from.zoom < fit * 3 ? fit * 3.8 : from.zoom, fit * 3, fit * 7);
      return { target: new THREE.Vector3(b.x, b.y + b.h * 0.4, b.z), zoom: z, el: THREE.MathUtils.clamp(from.el, 0.5, 0.8) };
    };
    const w = layout.welcome;
    const welcome: Pose = w ? { target: new THREE.Vector3(w.x, w.y, w.z), zoom: fit * w.zoom, az: home.az, el: ISO_EL } : home;
    const districtPose = (id: string, from: Pose): Partial<Pose> | null => {
      const d = layout.districts[id];
      if (!d) return null;
      // The theme's own view of the district: where to look, how close, which way round.
      if (d.view) return { target: new THREE.Vector3(d.view.x, d.view.y, d.view.z), zoom: fit * d.view.zoom, az: home.az + d.view.az, el: THREE.MathUtils.clamp(from.el, 0.5, 0.78) };
      // A tower is framed whole: aim at its middle, zoom so it fits.
      if (d.tower) {
        const z = THREE.MathUtils.clamp((radius * 1.2) / (d.landmark.h + 8), 1.6, 3.6);
        return { target: new THREE.Vector3(d.x, d.y + d.landmark.h * 0.45, d.z), zoom: fit * z, el: THREE.MathUtils.clamp(from.el, 0.45, 0.75) };
      }
      return { target: new THREE.Vector3(d.x, d.y + 2, d.z), zoom: fit * (d.hub ? 2.0 : 2.4), el: THREE.MathUtils.clamp(from.el, 0.5, 0.85) };
    };

    // The city opens straight into its normal view, or at the deep-linked place (or where it was, after a rebuild).
    if (!started.current) {
      started.current = true;
      const f = s.focus;
      const kept = s.runtime.pose;
      if (kept) applyPose({ target: new THREE.Vector3(kept.tx, kept.ty, kept.tz), zoom: kept.zoom, az: kept.az, el: kept.el }, cam, c);
      else {
        const dest = (f?.kind === 'building' && buildingPose(f.key, home)) || (f?.kind === 'district' && districtPose(f.id, home)) || {};
        applyPose({ ...home, ...dest }, cam, c);
      }
    }

    for (const cmd of queue.current.splice(0)) {
      orbit.current = false;
      const base = fly.current?.to ?? readPose(cam, c);
      const go = (to: Partial<Pose>, dur: number) => {
        const from = readPose(cam, c);
        const d = to.target ? to.target.distanceTo(from.target) : 0;
        fly.current = { from, to: { ...base, ...to }, t: 0, dur: reducedMotion ? 0.001 : dur, hop: reducedMotion ? 0 : THREE.MathUtils.clamp((d - 40) / 260, 0, 0.45) };
      };
      const travel = (to: Partial<Pose>) => {
        const d = to.target ? to.target.distanceTo(base.target) : 0;
        return THREE.MathUtils.clamp(0.7 + d / 170, 0.8, 2.2);
      };
      if (cmd.kind === 'home') go(home, 0.9);
      else if (cmd.kind === 'welcome') go(welcome, 1.0);
      else if (cmd.kind === 'zoomIn') go({ zoom: Math.min(fit * MAX_ZOOM, base.zoom * 1.4) }, 0.35);
      else if (cmd.kind === 'zoomOut') go({ zoom: Math.max(fit * MIN_ZOOM, base.zoom / 1.4) }, 0.35);
      else if (cmd.kind === 'rotateLeft') go({ az: base.az + Math.PI / 8 }, 0.45);
      else if (cmd.kind === 'rotateRight') go({ az: base.az - Math.PI / 8 }, 0.45);
      else if (cmd.kind === 'pan') {
        // Screen-relative pan on the ground: a fixed number of pixels whatever the zoom.
        const step = 90 / base.zoom;
        const right = new THREE.Vector3(Math.cos(base.az), 0, -Math.sin(base.az));
        const away = new THREE.Vector3(-Math.sin(base.az), 0, -Math.cos(base.az));
        const target = base.target.clone().addScaledVector(right, cmd.dx * step).addScaledVector(away, cmd.dy * step);
        const l = Math.hypot(target.x, target.z);
        if (l > radius * KEEP_IN) target.multiplyScalar((radius * KEEP_IN) / l);
        go({ target }, 0.3);
      } else if (cmd.kind === 'building') {
        const to = buildingPose(cmd.key, base);
        if (to) go(to, travel(to));
      } else if (cmd.kind === 'district') {
        const to = districtPose(cmd.id, base);
        if (to) go(to, travel(to));
      } else if (cmd.kind === 'look') {
        const to: Partial<Pose> = { target: new THREE.Vector3(cmd.x, cmd.y, cmd.z), zoom: fit * Math.min(MAX_ZOOM, cmd.zoom), el: THREE.MathUtils.clamp(cmd.el ?? base.el, MIN_EL, MAX_EL) };
        go(to, travel(to) + 0.4);
        orbit.current = !!cmd.orbit && !reducedMotion;
      }
    }

    if (!fly.current && orbit.current) {
      const p = readPose(cam, c);
      applyPose({ ...p, az: p.az + dt * 0.1 }, cam, c);
      wake(200);
      invalidate();
      return;
    }
    const f = fly.current;
    if (!f) return;
    wake(200);
    f.t = Math.min(1, f.t + dt / f.dur);
    const e = ease(f.t);
    applyPose(
      {
        target: f.from.target.clone().lerp(f.to.target, e),
        zoom: Math.exp(THREE.MathUtils.lerp(Math.log(f.from.zoom), Math.log(f.to.zoom), e)) * (1 - f.hop * Math.sin(Math.PI * e)),
        az: f.from.az + wrap(f.to.az - f.from.az) * e,
        el: THREE.MathUtils.lerp(f.from.el, f.to.el, e),
      },
      cam,
      c,
    );
    if (f.t >= 1) fly.current = null;
    else invalidate();
  });
  return null;
}
