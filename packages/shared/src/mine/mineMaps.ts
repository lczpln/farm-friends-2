import { bandOfFloor, MINE_FLOORS } from './constants'

/**
 * The floors of A Lavra are drawn as one Tiled map per band (#180): floors 1-5 share `mina-1`, 6-10 `mina-2`
 * and so on to 26-30, `mina-6` (file names in maps/ without .tmj). The game's map id stays `mina` (the doc says the player is in the
 * mine); the floor picks the file, as a farm's biome picks its farm map.
 */
export const MINE_MAP_FILES = ['mina-1', 'mina-2', 'mina-3', 'mina-4', 'mina-5', 'mina-6'] as const
export type MineMapFile = (typeof MINE_MAP_FILES)[number]

/** The map file a floor (1 to 30) is played on. */
export function mineMapFileOfFloor(floor: number): MineMapFile {
  if (!Number.isInteger(floor) || floor < 1 || floor > MINE_FLOORS) throw new Error(`no mine floor ${floor}`)
  return MINE_MAP_FILES[bandOfFloor(floor)]!
}

/** Zone kinds of a mine floor map: where the day's rocks may stand and where the stair down may open. */
export const MINE_ZONE = {
  /** Rocks are drawn inside these zones every mine day (#181). */
  rocks: 'rochas',
  /** The stair down opens inside these zones (#183), never under an ore rock. */
  stair: 'escada',
} as const
export type MineZoneKind = (typeof MINE_ZONE)[keyof typeof MINE_ZONE]
