'use client';

import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useCity, useCityApi } from '../store';
import { env, tone } from './env';
import { flatPlane, glowTexture, noRaycast } from './kit';
import { worldTheme } from './themes';

// Light and sky, shared by every theme (the ground is the theme's own: themes/<theme>/).
// Light theme = the theme's day; dark theme = night with lit windows. Switching theme eases
// between them (instantly with reduced motion).

/** A vertical gradient (top, middle, horizon) painted on a small canvas: the scene's sky. */
function skyTexture(): { tex: THREE.CanvasTexture; paint: (hi: string, mid: string, lo: string) => void } {
  const cv = document.createElement('canvas');
  cv.width = 4;
  cv.height = 256;
  const g = cv.getContext('2d')!;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const paint = (hi: string, mid: string, lo: string) => {
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, hi);
    grad.addColorStop(0.55, mid);
    grad.addColorStop(1, lo);
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 256);
    tex.needsUpdate = true;
  };
  return { tex, paint };
}

export function Atmosphere() {
  const api = useCityApi();
  const lite = useCity((s) => s.lite);
  const quality = useCity((s) => s.quality);
  const radius = useCity((s) => s.layout.radius);
  const theme = useCity((s) => s.layout.theme);
  const scene = useThree((s) => s.scene);
  const { DAY_SUN, NIGHT_MOON, light, haze } = useMemo(() => {
    const t = worldTheme(theme);
    return { DAY_SUN: new THREE.Vector3(...t.light.sun), NIGHT_MOON: new THREE.Vector3(...t.light.moon), light: t.light, haze: t.atmosphere };
  }, [theme]);
  // The painted sky and the distance haze, for themes that ask for them.
  const sky = useMemo(() => (haze && typeof document !== 'undefined' ? skyTexture() : null), [haze]);
  useEffect(() => {
    if (!haze || !sky) return;
    scene.background = sky.tex;
    scene.fog = new THREE.Fog('#f2c9a0', haze.fog[0], haze.fog[1]);
    return () => {
      scene.background = null;
      scene.fog = null;
      sky.tex.dispose();
    };
  }, [scene, haze, sky]);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const sun = useRef<THREE.DirectionalLight>(null);
  // One sun: a 2048 shadow map on the high tier, 1024 on medium. Changed in place (no rebuild).
  const gl = useThree((s) => s.gl);
  const mapSize = quality === 'high' ? 2048 : 1024;
  const drawn = useRef(mapSize);
  useEffect(() => {
    const d = sun.current;
    if (!d || drawn.current === mapSize) return;
    drawn.current = mapSize;
    d.shadow.mapSize.set(mapSize, mapSize);
    d.shadow.map?.dispose();
    d.shadow.map = null;
    gl.shadowMap.needsUpdate = true;
  }, [mapSize, gl]);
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
    const skyHex = `#${tone('sky', c).getHexString()}`;
    if (skyHex !== last.current) {
      last.current = skyHex;
      if (sky) {
        const hi = `#${tone('skyHi', c).getHexString()}`, lo = `#${tone('skyLo', c).getHexString()}`;
        sky.paint(hi, skyHex, lo);
        if (scene.fog instanceof THREE.Fog) scene.fog.color.set(lo);
      }
      const stage = gl.domElement.closest('.city-stage') as HTMLElement | null;
      if (stage) {
        stage.style.setProperty('--sky', skyHex);
        stage.style.setProperty('--sky-hi', `#${tone('skyHi', c).getHexString()}`);
        stage.style.setProperty('--sky-lo', `#${tone('skyLo', c).getHexString()}`);
        stage.style.setProperty('--stars', String(n));
      }
    }
  });

  // The shadow camera, fitted to the disc as the sun sees it: the full width across, and only the
  // disc's foreshortened depth (plus the tallest towers) up and down, so no texel is wasted.
  // (The moon stands higher than the sun, so its view of the disc is the deeper one.)
  const fit = useMemo(() => {
    const L = Math.max(DAY_SUN.length(), NIGHT_MOON.length());
    const sinEl = Math.max(DAY_SUN.y / DAY_SUN.length(), NIGHT_MOON.y / NIGHT_MOON.length());
    return { w: radius + 4, v: radius * sinEl + 70, near: Math.max(1, L - radius - 160), far: L + radius + 40 };
  }, [DAY_SUN, NIGHT_MOON, radius]);
  // Acne: the receiver is pushed out along its normal by ¾ of a shadow texel (the texel is the
  // frustum width over the map size, so it halves on high), plus a small depth bias (≈ 0.14 m over the
  // shadow camera's depth range). Larger values start to lift shadows off their objects.
  const normalBias = ((2 * fit.w) / mapSize) * 0.75;
  return (
    <>
      <hemisphereLight ref={hemi} args={['#fff9ee', '#d8cbaf', 1.6]} />
      <directionalLight
        ref={sun}
        position={DAY_SUN}
        intensity={light.sunI[0]}
        castShadow={!lite}
        shadow-mapSize={[mapSize, mapSize]}
        shadow-bias={-0.0002}
        shadow-normalBias={normalBias}
        shadow-camera-left={-fit.w}
        shadow-camera-right={fit.w}
        shadow-camera-top={fit.v}
        shadow-camera-bottom={-fit.v}
        shadow-camera-near={fit.near}
        shadow-camera-far={fit.far}
      />
    </>
  );
}

/**
 * Warm pools of light under the street lamps, at night only (small, and not drawn at all by day:
 * no transparent surfaces over the city in daylight). Landmarks get no standing halo; the selected
 * one gets a soft glow from the highlights.
 */
export function Halos() {
  const layout = useCity((s) => s.layout);
  const lite = useCity((s) => s.lite);
  const { pool, poolMat } = useMemo(() => {
    const dummy = new THREE.Object3D();
    const lamps = lite ? layout.lamps.filter((_, i) => i % 2 === 0) : layout.lamps;
    const poolMat = new THREE.MeshBasicMaterial({ color: '#ffc773', map: glowTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const pool = new THREE.InstancedMesh(flatPlane(), poolMat, Math.max(1, lamps.length));
    pool.count = lamps.length;
    lamps.forEach(([x, z], i) => {
      dummy.position.set(x, layout.height(x, z) + 0.09, z);
      dummy.scale.set(6, 1, 6);
      dummy.updateMatrix();
      pool.setMatrixAt(i, dummy.matrix);
    });
    pool.raycast = noRaycast;
    pool.visible = false;
    return { pool, poolMat };
  }, [layout, lite]);
  useEffect(
    () => () => {
      pool.dispose();
      poolMat.dispose();
    },
    [pool, poolMat],
  );
  useFrame(() => {
    poolMat.opacity = 0.7 * env.night;
    pool.visible = env.night > 0.05;
  });
  return <primitive object={pool} renderOrder={2} />;
}
