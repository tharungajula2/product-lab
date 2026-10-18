import { mat } from '../../engine/three/prims';

// AI City by day: a bright harbour-foundry. Warm-grey concrete and white walls carry the world;
// indigo-violet is the accent (roofs, signage, conveyor trim, pads, robots). A clear blue harbour.
// Glow is kept for one or two details per landmark (the Power Station core, the QC scan).
// The neon-named keys are kept so the landmarks read the same; in daylight they are calm accents.

export const N = {
  ground: '#E4DED3',
  groundSide: '#B8AE9F',
  plate: '#ECE8F6',
  plateEdge: '#B9B2E3',
  apron: '#D8D1C4',
  pad: '#E9E5F3',
  road: '#9C978F',
  roadEdge: '#C9C2B6',
  lane: '#F7F4EC',
  base: '#DDD7CC',
  wall: '#F4F1EA',
  wallLite: '#FFFFFF',
  roof: '#5B52C9',
  metal: '#8E8C99',
  dark: '#4B4868',
  concrete: '#D3CBBE',
  water: '#6FB4DC',
  seabed: '#3F86B3',
  grass: '#B9CF9A',
  leaf: '#7FAE6E',
  leafDark: '#5E9460',
  trunk: '#8C6A4A',
  cyan: '#3FA9D6',
  violet: '#6A5AE0',
  magenta: '#8F7BEA',
  amber: '#E8A33D',
  warm: '#F3C77E',
  mint: '#3DBA8A',
  red: '#D9534F',
  white: '#FFFFFF',
};

/** Muted roof palette for the backdrop sheds. */
export const ROOFS = ['#8B86B8', '#A7A096', '#7E8FA6', '#B49A86', '#6F6AA8'];
/** Warm-grey and white wall tones for the backdrop sheds. */
export const WALLS = ['#F2EEE6', '#E7E1D6', '#FBF9F4', '#DCD5C8'];

/** Accent paint: a cached material with only a faint self-glow, so it reads as colour in daylight. */
export const neon = (color: string, ei = 1.7) => mat(color, { emissive: color, ei: Math.min(0.5, ei * 0.18) });

/** Real glow, for the one or two lit details per landmark. */
export const glow = (color: string, ei = 1.6) => mat(color, { emissive: color, ei });

/** Clear glass for labs and skylights. */
export const glass = (color = '#BFE3F5', opacity = 0.45) => mat(color, { opacity, emissive: color, ei: 0.15, rough: 0.15, metal: 0 });
