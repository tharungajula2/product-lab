'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useStore } from 'zustand';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { activeDistrict, useCity, useCityApi, type CityStoreApi, type Quality } from '../store';
import { forcedQuality, lowerQuality } from '../quality';
import { labelAnchor } from './parts';
import { env, pace } from './env';
import { flatPlane, glowTexture, materials, noRaycast } from './kit';
import { CameraRig, Controls, DIST, closeness } from './rig';
import { Atmosphere, Halos } from './scene';
import { CityModel } from './CityModel';
import { Clouds, Fireflies } from './Life';
import { worldTheme } from './themes';

// The 3D city. Loaded only on city pages, through a dynamic import, so three.js never reaches
// any other page of the site. Quality tiers (components/city/quality.ts): every device starts on
// medium (1024 shadow map, no bloom, pixel ratio up to 1.5); the first 3 seconds are measured and a
// fast machine is promoted to high (2048 map, bloom, every tree, pixel ratio up to 1.75); 2 slow
// seconds drop a tier. Medium and high share one canvas (switching rebuilds nothing but the parts);
// low (contact shadows only, pixel ratio 1) is its own canvas. `?debug=1` shows fps, tier, draw
// calls and triangles.

/**
 * Hover and selection, kept quiet.
 * Hover: a faint soft glow under the building plus a light tint (CityModel).
 * Selection: the building takes its district tint, a soft glow in the district colour spreads under
 * it (no rings), and a small map pin in the district colour floats above the roof. The pin keeps the
 * same size on screen at every zoom and draws over the city, so it reads from any angle. Normal
 * blending, so the glow shows on light ground by day as well as at night. Reduced motion: no bob,
 * no breathing.
 */
