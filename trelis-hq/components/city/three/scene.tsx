'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useCity, useCityApi } from '../store';
import { env, tone } from './env';
import { flatPlane, glowTexture, noRaycast } from './kit';
import { worldTheme } from './themes';

// Light and sky, shared by every theme (the ground is the theme's own: themes/<theme>/).
// Light theme = the theme's day; dark theme = night with lit windows. Switching theme eases
// between them (instantly with reduced motion).

export function Atmosphere() {
  const api = useCityApi();
  const lite = useCity((s) => s.lite);
  const radius = useCity((s) => s.layout.radius);
  const theme = useCity((s) => s.layout.theme);
  const { DAY_SUN, NIGHT_MOON, light } = useMemo(() => {
    const t = worldTheme(theme);
    return { DAY_SUN: new THREE.Vector3(...t.light.sun), NIGHT_MOON: new THREE.Vector3(...t.light.moon), light: t.light };
  }, [theme]);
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
      h.intensity = THREE.MathUtils.lerp(light.hemiI[0], light.hemiI[1], n);
      tone('hemiSky', h.color);
      tone('hemiGround', h.groundColor);
      d.intensity = THREE.MathUtils.lerp(light.sunI[0], light.sunI[1], n);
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
        intensity={light.sunI[0]}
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
      dummy.position.set(d.x, d.y + 0.08, d.z);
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
      dummy.position.set(x, layout.height(x, z) + 0.09, z);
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
