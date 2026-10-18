import type { DistrictId, Lesson } from '../types';
import { archiveLesson } from './archive';
import { dockLesson } from './dock';
import { draftingLesson } from './drafting';
import { gatehouseLesson } from './gatehouse';
import { guildLesson } from './guild';
import { libraryLesson } from './library';
import { portsLesson } from './ports';
import { powerLesson } from './power';
import { qclabLesson } from './qclab';
import { studioLesson } from './studio';
import { towerLesson } from './tower';
import { workshopLesson } from './workshop';

/** One lesson per district, in cheatsheet format. */
export const lessons: Record<DistrictId, Lesson> = {
  power: powerLesson,
  library: libraryLesson,
  drafting: draftingLesson,
  workshop: workshopLesson,
  ports: portsLesson,
  guild: guildLesson,
  archive: archiveLesson,
  qclab: qclabLesson,
  gatehouse: gatehouseLesson,
  dock: dockLesson,
  tower: towerLesson,
  studio: studioLesson,
};
