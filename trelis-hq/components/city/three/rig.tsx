'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useCityApi, type CameraCmd } from '../store';
import { env } from './env';

// Camera: an orthographic, isometric-leaning view over a city model. Orbit controls for free
// roam (drag pans, right-drag or two-finger twist turns, wheel or pinch zooms) and a queue of
// eased flights for everything else: the intro, building and district focus, the tour and the
// cinematic shots. Framing measures the HUD panels so the subject sits in the free space.

export const ISO_EL = Math.atan(1 / Math.SQRT2);
export const HOME_AZ = Math.PI / 4;
export const DIST = 420;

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
  const off = new THREE.Vector3(Math.sin(p.az) * Math.cos(p.el), Math.sin(p.el), Math.cos(p.az) * Math.cos(p.el)).multiplyScalar(DIST);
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

/** The target that puts world point `c` in the middle of the free area between the panels. */
function framed(c: THREE.Vector3, zoom: number, az: number, el: number, ins: Insets): THREE.Vector3 {
  const dx = (ins.l - ins.r) / 2;
  const dy = (ins.t - ins.b) / 2;
  const right = new THREE.Vector3(Math.cos(az), 0, -Math.sin(az));
  const away = new THREE.Vector3(-Math.sin(az), 0, -Math.cos(az));
  return c
    .clone()
    .addScaledVector(right, -dx / zoom)
    .addScaledVector(away, dy / (zoom * Math.max(0.2, Math.sin(el))));
}

function fitZoom(radius: number, w: number, h: number, ins: Insets, full = false) {
  const fw = Math.max(160, w - (full ? 0 : ins.l + ins.r));
  const fh = Math.max(160, h - (full ? 0 : ins.t + ins.b));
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
    c.dampingFactor = 0.1;
    c.screenSpacePanning = false;
    c.minPolarAngle = 0.22;
    c.maxPolarAngle = 1.25;
    c.zoomSpeed = 1.1;
    c.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    c.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
    return c;
  }, [camera, gl]);
  useEffect(() => {
    set({ controls });
    const onChange = () => invalidate();
    controls.addEventListener('change', onChange);
    return () => {
      controls.removeEventListener('change', onChange);
      controls.dispose();
      set({ controls: null });
    };
  }, [controls, set, invalidate]);
  useFrame(() => controls.update(), -1);
  return null;
}