function Highlights() {
  const api = useCityApi();
  const hover = useRef<THREE.Mesh>(null);
  const glow = useRef<THREE.Mesh>(null);
  const pin = useRef<THREE.Group>(null);

  const geo = useMemo(() => {
    const head = new THREE.SphereGeometry(1, 24, 16);
    head.translate(0, 2.55, 0);
    const tip = new THREE.ConeGeometry(0.66, 1.9, 24);
    tip.rotateX(Math.PI);
    tip.translate(0, 1.05, 0);
    return { head, tip };
  }, []);

  const mats = useMemo(() => {
    const soft = (o: number) => new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity: o, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    return {
      hover: soft(0.3),
      glow: soft(0.6),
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

    // Hover: a faint glow, quieter than selection.
    const h = hover.current;
    if (h) {
      const id = s.hovered;
      const b = id && layout.buildings[id];
      const d = id && !b ? layout.districts[id] : null;
      h.visible = !!(b || d);
      if (b) {
        h.position.set(b.x, b.y + 0.14, b.z);
        h.scale.setScalar(Math.max(b.w, b.d) * 2.2 + 3);
        mats.hover.color.set(layout.districts[b.districtId].colour);
      } else if (d) {
        h.position.set(d.x, d.y + 0.14, d.z);
        h.scale.setScalar(d.landmark.r * 3.4 + 4);
        mats.hover.color.set(d.colour);
      }
      mats.hover.opacity = 0.26 + 0.2 * n;
    }

    // Selection: a soft glow under the selected building or landmark.
    const f = s.focus;
    const fb = f?.kind === 'building' ? layout.buildings[f.key] : null;
    const did = activeDistrict(s);
    const fd = did ? layout.districts[did] : null;
    const colour = fd?.colour ?? '#2F5A3C';
    mats.glow.color.set(colour);
    mats.pin.color.set(colour);
    const target = fb
      ? { x: fb.x, y: fb.y, z: fb.z, size: Math.min(34, Math.max(fb.w, fb.d) * 2.4 + 5), top: fb.y + fb.h }
      : f?.kind === 'district' && fd
        ? { x: fd.x, y: fd.y, z: fd.z, size: Math.min(40, fd.landmark.r * 4.2 + 6), top: fd.y + fd.landmark.h }
        : null;
    const g = glow.current;
    if (g) {
      g.visible = !!target;
      if (target) {
        g.position.set(target.x, target.y + 0.16, target.z);
        g.scale.setScalar(target.size);
        mats.glow.opacity = (0.5 + 0.25 * n) * (still ? 1 : 0.9 + 0.1 * Math.sin(t * 1.6));
      }
    }

    // The pin: constant size on screen, floating just above the roof.
    const p = pin.current;
    if (p) {
      p.visible = !!target;
      if (target) {
        const zoom = (camera as THREE.OrthographicCamera).zoom;
        const sc = THREE.MathUtils.clamp(9.5 / zoom, 0.35, 8);
        const bob = still ? 0 : Math.sin(t * 2) * 0.3 * sc;
        p.position.set(target.x, target.top + 0.9 + bob, target.z);
        p.scale.setScalar(sc);
      }
    }
  });

  return (
    <>
      <mesh ref={hover} geometry={flatPlane()} material={mats.hover} raycast={noRaycast} renderOrder={4} visible={false} />
      <mesh ref={glow} geometry={flatPlane()} material={mats.glow} raycast={noRaycast} renderOrder={5} visible={false} />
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
    const close = closeness(near);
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
      if (x < -60 || x > size.width + 60 || y < -30 || y > size.height + 30 || v.z > 1 || v.z < -1) {
        write(el, false);
        continue;
      }
      let op = 1;
      if (b && !active && target) {
        const d = Math.hypot(b.x - target.x, b.z - target.z);
        // A gentle fade with distance, never below 0.6: far pills (read ones too) stay readable.
        op = THREE.MathUtils.clamp(1 - (d - fade * 0.28) / (fade * 0.4), 0.6, 1);
      }
      // Close up, pills fade out toward the screen's edges (the focused or hovered one stays).
      if (!active && close > 0) {
        const edge = Math.min(x, size.width - x, y, size.height - y) / (Math.min(size.width, size.height) * 0.14);
        op *= THREE.MathUtils.lerp(1, THREE.MathUtils.clamp(edge, 0, 1), close);
        if (op < 0.06) {
          write(el, false);
          continue;
        }
      }
      items.push({ id, el, x, y, w: Number(el.dataset.nw ?? 120), pri: active ? 0 : building ? (b!.districtId === ad ? 2 : 3) : 1, building, op });
    }
    items.sort((p, q) => p.pri - q.pri || q.y - p.y);
    for (const it of items) {
      const hw = it.w / 2 + 3;
      // Collision avoidance: the pill tries its spot, then nearby ones (above, beside, below, then further out).
      const tries: [number, number][] = it.building
        ? [[0, 0], [0, -PILL_H], [hw + 4, -PILL_H / 2], [-hw - 4, -PILL_H / 2]]
        : [[0, 0], [0, -PILL_H], [hw + 4, -PILL_H / 2], [-hw - 4, -PILL_H / 2], [0, -PILL_H * 2], [0, PILL_H], [hw + 4, -PILL_H * 1.5], [-hw - 4, -PILL_H * 1.5], [hw + 4, PILL_H / 2], [-hw - 4, PILL_H / 2], [0, -PILL_H * 3], [0, PILL_H * 2]];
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
      // No free spot: the pill waits (hidden) until the view leaves it room, so pills never overlap.
      // Only the focused or hovered pill (priority 0) always shows, and it always finds its spot.
      if (!hit) {
        write(it.el, false);
        continue;
      }
      placed.push(hit);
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
 * The pace of the loop. It renders on demand: every display frame while the camera moves, a flight
 * or the tour runs, or the first seconds are measured (`pace.fullUntil`, raised by `wake()`); the
 * ambient life otherwise ticks at 30 fps. The tick pauses while the pointer or keyboard focus is in
 * the note panel (reading), with reduced motion, and when the tab is hidden (the loop stops).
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
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = window.requestAnimationFrame(loop);
      const s = api.getState();
      if (document.hidden || s.view !== 'city') return;
      if (now < pace.fullUntil) {
        invalidate();
        return;
      }
      if (s.reducedMotion || reading) return;
      if (now - last >= 1000 / 30 - 1) {
        last = now;
        invalidate();
      }
    };
    raf = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('pointerover', onOver, true);
      document.removeEventListener('focusin', onFocus, true);
    };
  }, [api, invalidate]);
  return null;
}

/** Promotion is tried once per visit (the probe), whatever rebuilds happen after. */
let probed = false;

