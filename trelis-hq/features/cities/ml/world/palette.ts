import { mat } from '../../engine/three/prims';

// ML City at golden hour: jade terraces, warm cream stone, coral roofs, a glowing river of data.

export const V = {
  ground: '#B3D8A4',
  groundSide: '#6F9A73',
  pad: '#C4E0B0',
  river: '#5BB6CC',
  riverGlow: '#BFF3E6',
  rail: '#7A6450',
  deck: '#D9C9A8',
  sleeper: '#9A7F62',
  cream: '#F4E7CF',
  stone: '#DCCFB7',
  stoneDark: '#B6A88F',
  wood: '#A67B55',
  roofCoral: '#E2705A',
  roofJade: '#2F9E7E',
  jade: '#3FB592',
  jadeDeep: '#1C7A60',
  jadeLite: '#86C7A6',
  coral: '#FF8A73',
  gold: '#F2B65A',
  mint: '#4CC9A4',
  ink: '#35453F',
  white: '#FFFDF6',
  red: '#E5484D',
  amber: '#F5A524',
};

export const TERRACE = ['#7FC09B', '#8DCBA2', '#9BD3A9'];
export const TREE = ['#2F9E7E', '#3FB592', '#5CC49C'];
export const HOUSE = ['#F4E7CF', '#F0D9B5', '#EBCDB0'];

/** A material that glows in its own colour (no light cost). */
export const glow = (color: string, ei = 1.2) => mat(color, { emissive: color, ei });

/** Frosted glass for windows and sky lights. */
export const glass = (color = '#BDEBF2', opacity = 0.5) => mat(color, { opacity, emissive: color, ei: 0.25, rough: 0.2, metal: 0 });
