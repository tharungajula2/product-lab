import { mat } from '../../engine/three/prims';

// AI City at night: deep indigo ground, lilac-grey stone that reads in moonlight, violet and cyan
// neon, warm amber windows. Light enough to read every silhouette from the default camera.

export const N = {
  ground: '#2C3272',
  groundSide: '#1A1E4C',
  plate: '#3A418C',
  plateEdge: '#5560B4',
  apron: '#353C82',
  pad: '#323980',
  road: '#1E2254',
  roadEdge: '#454EA0',
  lane: '#7C86D8',
  base: '#3E4590',
  wall: '#4C55A6',
  wallLite: '#6670C2',
  roof: '#30367C',
  metal: '#8C94CC',
  dark: '#1F2352',
  concrete: '#5A63AE',
  water: '#1C4FA8',
  seabed: '#0A1638',
  cyan: '#38E1FF',
  violet: '#A48BFF',
  magenta: '#FF4FD8',
  amber: '#FFB84D',
  warm: '#FFD08A',
  mint: '#5CFFB1',
  red: '#FF5C6C',
  white: '#E8ECFF',
};

/** Neon: a cached material that glows in its own colour (no light cost). */
export const neon = (color: string, ei = 1.7) => mat(color, { emissive: color, ei });

/** Frosted glass for labs and skylights. */
export const glass = (color = '#7FD8FF', opacity = 0.35) => mat(color, { opacity, emissive: color, ei: 0.4, rough: 0.2, metal: 0 });