/**
 * Picks the tier from the frame rate. The probe: once the city is on screen it renders flat out for
 * 3 seconds; above 55 fps on average, medium is promoted to high. The watch: any 2 seconds under
 * 45 fps while frames run at full rate (or under 24 while the ambient life ticks at 30) drop one
 * tier. After every change it waits 1.5 s for shaders to compile before judging again. A tier
 * forced with `?quality=` is left alone.
 */
function TierMonitor() {
  const api = useCityApi();
  const ready = useCity((s) => s.ready);
  const quality = useCity((s) => s.quality);
  const forced = useMemo(() => forcedQuality() !== null, []);
  const m = useRef({ last: 0, mode: '', sum: 0, n: 0, quiet: 0, from: 0, to: 0, frames: 0 });
  useEffect(() => {
    const s = m.current;
    s.quiet = performance.now() + 1500;
    s.sum = 0;
    s.n = 0;
  }, [quality]);
  useEffect(() => {
    if (!ready || probed || forced) return;
    probed = true;
    const now = performance.now();
    const s = m.current;
    s.from = now + 500;
    s.to = s.from + 3000;
    s.frames = 0;
    pace.fullUntil = Math.max(pace.fullUntil, s.to + 50);
  }, [ready, forced]);
  useFrame(() => {
    const now = performance.now();
    const s = m.current;
    const dt = now - s.last;
    s.last = now;
    if (forced || document.hidden) return;
    if (s.to) {
      if (now >= s.from && now < s.to) s.frames += 1;
      else if (now >= s.to) {
        const fps = s.frames / 3;
        s.to = 0;
        const st = api.getState();
        if (fps > 55 && st.quality === 'medium') {
          st.setQuality('high');
          return;
        }
      }
    }
    if (now < s.quiet || dt <= 0 || dt > 250) {
      s.sum = 0;
      s.n = 0;
      return;
    }
    const mode = now < pace.fullUntil ? 'full' : 'idle';
    if (mode !== s.mode) {
      s.mode = mode;
      s.sum = 0;
      s.n = 0;
      return;
    }
    s.sum += dt;
    s.n += 1;
    if (s.sum < 2000) return;
    const fps = (1000 * s.n) / s.sum;
    s.sum = 0;
    s.n = 0;
    if (fps >= (mode === 'full' ? 45 : 24)) return;
    const st = api.getState();
    const next = lowerQuality(st.quality);
    if (next) st.setQuality(next);
  });
  return null;
}

/** `?debug=1`: a small overlay with fps, tier, draw calls and triangles (of the last frame, every pass). */
function DebugOverlay() {
  const gl = useThree((s) => s.gl);
  const quality = useCity((s) => s.quality);
  const el = useMemo(() => {
    const d = document.createElement('div');
    d.setAttribute('aria-hidden', 'true');
    Object.assign(d.style, {
      position: 'fixed', left: '12px', bottom: '64px', zIndex: '60', padding: '6px 9px', borderRadius: '8px',
      font: '12px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace', color: '#F4F1EA', background: 'rgba(20,24,28,0.82)', pointerEvents: 'none', whiteSpace: 'pre',
    });
    return d;
  }, []);
  useEffect(() => {
    gl.info.autoReset = false;
    document.body.appendChild(el);
    return () => {
      gl.info.autoReset = true;
      el.remove();
    };
  }, [gl, el]);
  const st = useRef({ frames: 0, t0: 0, calls: 0, tris: 0 });
  useFrame(() => {
    // Runs first each frame: what the info holds is the whole previous frame (shadows, bloom passes).
    const s = st.current;
    s.calls = gl.info.render.calls;
    s.tris = gl.info.render.triangles;
    gl.info.reset();
    const now = performance.now();
    if (!s.t0) s.t0 = now;
    s.frames += 1;
    if (now - s.t0 < 500) return;
    const fps = (s.frames * 1000) / (now - s.t0);
    s.frames = 0;
    s.t0 = now;
    el.textContent = `fps    ${fps.toFixed(0)}${now < pace.fullUntil ? '' : ' (idle: 30)'}\ntier   ${quality}\ncalls  ${s.calls}\ntris   ${(s.tris / 1000).toFixed(1)}k\ndpr    ${gl.getPixelRatio()}`;
  }, -1000);
  return null;
}

