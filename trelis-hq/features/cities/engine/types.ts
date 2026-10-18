// The shared content model for every city (docs/CITIES.md §3). Data only, no React.

export interface NoteLink {
  slug: string;
  headingId: string;
  label: string;
}

/** A district's lesson in cheatsheet form: a surface read and an optional deeper layer (markdown). */
export interface Lesson {
  idea: string;
  minutes: number;
  surface: string;
  deeper: string;
  verified: boolean;
}

/** What the client needs about a district. Lesson markdown never ships to the browser: the page renders it on the server. */
export interface DistrictMeta {
  id: string;
  order: number;
  name: string;
  landmark: string;
  purpose: string;
  noteLinks: NoteLink[];
}

export interface District extends DistrictMeta {
  lesson: Lesson;
}

/** A district's lesson summary, sent to the client alongside the rendered markdown. */
export interface LessonSummary {
  idea: string;
  minutes: number;
  verified: boolean;
}

export type Kpis = Record<string, number>;

/** A fixed camera shot: target on the ground plane, zoom relative to "fit the city", optional extra azimuth and elevation (radians). */
export interface Shot {
  x: number;
  z: number;
  zoom: number;
  az?: number;
  el?: number;
}

export interface TourStop {
  /** Stops tied to a district fly to it and offer its lesson; the opening and closing shots use `camera`. */
  districtId?: string;
  camera?: Shot;
  title: string;
  caption: (kpis: Kpis) => string;
}

export interface KpiDef {
  key: string;
  label: string;
  format: (v: number) => string;
  /** True when a rising value is good news (sets the trend arrow colour). */
  upIsGood: boolean;
}

/** Everything the shared engine needs to run a city on the client. */
export interface CityMeta {
  id: string;
  name: string;
  tagline: string;
  story: string;
  /** City accent: a CSS colour (usually a theme token, so it follows light/dark) and a hex for the 3D world. */
  accent: { css: string; hex: string };
  districts: DistrictMeta[];
  tour: TourStop[];
  kpis: KpiDef[];
  /** Optional: what a district's instrument shows right now, in words (detail panel). */
  live?: (districtId: string, kpis: Kpis) => string;
  /** Optional camera shots the cinematic mode drifts between (it orbits the whole city without them). */
  cinema?: Shot[];
  /** A city that lives at night: the sky stays dark and the windows stay lit whatever the sim clock says. */
  night?: boolean;
  /** A city that stays at one fixed hour of the day (for example 17.5 for golden hour), whatever the sim clock says. */
  hour?: number;
  /** How the districts are ordered, for the district list and the map ("in the order a loan lives"). */
  order: string;
  /** Optional light tuning: a sun colour to lean towards, a sun strength multiplier, and haze [colour, near, far]. */
  light?: { sun?: string; sunBoost?: number; sky?: string; fog?: [string, number, number] };
}

/** Ground-plane layout shared by the 3D world and the 2D map, in world units (x right, z towards the viewer). */
export interface CityLayout {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  districts: Record<string, { x: number; z: number; r: number }>;
  /** Water as one closed polygon, or none. */
  water: [number, number][];
  /** Main road as an ordered polyline through the districts. */
  road: [number, number][];
  /** Centre of the city, where every road meets. */
  centre: [number, number];
}
