'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useCity } from '../../../store';
import { env, tone } from '../../env';
import { flatPlane, glowTexture, noRaycast } from '../../kit';

// The Tuscan ground: an island of rolling hills in patches of green, olive and wheat gold, a
// hamlet's earth under every district, an earthen skirt round the edge, and gravel lanes that
// follow the land. Three meshes in all (terrain, skirt, lanes) plus a soft shadow beneath.

const FIELDS = ['#A9B872', '#9DB06A', '#C9C27C', '#D8C27E', '#B7BC74', '#E2CF95'];
const EARTH = '#DCCDA8';
const SKIRT_TOP = '#A98A62';
const SKIRT_LOW = '#7E6448';

export function Ground() {
  const layout = useCity((s) => s.layout);
  const lite = useCity((s) => s.lite);

  const geo = useMemo(() => {
    const outline = layout.outline ?? [];
    const N = outline.length;
    const H = layout.height;
    const edgeR = outline.map((p) => Math.hypot(p[0], p[1]));
    const rings = lite ? 44 : 64;
    const seg = N * (lite ? 2 : 3);
    const edgeAt = (k: number) => {
      const f = (k / seg) * N;
      const i = Math.floor(f) % N;
      const t = f - Math.floor(f);
      return edgeR[i] * (1 - t) + edgeR[(i + 1) % N] * t;
    };

    // Terrain: a polar grid out to the outline, heights and field colours from the plan.
    const pos: number[] = [0, H(0, 0), 0];
    const col: number[] = [];
    const c = new THREE.Color();
    const mixC = new THREE.Color();
    const fieldColour = (x: number, z: number) => {
      const n = Math.sin(x * 0.055 + 1.3) * Math.cos(z * 0.047 - 0.4) + 0.6 * Math.sin((x - z) * 0.09) + 0.35 * Math.cos((x + z * 0.6) * 0.16);
      const i = Math.floor(((n + 1.95) / 3.9) * FIELDS.length);
      c.set(FIELDS[Math.max(0, Math.min(FIELDS.length - 1, i))]);
      // Hamlets stand on worn earth and short grass.
      for (const d of Object.values(layout.districts)) {
        const k = 1 - THREE.MathUtils.smoothstep(Math.hypot(x - d.x, z - d.z), d.r - 2, d.r + 4);
        if (k > 0) c.lerp(mixC.set(EARTH), k * 0.75);
      }
      // A touch of light on the crests, shade in the hollows.
      const h = H(x, z);
      c.offsetHSL(0, 0, THREE.MathUtils.clamp(h * 0.006, -0.04, 0.05));
      return c;
    };
    fieldColour(0, 0);
    col.push(c.r, c.g, c.b);
    for (let r = 1; r <= rings; r++) {
      for (let k = 0; k < seg; k++) {
        const th = (k / seg) * Math.PI * 2;
        const rr = (r / rings) * edgeAt(k);
        const x = Math.cos(th) * rr, z = Math.sin(th) * rr;
        pos.push(x, H(x, z), z);
        fieldColour(x, z);
        col.push(c.r, c.g, c.b);
      }
    }
    const idx: number[] = [];
    const at = (r: number, k: number) => 1 + (r - 1) * seg + (k % seg);
    for (let k = 0; k < seg; k++) idx.push(0, at(1, k + 1), at(1, k));
    for (let r = 1; r < rings; r++)
      for (let k = 0; k < seg; k++) {
        const a = at(r, k), b = at(r, k + 1), cc = at(r + 1, k), dd = at(r + 1, k + 1);
        idx.push(a, b, cc, b, dd, cc);
      }
    const terrain = new THREE.BufferGeometry();
    terrain.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    terrain.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    terrain.setIndex(idx);
    terrain.computeVertexNormals();

    // Skirt: the island's earthen edge, down to a level base.
    const sp: number[] = [];
    const sc: number[] = [];
    const top = new THREE.Color(SKIRT_TOP), low = new THREE.Color(SKIRT_LOW);
    for (let k = 0; k <= seg; k++) {
      const i = at(rings, k);
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      sp.push(x, y, z, x * 0.985, -7, z * 0.985);
      sc.push(top.r, top.g, top.b, low.r, low.g, low.b);
    }
    const si: number[] = [];
    for (let k = 0; k < seg; k++) {
      const a = k * 2;
      si.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    const skirt = new THREE.BufferGeometry();
    skirt.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    skirt.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
    skirt.setIndex(si);
    skirt.computeVertexNormals();

    // Lanes: ribbons that follow the land, lanes and narrower paths, all one mesh.
    const lp: number[] = [];
    const li: number[] = [];
    for (const lane of layout.lanes) {
      const pts = lane.pts;
      const base = lp.length / 3;
      for (let k = 0; k < pts.length; k++) {
        const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const len = Math.hypot(dx, dz) || 1;
        const nx = -dz / len, nz = dx / len;
        const hw = lane.w / 2;
        const [x, z] = pts[k];
        lp.push(x + nx * hw, H(x + nx * hw, z + nz * hw) + 0.08, z + nz * hw);
        lp.push(x - nx * hw, H(x - nx * hw, z - nz * hw) + 0.08, z - nz * hw);
        if (k > 0) {
          const p = base + (k - 1) * 2;
          li.push(p, p + 2, p + 1, p + 1, p + 2, p + 3);
        }
      }
    }
    const lanes = new THREE.BufferGeometry();
    lanes.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    lanes.setIndex(li);
    lanes.computeVertexNormals();

    return { terrain, skirt, lanes };
  }, [layout, lite]);

  const m = useMemo(
    () => ({
      terrain: new THREE.MeshLambertMaterial({ vertexColors: true }),
      skirt: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      lane: new THREE.MeshLambertMaterial({ color: '#E6D6AE', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      shadow: new THREE.MeshBasicMaterial({ color: '#3a2c18', alphaMap: glowTexture(), transparent: true, opacity: 0.3, depthWrite: false }),
    }),
    [],
  );

  useEffect(
    () => () => {
      geo.terrain.dispose();
      geo.skirt.dispose();
      geo.lanes.dispose();
    },
    [geo],
  );
  useEffect(() => () => Object.values(m).forEach((x) => x.dispose()), [m]);

  const lastN = useRef(-1);
  useFrame(() => {
    if (lastN.current === env.night) return;
    lastN.current = env.night;
    // Field colours live in the vertices; the material tint carries day into night.
    tone('ground', m.terrain.color);
    tone('groundEdge', m.skirt.color);
    tone('road', m.lane.color);
    m.shadow.opacity = THREE.MathUtils.lerp(0.3, 0.5, env.night);
  });

  const R = layout.radius;
  return (
    <group>
      <mesh geometry={flatPlane()} material={m.shadow} position={[8, -7.4, 10]} scale={[R * 2.7, 1, R * 2.7]} raycast={noRaycast} renderOrder={-1} />
      <mesh geometry={geo.skirt} material={m.skirt} raycast={noRaycast} />
      <mesh geometry={geo.terrain} material={m.terrain} receiveShadow raycast={noRaycast} />
      <mesh geometry={geo.lanes} material={m.lane} receiveShadow raycast={noRaycast} />
    </group>
  );
}
