'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useCity, useCityApi } from '../store';
import { mix } from './parts';
import { env, LOOK_TONES, tone } from './env';
import { flatPlane, geometries, glowTexture, noRaycast } from './kit';

// Light, sky and ground. Light theme = a warm day; dark theme = night with lit windows.
// Switching theme eases between them (instantly with reduced motion).

const DAY_SUN = new THREE.Vector3(90, 150, 70);
const NIGHT_MOON = new THREE.Vector3(-80, 140, 40);

export function Atmosphere() {
  const api = useCityApi();
  const lite = useCity((s) => s.lite);
  const radius = useCity((s) => s.layout.radius);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  const c = useMemo(() => new THREE.Color(), []);
  const last = useRef('');
  const started = useRef(false);

  useFrame(({ gl, invalidate }, dt) => {
    const s = api.getState();
    const target = s.night ? 1 : 0;
    if (!started.current) {
      env.night = target;
      started.current = true;
    } else if (env.night !== target) {
      const step = s.reducedMotion ? 1 : Math.min(1, dt / 1.3);
      env.night = target > env.night ? Math.min(target, env.night + step) : Math.max(target, env.night - step);
      invalidate();
    }
    const n = env.night;
    const h = hemi.current, d = sun.current;
    if (h && d) {
      h.intensity = THREE.MathUtils.lerp(1.6, 0.55, n);
      tone('hemiSky', h.color);
      tone('hemiGround', h.groundColor);
      d.intensity = THREE.MathUtils.lerp(2.35, 0.7, n);
      tone('sun', d.color);
      d.position.copy(DAY_SUN).lerp(NIGHT_MOON, n);
    }
    const sky = `#${tone('sky', c).getHexString()}`;
    if (sky !== last.current) {
      last.current = sky;
      const stage = gl.domElement.closest('.city-stage') as HTMLElement | null;
      if (stage) {
        stage.style.setProperty('--sky', sky);
        stage.style.setProperty('--sky-hi', `#${tone('skyHi', c).getHexString()}`);
        stage.style.setProperty('--sky-lo', `#${tone('skyLo', c).getHexString()}`);
        stage.style.setProperty('--stars', String(n));
      }
    }
  });

  const ext = radius + 20;
  return (
    <>
      <hemisphereLight ref={hemi} args={['#fff9ee', '#d8cbaf', 1.6]} />
      <directionalLight
        ref={sun}
        position={DAY_SUN}
        intensity={2.35}
        castShadow={!lite}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-normalBias={0.06}
        shadow-camera-left={-ext}
        shadow-camera-right={ext}
        shadow-camera-top={ext}
        shadow-camera-bottom={-ext}
        shadow-camera-near={1}
        shadow-camera-far={520}
      />
    </>
  );
}

