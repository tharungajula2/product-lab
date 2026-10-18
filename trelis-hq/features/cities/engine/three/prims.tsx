'use client';

import * as THREE from 'three';
import type { ThreeElements } from '@react-three/fiber';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// The shared kit: one geometry of each kind (scaled per mesh), cached flat-shaded materials,
// bevelled boxes, blob contact shadows and the night-glow materials. Procedural only, no assets.

export const GEO = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 20),
  cylLow: new THREE.CylinderGeometry(1, 1, 1, 8),
  cone: new THREE.ConeGeometry(1, 1, 8),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  ico: new THREE.IcosahedronGeometry(1, 0),
  sphere: new THREE.IcosahedronGeometry(1, 1),
  dome: new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  torus: new THREE.TorusGeometry(1, 0.08, 6, 40),
  plane: new THREE.PlaneGeometry(1, 1),
  disc: new THREE.CircleGeometry(1, 40),
  ring: new THREE.RingGeometry(0.86, 1, 48),
};

const mats = new Map<string, THREE.Material>();

/** Cached flat-shaded Lambert material per colour (cheap on integrated GPUs). `rough`/`metal` switch to Standard for the few shiny surfaces. */
export function mat(color: string, opts: { rough?: number; metal?: number; opacity?: number; emissive?: string; ei?: number } = {}): THREE.Material {
  const key = `${color}|${opts.rough ?? '-'}|${opts.metal ?? '-'}|${opts.opacity ?? 1}|${opts.emissive ?? '-'}|${opts.ei ?? 0}`;
  let m = mats.get(key);
  if (!m) {
    const base = {
      color,
      flatShading: true,
      transparent: (opts.opacity ?? 1) < 1,
      opacity: opts.opacity ?? 1,
      ...(opts.emissive ? { emissive: opts.emissive, emissiveIntensity: opts.ei ?? 1 } : {}),
    };
    m =
      opts.rough !== undefined || opts.metal !== undefined
        ? new THREE.MeshStandardMaterial({ ...base, roughness: opts.rough ?? 0.8, metalness: opts.metal ?? 0 })
        : new THREE.MeshLambertMaterial(base);
    mats.set(key, m);
  }
  return m;
}

