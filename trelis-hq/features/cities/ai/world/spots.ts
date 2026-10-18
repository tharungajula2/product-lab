import { BELT_Z, DISTRICT_POS as D } from '../layout';

// Where task crates rest at each stage of the foundry, and where the robots stand. World coordinates [x, y, z].

export type Spot = [number, number, number];

/** Drafting Room: crates on the drafting tables in front of the hall. */
export const DRAFT_SPOTS: Spot[] = Array.from({ length: 8 }, (_, i) => [D.drafting.x - 2.4 + (i % 4) * 1.6, 0.5, D.drafting.z + 3.1 + Math.floor(i / 4) * 1.4]);

/** The queue on the Build Line between the Drafting Room and the Workshop. */
export const READY_SPOTS: Spot[] = Array.from({ length: 16 }, (_, i) => [-31 + (i % 8) * 1.4, 0.55, BELT_Z - 0.55 + Math.floor(i / 8) * 1.1]);

/** Workshop benches, one per agent. */
export const BENCH: Spot[] = [-4.5, -1.5, 1.5, 4.5].map((dx) => [D.workshop.x + dx, 0, D.workshop.z - 1.2]);

/** Where each agent goes to use a tool: the Ports' north edge. */
export const PORT_DOOR: Spot[] = BENCH.map((_, i) => [D.ports.x - 3 + i * 2, 0, D.ports.z - D.ports.r - 0.2]);

/** Finished work waiting for the QC Lab, on the Build Line. */
export const REVIEW_SPOTS: Spot[] = Array.from({ length: 12 }, (_, i) => [-3 + (i % 6) * 1.4, 0.55, BELT_Z - 0.55 + Math.floor(i / 6) * 1.1]);

/** The two QC benches. */
export const QC_SPOTS: Spot[] = [-2.2, 2.2].map((dx) => [D.qclab.x + dx, 1.2, D.qclab.z + 2.6]);

/** Where boats start: the berth beside the Dock's quay. */
export const BERTH: Spot = [55, 0.3, -3];