export function CameraRig() {
  const api = useCityApi();
  const controls = useThree((s) => s.controls) as OrbitControls | null;
  const invalidate = useThree((s) => s.invalidate);
  const size = useThree((s) => s.size);
  const gl = useThree((s) => s.gl);
  const camera = useThree((s) => s.camera) as THREE.OrthographicCamera;
  const queue = useRef<CameraCmd[]>([{ kind: 'intro' }]);
  const insets = useRef<Insets | null>(null);
  const fly = useRef<{ from: Pose; to: Pose; t: number; dur: number } | null>(null);
  const cinema = useRef({ next: 0, i: 0 });
  const radius = api.getState().layout.radius;

  useEffect(
    () =>
      api.subscribe((s, prev) => {
        if (s.camera && s.camera !== prev.camera) queue.current.push(s.camera.cmd);
        if (s.mode !== prev.mode && s.mode === 'cinema') cinema.current.next = 0;
        if (s.focus !== prev.focus || s.mode !== prev.mode) insets.current = null;
        invalidate();
      }),
    [api, invalidate],
  );

  // Any drag or wheel cancels a flight in progress.
  useEffect(() => {
    if (!controls) return;
    const cancel = () => {
      fly.current = null;
      const s = api.getState();
      if (s.mode === 'cinema') s.setMode('roam');
    };
    controls.addEventListener('start', cancel);
    return () => controls.removeEventListener('start', cancel);
  }, [controls, api]);

  // Two-finger twist turns the city.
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

  // Re-frame after the stage changes size, unless something else owns the camera.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const t = window.setTimeout(() => {
      insets.current = null;
      const s = api.getState();
      if (s.mode === 'roam' && !s.focus) queue.current.push({ kind: 'home' });
      else if (s.focus?.kind === 'building') queue.current.push({ kind: 'building', key: s.focus.key });
      invalidate();
    }, 160);
    return () => window.clearTimeout(t);
  }, [size.width, size.height, api, invalidate]);

  useFrame((state, dt) => {
    const c = state.controls as OrbitControls | null;
    if (!c) return;
    const cam = state.camera as THREE.OrthographicCamera;
    const s = api.getState();
    const { reducedMotion, layout } = s;
    if (queue.current.length || !insets.current) insets.current = measureInsets(state.gl.domElement);
    const ins = insets.current;
    const fit = fitZoom(radius, state.size.width, state.size.height, ins);
    env.fit = fit;
    const homeTarget = framed(new THREE.Vector3(0, 0, 0), fit, HOME_AZ, ISO_EL, ins);
    c.minZoom = fit * 0.55;
    c.maxZoom = fit * 9;
    c.autoRotate = s.mode === 'cinema' && !reducedMotion;
    c.autoRotateSpeed = 0.35;

    // Keep the target over the city.
    const t = c.target;
    const len = Math.hypot(t.x, t.z);
    if (len > radius) {
      const k = radius / len;
      cam.position.x += t.x * k - t.x;
      cam.position.z += t.z * k - t.z;
      t.set(t.x * k, t.y, t.z * k);
    }

    // Cinematic: a slow drift from district to district.
    if (s.mode === 'cinema' && state.clock.elapsedTime >= cinema.current.next) {
      const ids = layout.order;
      const id = ids[cinema.current.i % ids.length];
      cinema.current.i += 1;
      cinema.current.next = state.clock.elapsedTime + 9;
      queue.current.push({ kind: 'shot', id });
      api.setState({ cinemaId: id });
    }

    for (const cmd of queue.current.splice(0)) {
      const base = fly.current?.to ?? readPose(cam, c);
      const go = (to: Partial<Pose>, dur: number) => {
        fly.current = { from: readPose(cam, c), to: { ...base, ...to }, t: 0, dur: reducedMotion ? 0.001 : dur };
      };
      const buildingPose = (key: string, from: Pose): Partial<Pose> | null => {
        const b = layout.buildings[key];
        if (!b) return null;
        const z = THREE.MathUtils.clamp(from.zoom < fit * 3 ? fit * 3.8 : from.zoom, fit * 3, fit * 7);
        const el = THREE.MathUtils.clamp(from.el, 0.5, 0.8);
        return { target: framed(new THREE.Vector3(b.x, b.h * 0.4, b.z), z, from.az, el, ins), zoom: z, el };
      };
      const districtPose = (id: string, from: Pose): Partial<Pose> | null => {
        const d = layout.districts[id];
        if (!d) return null;
        const z = fit * (d.hub ? 2.0 : 2.4);
        const el = THREE.MathUtils.clamp(from.el, 0.5, 0.85);
        return { target: framed(new THREE.Vector3(d.x, 2, d.z), z, from.az, el, ins), zoom: z, el };
      };
      const travel = (to: Partial<Pose>, from: Pose) => {
        const d = to.target ? to.target.distanceTo(from.target) : 0;
        return THREE.MathUtils.clamp(0.9 + d / 110, 1.1, 2.3);
      };

      if (cmd.kind === 'intro') {
        const home: Pose = { target: homeTarget, zoom: fit, az: HOME_AZ, el: ISO_EL };
        const f = s.focus;
        const dest = (f?.kind === 'building' && buildingPose(f.key, home)) || (f?.kind === 'district' && districtPose(f.id, home)) || {};
        const to = { ...home, ...dest };
        if (reducedMotion) applyPose(to, cam, c);
        else {
          // Opening flight: from high above, turning down into the city.
          applyPose({ target: new THREE.Vector3(0, 0, 0), zoom: fit * 0.42, az: HOME_AZ - 1.3, el: 1.3 }, cam, c);
          fly.current = { from: readPose(cam, c), to, t: 0, dur: dest.target ? 4.4 : 3.8 };
        }
      } else if (cmd.kind === 'home') go({ target: homeTarget, zoom: fit, az: HOME_AZ, el: ISO_EL }, 1.5);
      else if (cmd.kind === 'zoomIn') go({ zoom: Math.min(fit * 9, base.zoom * 1.4) }, 0.45);
      else if (cmd.kind === 'zoomOut') go({ zoom: Math.max(fit * 0.55, base.zoom / 1.4) }, 0.45);
      else if (cmd.kind === 'rotateLeft') go({ az: base.az + Math.PI / 4 }, 0.8);
      else if (cmd.kind === 'rotateRight') go({ az: base.az - Math.PI / 4 }, 0.8);
      else if (cmd.kind === 'building') {
        const to = buildingPose(cmd.key, base);
        if (to) go(to, travel(to, base));
      } else if (cmd.kind === 'district') {
        const to = districtPose(cmd.id, base);
        if (to) go(to, travel(to, base));
      } else if (cmd.kind === 'shot') {
        const d = layout.districts[cmd.id];
        if (d) {
          const z = fit * (1.6 + (cinema.current.i % 3) * 0.3);
          const el = 0.42 + (cinema.current.i % 2) * 0.16;
          const full = { ...ins, t: 0, b: 0, l: 0, r: 0 };
          go({ target: framed(new THREE.Vector3(d.x, 3, d.z), z, base.az, el, full), zoom: z, el }, 6);
        }
      }
    }

    const f = fly.current;
    if (!f) return;
    f.t = Math.min(1, f.t + dt / f.dur);
    const e = ease(f.t);
    applyPose(
      {
        target: f.from.target.clone().lerp(f.to.target, e),
        zoom: Math.exp(THREE.MathUtils.lerp(Math.log(f.from.zoom), Math.log(f.to.zoom), e)),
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