/** Shadows are drawn once into a static shadow map, and again only when the light moves (theme change). */
function StaticShadows() {
  const gl = useThree((s) => s.gl);
  const quality = useCity((s) => s.quality);
  const frames = useRef(0);
  const lastN = useRef(-1);
  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
  }, [gl]);
  // A tier change rebuilds the parts (and may resize the map): draw the shadows again.
  useEffect(() => {
    frames.current = 0;
  }, [quality]);
  useFrame(() => {
    // The first frames (everything mounted, then the district detail), then whenever day and night ease.
    if (frames.current < 40) {
      frames.current += 1;
      if (frames.current < 4 || frames.current % 12 === 0) gl.shadowMap.needsUpdate = true;
    }
    if (env.night !== lastN.current) {
      lastN.current = env.night;
      gl.shadowMap.needsUpdate = true;
    }
  });
  return null;
}

/**
 * High tier only: a soft bloom on what glows (lit windows, screens, neon, lanterns, the monument's
 * bronze at night). The scene renders into an HDR target with 4× multisampling; glowing materials are
 * pushed above the bloom threshold (more at night) and the output pass applies ACES tone mapping.
 */
function Bloom() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const { composer, bloom } = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(gl, target);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.55, 1.05);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    return { composer, bloom };
  }, [gl, scene, camera]);
  useEffect(() => {
    composer.setPixelRatio(dpr);
    composer.setSize(size.width, size.height);
  }, [composer, size.width, size.height, dpr]);
  useEffect(
    () => () => {
      composer.dispose();
      env.glow = 1;
    },
    [composer],
  );
  useFrame(() => {
    const n = env.night;
    env.glow = THREE.MathUtils.lerp(1.2, 2.7, n);
    bloom.strength = THREE.MathUtils.lerp(0.32, 0.85, n);
    bloom.radius = THREE.MathUtils.lerp(0.45, 0.65, n);
    composer.render();
  }, 1);
  return null;
}

/** Applies the glow boost (set by Bloom on the high tier) to the shared glowing material. */
function GlowBoost() {
  const last = useRef(-1);
  useFrame(() => {
    if (env.glow === last.current) return;
    last.current = env.glow;
    (materials().glow as THREE.MeshBasicMaterial).color.setScalar(env.glow);
  });
  useEffect(
    () => () => {
      (materials().glow as THREE.MeshBasicMaterial).color.setScalar(1);
    },
    [],
  );
  return null;
}

/**
 * Objects that hold a note: a soft halo on the ground and a small floating light above, pulsing
 * gently, so they read as "tap me". Objects without a note get nothing (they stay plain scenery).
 */
function Hotspots() {
  const api = useCityApi();
  const layout = useCity((s) => s.layout);
  const list = useMemo(() => Object.values(layout.buildings), [layout]);
  const built = useMemo(() => {
    if (!list.length) return null;
    const halo = new THREE.InstancedMesh(flatPlane(), new THREE.MeshBasicMaterial({ color: '#FFD98A', map: glowTexture(), transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), list.length);
    const dot = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.42, 2), new THREE.MeshBasicMaterial({ color: '#FFE3A3', toneMapped: false }), list.length);
    const d = new THREE.Object3D();
    list.forEach((b, i) => {
      d.position.set(b.x, b.y + 0.2, b.z);
      d.scale.set(Math.max(b.w, b.d) * 2.4 + 3, 1, Math.max(b.w, b.d) * 2.4 + 3);
      d.updateMatrix();
      halo.setMatrixAt(i, d.matrix);
    });
    for (const m of [halo, dot]) {
      m.raycast = noRaycast;
      m.frustumCulled = false;
    }
    return { halo, dot };
  }, [list]);
  useEffect(
    () => () => {
      if (!built) return;
      for (const m of [built.halo, built.dot]) {
        m.dispose();
        (m.material as THREE.Material).dispose();
      }
      built.dot.geometry.dispose();
    },
    [built],
  );
  const d = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock: c, camera }) => {
    if (!built) return;
    const still = api.getState().reducedMotion;
    const t = still ? 0 : c.elapsedTime;
    const sc = THREE.MathUtils.clamp(9 / (camera as THREE.OrthographicCamera).zoom, 0.6, 5);
    (built.halo.material as THREE.MeshBasicMaterial).opacity = (0.4 + 0.3 * env.night) * (still ? 1 : 0.8 + 0.2 * Math.sin(t * 2.2));
    list.forEach((b, i) => {
      d.position.set(b.x, b.y + b.h + 1.2 + (still ? 0 : Math.sin(t * 1.8 + i) * 0.35), b.z);
      d.scale.setScalar(sc);
      d.updateMatrix();
      built.dot.setMatrixAt(i, d.matrix);
    });
    built.dot.instanceMatrix.needsUpdate = true;
  });
  if (!built) return null;
  return (
    <>
      <primitive object={built.halo} renderOrder={3} />
      <primitive object={built.dot} />
    </>
  );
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