/** Night-glow materials: the day/night rig animates their intensity. */
export const GLOW = {
  window: new THREE.MeshStandardMaterial({ color: '#cfe0e6', emissive: '#ffcf7a', emissiveIntensity: 0, roughness: 0.35, flatShading: true }),
  lamp: new THREE.MeshStandardMaterial({ color: '#fff6e0', emissive: '#ffd08a', emissiveIntensity: 0, roughness: 0.4 }),
  pool: new THREE.MeshBasicMaterial({ color: '#ffd59a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
};

type MeshProps = Omit<ThreeElements['mesh'], 'position' | 'scale' | 'rotation'>;
export type Vec = [number, number, number];

const rboxes = new Map<string, THREE.BufferGeometry>();
/** Rounded box of an exact size (cached), so bevels stay even. */
export function rbox(w: number, h: number, d: number, radius: number): THREE.BufferGeometry {
  const r = Math.min(radius, w / 4, h / 4, d / 4);
  const key = `${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}|${r.toFixed(3)}`;
  let g = rboxes.get(key);
  if (!g) {
    g = new RoundedBoxGeometry(w, h, d, 2, r);
    rboxes.set(key, g);
  }
  return g;
}

/** Box by centre and size; `bevel` gives the soft miniature edge. */
export function Box({ p, s, c, r, m, shadow = true, bevel = 0, ...rest }: { p: Vec; s: Vec; c?: string; r?: Vec; m?: THREE.Material; shadow?: boolean; bevel?: number } & MeshProps) {
  if (bevel > 0) {
    return <mesh geometry={rbox(s[0], s[1], s[2], bevel)} material={m ?? mat(c ?? '#f4efe4')} position={p} rotation={r} castShadow={shadow} receiveShadow {...rest} />;
  }
  return <mesh geometry={GEO.box} material={m ?? mat(c ?? '#f4efe4')} position={p} scale={s} rotation={r} castShadow={shadow} receiveShadow {...rest} />;
}

/** Box standing on y = base, `p` is the footprint centre. Bevelled by default. */
export function Block({ p, s, c, r, m, base = 0, shadow = true, bevel = 0.12 }: { p: [number, number]; s: Vec; c?: string; r?: number; m?: THREE.Material; base?: number; shadow?: boolean; bevel?: number }) {
  return <Box p={[p[0], base + s[1] / 2, p[1]]} s={s} c={c} m={m} r={r ? [0, r, 0] : undefined} shadow={shadow} bevel={bevel} />;
}

/** Vertical cylinder standing on y = base. */
export function Cyl({ p, rad, h, c, m, base = 0, low, shadow = true, rot }: { p: [number, number]; rad: number; h: number; c?: string; m?: THREE.Material; base?: number; low?: boolean; shadow?: boolean; rot?: Vec }) {
  return (
    <mesh
      geometry={low ? GEO.cylLow : GEO.cyl}
      material={m ?? mat(c ?? '#d9d2c3')}
      position={[p[0], base + h / 2, p[1]]}
      scale={[rad, h, rad]}
      rotation={rot}
      castShadow={shadow}
      receiveShadow
    />
  );
}

/** Cone (roof, spire) standing on y = base. */
export function Cone({ p, rad, h, c, base = 0, four, rotY = 0 }: { p: [number, number]; rad: number; h: number; c: string; base?: number; four?: boolean; rotY?: number }) {
  return <mesh geometry={four ? GEO.cone4 : GEO.cone} material={mat(c)} position={[p[0], base + h / 2, p[1]]} scale={[rad, h, rad]} rotation={[0, rotY, 0]} castShadow receiveShadow />;
}

/** Half-sphere dome sitting on y = base. */
export function Dome({ p, rad, c, base = 0, squash = 1 }: { p: [number, number]; rad: number; c: string; base?: number; squash?: number }) {
  return <mesh geometry={GEO.dome} material={mat(c)} position={[p[0], base, p[1]]} scale={[rad, rad * squash, rad]} castShadow receiveShadow />;
}

/** Gabled roof: a triangular prism along x, sitting on y = base. */
const gable = (() => {
  const s = new THREE.Shape();
  s.moveTo(-0.5, 0);
  s.lineTo(0.5, 0);
  s.lineTo(0, 1);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -0.5);
  g.rotateY(Math.PI / 2);
  return g;
})();
export function Gable({ p, w, d, h, c, base = 0, rotY = 0 }: { p: [number, number]; w: number; d: number; h: number; c: string; base?: number; rotY?: number }) {
  return <mesh geometry={gable} material={mat(c)} position={[p[0], base, p[1]]} scale={[w, h, d]} rotation={[0, rotY, 0]} castShadow receiveShadow />;
}

let blobTex: THREE.Texture | null = null;
function blobTexture() {
  if (blobTex) return blobTex;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  grad.addColorStop(0, 'rgba(48,38,24,0.5)');
  grad.addColorStop(0.55, 'rgba(48,38,24,0.2)');
  grad.addColorStop(1, 'rgba(48,38,24,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  blobTex = new THREE.CanvasTexture(cv);
  return blobTex;
}

export const noRaycast = () => null;

/** Soft dark pool under an object: cheap contact shadow. */
export function Blob({ p, w, d, o = 0.45, y = 0.04 }: { p: [number, number]; w: number; d: number; o?: number; y?: number }) {
  return (
    <mesh position={[p[0], y, p[1]]} rotation={[-Math.PI / 2, 0, 0]} scale={[w, d, 1]} renderOrder={1} raycast={noRaycast} geometry={GEO.plane}>
      <meshBasicMaterial map={blobTexture()} transparent opacity={o} depthWrite={false} />
    </mesh>
  );
}

/** Flat shape on the ground (roads, plazas, water), from ground-plane points. */
export function flatShape(pts: [number, number][], holes: [number, number][][] = []): THREE.ShapeGeometry {
  // Shapes live in the x/y plane; we lay them flat with y = -z so they match ground coordinates.
  const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  const g = new THREE.ShapeGeometry(s, 2);
  g.rotateX(-Math.PI / 2);
  return g;
}

/** A district pad: a low plate a shade off the ground, with a softer edge step. No hard rings; the glow comes on hover, select or read. */
export function Pad({ x, z, r, color, edge, y = 0 }: { x: number; z: number; r: number; color: string; edge: string; y?: number }) {
  return (
    <group position={[x, y, z]}>
      <mesh geometry={GEO.cyl} material={mat(edge)} position={[0, 0.06, 0]} scale={[r + 0.5, 0.12, r + 0.5]} receiveShadow raycast={noRaycast} />
      <mesh geometry={GEO.cyl} material={mat(color)} position={[0, 0.11, 0]} scale={[r, 0.22, r]} receiveShadow raycast={noRaycast} />
    </group>
  );
}
/** How far pads lift a landmark off the ground. */
export const PAD_TOP = 0.22;

/** The city slab with a generous rounded edge, so the world reads as a crafted model; top face at y = 0. */
export function slabGeometry(shape: THREE.Shape, depth = 3.2): THREE.ExtrudeGeometry {
  const bevel = 1.1;
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 4, curveSegments: 6 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, -(depth + bevel), 0);
  return g;
}

/** A soft shadow pooled under the slab, so the model sits on the page instead of floating. */
export function SlabShadow({ bounds, o = 0.4 }: { bounds: { minX: number; maxX: number; minZ: number; maxZ: number }; o?: number }) {
  const w = bounds.maxX - bounds.minX, d = bounds.maxZ - bounds.minZ;
  return <Blob p={[(bounds.minX + bounds.maxX) / 2 + 3, (bounds.minZ + bounds.maxZ) / 2 + 4]} w={w * 1.25} d={d * 1.3} o={o} y={-5.6} />;
}
