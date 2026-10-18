import { mat } from '../../engine/three/prims';

// AI City at night: indigo stone, violet and cyan neon, amber windows.

export const N = {
  ground: '#1B1E40',
  groundSide: '#11132B',
  pad: '#252A57',
  road: '#14172F',
  roadEdge: '#2B3068',
  base: '#2A2F5C',
  wall: '#363D78',
  wallLite: '#4B549A',
  metal: '#69719E',
  dark: '#1A1D3D',
  water: '#16305E',
  cyan: '#38E1FF',
  violet: '#9B7BFF',
  magenta: '#FF4FD8',
  amber: '#FFB84D',
  mint: '#5CFFB1',
  red: '#FF5C6C',
  white: '#E8ECFF',
};

/** Neon: a cached material that glows in its own colour (no light cost). */
export const neon = (color: string, ei = 1.7) => mat(color, { emissive: color, ei });

/** Frosted glass for labs and skylights. */
export const glass = (color = '#7FD8FF', opacity = 0.35) => mat(color, { opacity, emissive: color, ei: 0.4, rough: 0.2, metal: 0 });