/**
 * Everything in the scene. Progressive reveal: the sky, the land, the water and the landmarks come
 * first; the district detail (trees, furniture, signs, the city's life) follows once those are on screen.
 */
function Scene() {
  const quality = useCity((s) => s.quality);
  const debug = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('debug') === '1';
    } catch {
      return false;
    }
  }, []);
  const ready = useCity((s) => s.ready);
  const theme = worldTheme(useCity((s) => s.layout.theme));
  const { Ground, Life, Extra } = theme;
  const [detail, setDetail] = useState(false);
  useEffect(() => {
    if (!ready || detail) return;
    const t = window.setTimeout(() => setDetail(true), 120);
    return () => window.clearTimeout(t);
  }, [ready, detail]);
  return (
    <>
      <Atmosphere />
      <Ground />
      <Halos />
      <CityModel detail={detail} />
      {detail ? (
        <>
          {Extra ? <Extra /> : null}
          <Life />
          {theme.ownClouds ? null : <Clouds />}
          {theme.fireflies === false ? null : <Fireflies />}
          <Hotspots />
        </>
      ) : null}
      <Highlights />
      <LinkArcs />
      <LabelProjector />
      <Controls />
      <CameraRig />
      <ReadySignal />
      <DemandBridge />
      <AmbientTick />
      <GlowBoost />
      {quality === 'low' ? null : <StaticShadows />}
      {quality === 'low' ? null : <TierMonitor />}
      {quality === 'high' ? <Bloom /> : null}
      {debug ? <DebugOverlay /> : null}
    </>
  );
}

/** Pixel ratio per tier: desktop 1.75 on high, 1.5 on medium; phones 1.5 on both; 1 on low. */
function tierDpr(q: Quality): number {
  if (typeof window === 'undefined') return 1;
  const phone = window.matchMedia('(pointer: coarse)').matches;
  const cap = q === 'low' ? 1 : phone ? 1.5 : q === 'high' ? 1.75 : 1.5;
  return Math.min(cap, window.devicePixelRatio || 1);
}

export default function World() {
  const api = useCityApi();
  const quality = useCity((s) => s.quality);
  const lite = useCity((s) => s.lite);
  const name = useCity((s) => s.city.name);
  const theme = worldTheme(useCity((s) => s.layout.theme));
  // The scenery tones are the theme's; set before any frame reads them.
  env.tones = theme.tones;
  const frameloop = useFrameloop(api);
  return (
    <Canvas
      key={lite ? 'low' : 'full'}
      orthographic
      shadows={lite ? false : 'percentage'}
      dpr={tierDpr(quality)}
      frameloop={frameloop}
      // Starting depth range; CameraRig then fits near and far round the world every time the camera moves.
      camera={{ position: [DIST * 0.58, DIST * 0.58, DIST * 0.58], zoom: 2, near: 1, far: 1000 }}
      gl={{ antialias: !lite, alpha: !theme.atmosphere, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05, powerPreference: 'high-performance' }}
      // Touches on the canvas are the camera's (drag, pinch), never the page's.
      style={{ touchAction: 'none' }}
      onPointerMissed={() => api.getState().hover(null)}
      aria-label={`3D model of ${name}. Use the Directory or the library to reach every district with the keyboard.`}
      role="img"
    >
      <Scene />
    </Canvas>
  );
}