/** The city slab, district pads, the plaza, roads and lane dashes. */
export function Ground() {
  const layout = useCity((s) => s.layout);
  const lite = useCity((s) => s.lite);
  const R = layout.radius;
  const G = geometries();

  const m = useMemo(
    () => ({
      edge: new THREE.MeshLambertMaterial({ color: '#D6CBB2' }),
      ground: new THREE.MeshLambertMaterial({ color: '#ECE5D4' }),
      pad: new THREE.MeshLambertMaterial({ color: '#ffffff' }),
      road: new THREE.MeshLambertMaterial({ color: '#D2C8B3' }),
      dash: new THREE.MeshLambertMaterial({ color: '#F7F2E6' }),
      shadow: new THREE.MeshBasicMaterial({ color: '#2a2418', alphaMap: glowTexture(), transparent: true, opacity: 0.32, depthWrite: false }),
    }),
    [],
  );

  const geo = useMemo(() => {
    const slab = new THREE.CylinderGeometry(R, R - 1.6, 5, 128, 1);
    slab.translate(0, -2.5, 0);
    const top = new THREE.CircleGeometry(R - 0.2, 128);
    top.rotateX(-Math.PI / 2);
    const rings = layout.roads.rings.map((r) => {
      const g = new THREE.RingGeometry(r.r - r.w / 2, r.r + r.w / 2, 160);
      g.rotateX(-Math.PI / 2);
      return g;
    });
    return { slab, top, rings };
  }, [R, layout]);

  // Pads (one per district), spokes and dashes as instanced meshes.
  const inst = useMemo(() => {
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const pads = new THREE.InstancedMesh(G.disc, m.pad, layout.order.length + 1);
    layout.order.forEach((id, i) => {
      const d = layout.districts[id];
      dummy.position.set(d.x, 0.01, d.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(d.r * 2, 0.05, d.r * 2);
      dummy.updateMatrix();
      pads.setMatrixAt(i, dummy.matrix);
      pads.setColorAt(i, col.set(mix(LOOK_TONES[layout.look].ground[0], d.colour, d.hub ? 0.08 : 0.17)));
    });
    // The plaza ring's inner paving
    const hub = layout.districts[layout.hubId];
    dummy.position.set(0, 0.015, 0);
    dummy.scale.set((hub?.r ?? 10) * 1.7, 0.05, (hub?.r ?? 10) * 1.7);
    dummy.updateMatrix();
    pads.setMatrixAt(layout.order.length, dummy.matrix);
    pads.setColorAt(layout.order.length, col.set(LOOK_TONES[layout.look].plaza[0]));
    pads.receiveShadow = true;
    pads.raycast = noRaycast;

    const spokes = new THREE.InstancedMesh(G.box, m.road, layout.roads.spokes.length || 1);
    spokes.count = layout.roads.spokes.length;
    const w = layout.roads.width;
    const dashes: THREE.Matrix4[] = [];
    const dash = (x: number, z: number, yaw: number) => {
      dummy.position.set(x, 0.05, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1.1, 0.03, 0.16);
      dummy.updateMatrix();
      dashes.push(dummy.matrix.clone());
    };
    layout.roads.spokes.forEach((s, i) => {
      const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1];
      const len = Math.hypot(dx, dz);
      const yaw = -Math.atan2(dz, dx);
      dummy.position.set((s.a[0] + s.b[0]) / 2, 0.02, (s.a[1] + s.b[1]) / 2);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(len, 0.04, w);
      dummy.updateMatrix();
      spokes.setMatrixAt(i, dummy.matrix);
      for (let t = 2; t < len - 1; t += 3.2) dash(s.a[0] + (dx / len) * t, s.a[1] + (dz / len) * t, yaw);
    });
    spokes.receiveShadow = true;
    spokes.raycast = noRaycast;
    if (!lite) {
      for (const r of layout.roads.rings) {
        const n = Math.floor((2 * Math.PI * r.r) / 3.2);
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          dash(Math.cos(a) * r.r, Math.sin(a) * r.r, -(a + Math.PI / 2));
        }
      }
    }
    const dashMesh = new THREE.InstancedMesh(G.box, m.dash, Math.max(1, dashes.length));
    dashMesh.count = dashes.length;
    dashes.forEach((mx, i) => dashMesh.setMatrixAt(i, mx));
    dashMesh.raycast = noRaycast;
    return { pads, spokes, dashMesh };
  }, [layout, lite, G, m]);

  useEffect(
    () => () => {
      inst.pads.dispose();
      inst.spokes.dispose();
      inst.dashMesh.dispose();
      geo.slab.dispose();
      geo.top.dispose();
      geo.rings.forEach((g) => g.dispose());
    },
    [inst, geo],
  );

  const lastN = useRef(-1);
  useFrame(() => {
    if (lastN.current === env.night) return;
    lastN.current = env.night;
    tone('groundEdge', m.edge.color);
    tone('ground', m.ground.color);
    tone('pad', m.pad.color);
    tone('road', m.road.color);
    tone('dash', m.dash.color);
    m.shadow.opacity = THREE.MathUtils.lerp(0.32, 0.5, env.night);
  });

  return (
    <group>
      <mesh geometry={flatPlane()} material={m.shadow} position={[6, -5.4, 8]} scale={[R * 2.7, 1, R * 2.7]} raycast={noRaycast} renderOrder={-1} />
      <mesh geometry={geo.slab} material={m.edge} receiveShadow raycast={noRaycast} />
      <mesh geometry={geo.top} material={m.ground} position={[0, 0.005, 0]} receiveShadow raycast={noRaycast} />
      <primitive object={inst.pads} />
      {geo.rings.map((g, i) => (
        <mesh key={i} geometry={g} material={m.road} position={[0, 0.03, 0]} receiveShadow raycast={noRaycast} />
      ))}
      <primitive object={inst.spokes} />
      <primitive object={inst.dashMesh} />
    </group>
  );
}

/** Soft coloured halos under each landmark and warm pools under street lamps (they come up at night). */
export function Halos() {
  const layout = useCity((s) => s.layout);
  const lite = useCity((s) => s.lite);
  const { halo, pool, haloMat, poolMat } = useMemo(() => {
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    const haloMat = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const halo = new THREE.InstancedMesh(flatPlane(), haloMat, layout.order.length);
    layout.order.forEach((id, i) => {
      const d = layout.districts[id];
      dummy.position.set(d.x, 0.08, d.z);
      dummy.scale.set(d.landmark.r * 5.5, 1, d.landmark.r * 5.5);
      dummy.updateMatrix();
      halo.setMatrixAt(i, dummy.matrix);
      halo.setColorAt(i, col.set(d.colour));
    });
    halo.raycast = noRaycast;
    const lamps = lite ? layout.lamps.filter((_, i) => i % 2 === 0) : layout.lamps;
    const poolMat = new THREE.MeshBasicMaterial({ color: '#ffc773', map: glowTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const pool = new THREE.InstancedMesh(flatPlane(), poolMat, Math.max(1, lamps.length));
    pool.count = lamps.length;
    lamps.forEach(([x, z], i) => {
      dummy.position.set(x, 0.09, z);
      dummy.scale.set(7, 1, 7);
      dummy.updateMatrix();
      pool.setMatrixAt(i, dummy.matrix);
    });
    pool.raycast = noRaycast;
    return { halo, pool, haloMat, poolMat };
  }, [layout, lite]);
  useEffect(
    () => () => {
      halo.dispose();
      pool.dispose();
      haloMat.dispose();
      poolMat.dispose();
    },
    [halo, pool, haloMat, poolMat],
  );
  useFrame(() => {
    haloMat.opacity = 0.14 + 0.5 * env.night;
    poolMat.opacity = 0.75 * env.night;
  });
  return (
    <>
      <primitive object={halo} renderOrder={2} />
      <primitive object={pool} renderOrder={2} />
    </>
  );
}
