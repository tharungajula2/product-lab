import type { Lesson as EngineLesson } from '../../engine/types';

// ML City content types. Twelve districts, in pipeline order (docs/CITIES.md §6).

export type DistrictId =
  | 'source' | 'sorting' | 'lookout' | 'forge' | 'dam' | 'training'
  | 'arena' | 'balance' | 'test' | 'lighthouse' | 'harbour' | 'weather';

export interface District {
  id: DistrictId;
  order: number;
  name: string;
  landmark: string;
  purpose: string;
  /** Ground colour of the district pad in the valley. */
  colour: string;
}

export type Lesson = EngineLesson & { district: DistrictId };
