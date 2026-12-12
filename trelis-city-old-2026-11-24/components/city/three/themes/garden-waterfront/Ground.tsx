'use client';

import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BOARD_R, SPECS, UV, WATER_Y, type WaterfrontExtras } from '@/lib/cities/themes/garden-waterfront';
import { useCity } from '../../../store';
import { env, tone } from '../../env';
import { flatPlane, glowTexture, noRaycast } from '../../kit';
import { SIGN, signPose } from './kit';

// The waterfront ground: one terrain mesh (sea bed, sandy shores, the river's bed, lawns, the hill
// and its plateau, in vertex colours), one sheet of water over the sea and the river, the diorama
// board's lip and edge, the lanes as ribbons that follow the land (broken where they cross the river:
// the bridges carry them), soft contact shadows under every building and tree, and the lettered faces
// of the "Coming soon" signs. Six meshes in all.

const GRASS = ['#9CBF6A', '#92B862', '#A6C474', '#8DB35F'];
const HILLSIDE = '#B5B874';
const PLATEAU = '#B9BB7C';
const SAND = '#E6D6AB';
const BED_SHALLOW = '#8FB9AE';
const BED_DEEP = '#5C8C94';
const EARTH = '#DCCDAA';
const BOARD = '#B9A27E';
const BOARD_LOW = '#8C7558';
const LIP = '#E5D9C0';

