import { INTERIOR_MAP, isMapId, MAP_ID, type MapId } from '../maps/mapIds'

/**
 * Where a horse may come (#888): the ONE rule (Lucas 2026-12-29), read by riding, by the doors that make one get off and
 * by the whistle. A new map does not compile until it says so here.
 */
const HORSE_ENTERS: Readonly<Record<MapId, boolean>> = {
  [MAP_ID.farm]: true,
  [MAP_ID.village]: true,
  [MAP_ID.trail]: true,
  [MAP_ID.morro]: true,
  [MAP_ID.river]: true,
  [MAP_ID.mine]: false,
  // The marsh floods: whoever is on the boards when the water comes up is carried off, and a horse would not be.
  [MAP_ID.brejo]: false,
  [MAP_ID.clinic]: false,
  [INTERIOR_MAP.house]: false,
  [INTERIOR_MAP.coop]: false,
  [INTERIOR_MAP.barn]: false,
  [INTERIOR_MAP.estufa]: false,
}

/** `isVisit`: the map is a friend's farm, whose gate is as far as a horse goes. */
export function canHorseEnter(area: string, isVisit = false): boolean {
  return !isVisit && isMapId(area) && HORSE_ENTERS[area]
}
