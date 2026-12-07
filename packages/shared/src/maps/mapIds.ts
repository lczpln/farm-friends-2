/** The game's maps (file names in maps/ without .tmj) and the spawns their doors lead to. */
export const MAP_ID = { farm: 'farm', village: 'vila' } as const
export type MapId = (typeof MAP_ID)[keyof typeof MAP_ID]

/** Named spawns: where a door between the farm and the village puts the player. */
export const MAP_SPAWN = {
  /** On the farm: at its gate, coming back from the village. */
  farmFromVillage: 'da-vila',
  /** In the village: inside its gate, coming from a farm. */
  villageFromFarm: 'da-fazenda',
} as const

/**
 * Zones the client draws as plain boxes until a building's art exists (Lucas, 2026-12-07: art and map in
 * parallel, boxes first). The zone's name is the label; the box stands on the zone's cells and blocks them.
 */
export const PLACEHOLDER_ZONE_KIND = 'predio-provisorio'

const MAP_IDS: ReadonlySet<string> = new Set(Object.values(MAP_ID))

export function isMapId(value: unknown): value is MapId {
  return typeof value === 'string' && MAP_IDS.has(value)
}
