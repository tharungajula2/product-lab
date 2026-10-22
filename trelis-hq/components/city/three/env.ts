import * as THREE from 'three';

export type ToneKey =
  | 'ground' | 'groundEdge' | 'plaza' | 'road' | 'dash' | 'pad'
  | 'sky' | 'skyHi' | 'skyLo' | 'hemiSky' | 'hemiGround' | 'sun';

/** Day and night colours of the scenery, as lerp pairs. Each theme brings its own. */
export type Tones = Record<ToneKey, readonly [string, string]>;

// Frame-shared values that change every frame, read by many parts of the scene without React.
export const env = {
  /** 0 = day (light theme), 1 = night (dark theme), eased between. */
  night: 0,
  /** Zoom at which the whole city fits; the camera rig keeps it current. */
  fit: 4,
  /** The current city theme's tones (set by World before the first frame). */
  tones: null as unknown as Tones,
  /** Brightness of glowing materials: above 1 only with bloom (high tier), so they cross its threshold. */
  glow: 1,
};

const a = new THREE.Color();
const b = new THREE.Color();
export function tone(key: ToneKey, out: THREE.Color, t = env.night): THREE.Color {
  a.set(env.tones[key][0]);
  b.set(env.tones[key][1]);
  return out.copy(a).lerp(b, t);
}
