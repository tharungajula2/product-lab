import type { Lesson as EngineLesson } from '../../engine/types';

// AI City content types. Twelve districts, in build order (docs/CITIES.md §5).

export type DistrictId =
  | 'power' | 'library' | 'drafting' | 'workshop' | 'ports' | 'guild'
  | 'archive' | 'qclab' | 'gatehouse' | 'dock' | 'tower' | 'studio';

export interface District {
  id: DistrictId;
  order: number;
  name: string;
  landmark: string;
  purpose: string;
  /** Ground colour of the district pad in the night world. */
  colour: string;
}

export type Lesson = EngineLesson & { district: DistrictId };
