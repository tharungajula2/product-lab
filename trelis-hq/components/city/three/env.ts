import * as THREE from 'three';

// Frame-shared values that change every frame, read by many parts of the scene without React.
export const env = {
  /** 0 = day (light theme), 1 = night (dark theme), eased between. */
  night: 0,
  /** Zoom at which the whole city fits; the camera rig keeps it current. */
  fit: 4,
};

/** Day and night colours of the scenery, as a lerp pair. */
export const TONES = {
  ground: ['#ECE5D4', '#18201B'],
  groundEdge: ['#D6CBB2', '#0F1512'],
  plaza: ['#F4EEE1', '#222B25'],
  road: ['#D2C8B3', '#29332D'],
  dash: ['#F7F2E6', '#56625B'],
  pad: ['#FFFFFF', '#59665E'],
  sky: ['#F1ECE0', '#0E1512'],
  skyHi: ['#FBF8F1', '#1B2620'],
  skyLo: ['#E1D9C6', '#070B09'],
  hemiSky: ['#FFF9EE', '#51658A'],
  hemiGround: ['#D8CBAF', '#1A231F'],
  sun: ['#FFF0D6', '#A8BCE6'],
} as const;

const a = new THREE.Color();
const b = new THREE.Color();
export function tone(key: keyof typeof TONES, out: THREE.Color, t = env.night): THREE.Color {
  a.set(TONES[key][0]);
  b.set(TONES[key][1]);
  return out.copy(a).lerp(b, t);
}
