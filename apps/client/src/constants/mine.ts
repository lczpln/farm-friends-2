import { MINE_ORE, type MineOre } from '@ff2/shared'
import type { DaylightKey } from './lighting'

/**
 * A Lavra on screen (#180, docs/design/mine.md). The mine has no day and night (Lucas 2026-12-17): its light is fixed
 * per floor, always fairly dark with the torches lit; only the first floor gets a little daylight down the way in.
 */

/**
 * The minute the mine's light is read at: midnight, so the pieces take the painted light with no warm low sun
 * (pieceSun) and the torches' lamps are on. Its colour comes from the floor's key below, never from the hour.
 */
export const MINE_LIGHT_MINUTE = 0

/** One fixed light key per depth: the world's multiply colour, the torches at full, a small lift so dark stays stone. */
const mineLight = (colour: number, glow: number): DaylightKey => ({ minute: 0, colour, lights: 1, glow })

/** The first floor: a little grey daylight comes down the way in. */
const FIRST_FLOOR_LIGHT = mineLight(0x8a8494, 0x0a0908)
/** Deeper floors by band (floors 2-5, 6-10, 11-15): darker and colder, the torches doing the work. */
const BAND_LIGHT: readonly DaylightKey[] = [
  mineLight(0x6a6880, 0x08080c),
  mineLight(0x626078, 0x07070c),
  mineLight(0x5a5a74, 0x06060c),
]

/** The light of a floor (1 to 15). */
export function mineLightOfFloor(floor: number): DaylightKey {
  if (floor <= 1) return FIRST_FLOOR_LIGHT
  return BAND_LIGHT[Math.min(BAND_LIGHT.length - 1, Math.floor((floor - 1) / 5))]!
}

/** The pieces-atlas frame a rock of each ore shows (#188): small rocks for stone and copper, big ones for silver and gold. */
export const MINE_ROCK_FRAME: Readonly<Record<MineOre, string>> = {
  [MINE_ORE.stone]: 'rocha_pequena',
  [MINE_ORE.copper]: 'rocha_pequena-cobre',
  [MINE_ORE.silver]: 'rocha_grande-prata',
  [MINE_ORE.gold]: 'rocha_grande-ouro',
}
/** A rock this player broke today shows as gravel until 05:00. */
export const MINE_BROKEN_ROCK_FRAME = 'cascalho'
/** Rocks are drawn as pieces with ids past the map's own (they come from the room, not from Tiled). */
export const MINE_ROCK_PIECE_FIRST_ID = 1_000_000

/** The name card shown on arriving: the mine and the floor. */
export const mineFloorName = (floor: number): string => `A Lavra · Andar ${floor}`
