// Credit Risk City content types. The districts and lessons beside this file were moved
// verbatim from the first city build; they import these names.

export type DistrictId =
  | 'mint' | 'market' | 'branch' | 'registry' | 'watchtower' | 'recovery'
  | 'observatory' | 'modellab' | 'trading' | 'vault' | 'fortress' | 'storm' | 'port'
  | 'reporting' | 'engineroom' | 'townhall' | 'embassy' | 'studio';

export interface District {
  id: DistrictId;
  order: number;
  name: string;
  landmark: string;
  purpose: string;
  /** Pastel ground colour of the district in the world. */
  colour: string;
}