function signTexture(): THREE.Texture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 160;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#F6F2EA';
  g.fillRect(0, 0, 512, 160);
  g.strokeStyle = '#2F5A3C';
  g.lineWidth = 8;
  g.strokeRect(14, 14, 484, 132);
  g.fillStyle = '#2F5A3C';
  g.font = '600 64px Georgia, "Times New Roman", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('Coming soon', 256, 84);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function Ground() {
  const layout = useCity((s) => s.layout);
  const lite = useCity((s) => s.lite);
  const ex = layout.extras as unknown as WaterfrontExtras;

  const geo = useMemo(() => {
    const H = layout.height;
    const rings = lite ? 70 : 104;
    const seg = lite ? 200 : 300;
    const R = BOARD_R;
    const c = new THREE.Color();
    const tmp = new THREE.Color();
    const oldTown = ex.plots.filter((p) => p.quarter === 'old-town');
    const colour = (x: number, z: number, h: number) => {
      const [u, v] = UV(x, z);
      if (h < -0.25) return c.set(BED_SHALLOW).lerp(tmp.set(BED_DEEP), THREE.MathUtils.smoothstep(-h, 0.3, 2.4));
      if (h < 0.42) return c.set(SAND);
      const n = Math.sin(x * 0.07 + 1.1) * Math.cos(z * 0.06 - 0.5) + 0.5 * Math.sin((x - z) * 0.13);
      c.set(GRASS[Math.max(0, Math.min(GRASS.length - 1, Math.floor(((n + 1.5) / 3) * GRASS.length)))]);
      const slope = THREE.MathUtils.smoothstep(-v, 30, 40) * (1 - THREE.MathUtils.smoothstep(-v, 54, 60));
      if (slope > 0) c.lerp(tmp.set(HILLSIDE), slope * 0.7);
      if (v < -56) c.lerp(tmp.set(PLATEAU), 0.55);
      for (const p of oldTown) {
        const k = 1 - THREE.MathUtils.smoothstep(Math.hypot(u - p.u, v - p.v), SPECS[p.style].r - 2, SPECS[p.style].r + 3);
        if (k > 0) c.lerp(tmp.set(EARTH), k * 0.7);
      }
      // Sand where the lawn meets the water
      if (h < 0.6) c.lerp(tmp.set(SAND), THREE.MathUtils.smoothstep(0.6 - h, 0, 0.18));
      return c;
    };

    // Terrain: a polar grid over the whole board.
    const pos: number[] = [0, H(0, 0), 0];
    const col: number[] = [];
    colour(0, 0, pos[1]);
    col.push(c.r, c.g, c.b);
    for (let r = 1; r <= rings; r++) {
      const rr = (r / rings) * R;
      for (let k = 0; k < seg; k++) {
        const th = (k / seg) * Math.PI * 2;
        const x = Math.cos(th) * rr, z = Math.sin(th) * rr;
        const h = r === rings ? Math.min(H(x, z), -2.6) : H(x, z);
        pos.push(x, h, z);
        colour(x, z, h);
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

    // The board: a lip at the water's edge and the side down to the base.
    const lip = new THREE.RingGeometry(R - 0.2, R + 1.8, 160, 1);
    lip.rotateX(-Math.PI / 2);
    lip.translate(0, WATER_Y + 0.06, 0);
    const side = new THREE.CylinderGeometry(R + 1.8, R + 1.8, 8, 160, 1, true);
    side.translate(0, WATER_Y + 0.06 - 4, 0);
    const sc: number[] = [];
    const top = new THREE.Color(BOARD), low = new THREE.Color(BOARD_LOW);
    const sp = side.getAttribute('position');
    for (let i = 0; i < sp.count; i++) {
      const k = sp.getY(i) > -2 ? top : low;
      sc.push(k.r, k.g, k.b);
    }
    side.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));

    // The water: one disc, under the lip.
    const water = new THREE.CircleGeometry(R + 0.1, 160);
    water.rotateX(-Math.PI / 2);
    water.translate(0, WATER_Y, 0);

    // Lanes: ribbons over the land, broken where they cross water (the bridges carry them).
    const lp: number[] = [];
    const lc: number[] = [];
    const li: number[] = [];
    const laneC = new THREE.Color('#E8DDC4'), pathC = new THREE.Color('#DCCBA4');
    for (const lane of layout.lanes) {
      const pts = lane.pts;
      const lc0 = lane.kind === 'lane' ? laneC : pathC;
      let prev = -1;
      for (let k = 0; k < pts.length; k++) {
        const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)];
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const len = Math.hypot(dx, dz) || 1;
        const nx = -dz / len, nz = dx / len;
        const hw = lane.w / 2;
        const [x, z] = pts[k];
        if (H(x, z) < 0.45) {
          prev = -1;
          continue;
        }
        const i = lp.length / 3;
        lp.push(x + nx * hw, H(x + nx * hw, z + nz * hw) + 0.07, z + nz * hw);
        lp.push(x - nx * hw, H(x - nx * hw, z - nz * hw) + 0.07, z - nz * hw);
        lc.push(lc0.r, lc0.g, lc0.b, lc0.r, lc0.g, lc0.b);
        if (prev >= 0) li.push(prev, i, prev + 1, prev + 1, i, i + 1);
        prev = i;
      }
    }
    const lanes = new THREE.BufferGeometry();
    lanes.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    lanes.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
    lanes.setIndex(li);
    lanes.computeVertexNormals();

    return { terrain, lip, side, water, lanes };
  }, [layout, lite, ex]);

  // Contact shadows: a soft dark blot under every building and tree (the only shadows on phones).
  const blots = useMemo(() => {
    const dummy = new THREE.Object3D();
    const list: [number, number, number, number, number, number][] = [];
    for (const p of ex.plots) {
      const sp = SPECS[p.style];
      const [x, z] = [(p.u + p.v) * Math.SQRT1_2, (p.v - p.u) * Math.SQRT1_2];
      const k = p.style === 'villa' ? 1.9 : p.style === 'garden-tower' ? 1.9 : 1.55;
      list.push([x, p.y + (p.quarter === 'harbour' ? 0.1 : 0.05), z, sp.w * k, sp.d * k, p.facing]);
    }
    const nTrees = lite ? Math.round(layout.trees.length * 0.55) : layout.trees.length;
    for (let i = 0; i < nTrees; i++) {
      const [x, z, s] = layout.trees[i];
      list.push([x, layout.height(x, z) + 0.12, z, 4.2 * s, 4.2 * s, 0]);
    }
    const mat = new THREE.MeshBasicMaterial({ color: '#2a2418', alphaMap: glowTexture(), transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const mesh = new THREE.InstancedMesh(flatPlane(), mat, list.length);
    list.forEach(([x, y, z, sx, sz, f], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, Math.PI / 4 + f, 0);
      dummy.scale.set(sx, 1, sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.raycast = noRaycast;
    return { mesh, mat };
  }, [ex, layout, lite]);

  // The lettered faces of the "Coming soon" signs, front and back.
  const signs = useMemo(() => {
    const reserved = ex.plots.filter((p) => !p.active);
    const tex = signTexture();
    const mat = new THREE.MeshLambertMaterial({ map: tex });
    const plane = new THREE.PlaneGeometry(SIGN.w, SIGN.h);
    const mesh = new THREE.InstancedMesh(plane, mat, Math.max(1, reserved.length * 2));
    mesh.count = reserved.length * 2;
    const dummy = new THREE.Object3D();
    reserved.forEach((p, i) => {
      const sg = signPose(p);
      for (const side of [0, 1]) {
        const off = side ? 0.06 : -0.06;
        dummy.position.set(sg.x + Math.sin(sg.yaw) * off, sg.y + SIGN.y, sg.z + Math.cos(sg.yaw) * off);
        dummy.rotation.set(0, sg.yaw + (side ? 0 : Math.PI), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i * 2 + side, dummy.matrix);
      }
    });
    mesh.raycast = noRaycast;
    mesh.castShadow = false;
    mesh.receiveShadow = !lite;
    return { mesh, mat, tex, plane };
  }, [ex, lite]);

  const m = useMemo(
    () => ({
      terrain: new THREE.MeshLambertMaterial({ vertexColors: true }),
      side: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      lip: new THREE.MeshLambertMaterial({ color: LIP }),
      water: new THREE.MeshPhongMaterial({ color: '#7FB6C4', transparent: true, opacity: 0.84, shininess: 120, specular: new THREE.Color('#ffffff'), depthWrite: false }),
      lane: new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      shadow: new THREE.MeshBasicMaterial({ color: '#3a2c18', alphaMap: glowTexture(), transparent: true, opacity: 0.3, depthWrite: false }),
    }),
    [],
  );

  useEffect(
    () => () => {
      Object.values(geo).forEach((g) => g.dispose());
    },
    [geo],
  );
  useEffect(
    () => () => {
      blots.mesh.dispose();
      blots.mat.dispose();
    },
    [blots],
  );
  useEffect(
    () => () => {
      signs.mesh.dispose();
      signs.mat.dispose();
      signs.tex.dispose();
      signs.plane.dispose();
    },
    [signs],
  );
  useEffect(() => () => Object.values(m).forEach((x) => x.dispose()), [m]);

  const lastN = useRef(-1);
  const day = useMemo(() => new THREE.Color('#7FB6C4'), []);
  const night = useMemo(() => new THREE.Color('#203A4C'), []);
  useFrame(() => {
    if (lastN.current === env.night) return;
    lastN.current = env.night;
    const n = env.night;
    tone('ground', m.terrain.color);
    tone('groundEdge', m.side.color);
    tone('road', m.lane.color);
    tone('pad', m.lip.color);
    m.water.color.copy(day).lerp(night, n);
    m.water.opacity = THREE.MathUtils.lerp(0.84, 0.9, n);
    m.water.specular.setScalar(THREE.MathUtils.lerp(1, 0.35, n));
    m.shadow.opacity = THREE.MathUtils.lerp(0.3, 0.5, n);
    blots.mat.opacity = THREE.MathUtils.lerp(0.32, 0.18, n);
    signs.mat.color.setScalar(THREE.MathUtils.lerp(1, 0.55, n));
  });

  const R = BOARD_R;
  return (
    <group>
      <mesh geometry={flatPlane()} material={m.shadow} position={[8, -8.4, 10]} scale={[R * 2.7, 1, R * 2.7]} raycast={noRaycast} renderOrder={-1} />
      <mesh geometry={geo.side} material={m.side} raycast={noRaycast} />
      <mesh geometry={geo.terrain} material={m.terrain} receiveShadow raycast={noRaycast} />
      <mesh geometry={geo.lanes} material={m.lane} receiveShadow raycast={noRaycast} />
      <primitive object={blots.mesh} renderOrder={1} />
      <mesh geometry={geo.water} material={m.water} receiveShadow raycast={noRaycast} renderOrder={2} />
      <mesh geometry={geo.lip} material={m.lip} receiveShadow raycast={noRaycast} />
      <primitive object={signs.mesh} />
    </group>
  );
}
