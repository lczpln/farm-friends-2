import { atDensity, MINE_ORE, ORE_ITEM_ID, type MineOre } from '@ff2/shared'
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

/**
 * A pickaxe blow on a mine rock (#181 mockup): the strike lands on the cycle's impact frame, the rock flashes white,
 * jolts away from the farmer and the farmer and the rock hold still for the hit-stop, then the chips fly.
 */
export const MINE_HIT_FEEL = {
  flashMs: 50,
  flashColour: 0xffffff,
  joltPx: atDensity(2),
  /** Hit-stop: the farmer's swing and the rock hold this long before the chips fly. */
  holdMs: 70,
  chipsTowardTiles: 0.35,
} as const

/**
 * The ore of a broken rock (#181 mockup): one lump hops out of the gravel in an arc, swells to 1.3 and back, then flies
 * into the Bolsa while "+2 cobre" rises where it was.
 */
export const ORE_HOP_FEEL = {
  hopPx: atDensity(12),
  hopMs: 260,
  /** The lump is drawn smaller than the Bolsa's icon (a chunk off the rock, as the farm's stones), and swells from it. */
  lumpScale: 0.6,
  swellScale: 1.3,
  /** The lump lands this far from the rock (tiles), on the side away from the farmer. */
  reachTiles: 0.6,
} as const

/** The short name of each ore in the "+N" label. */
export const ORE_LABEL: Readonly<Record<string, string>> = {
  [ORE_ITEM_ID.copper]: 'cobre',
  [ORE_ITEM_ID.silver]: 'prata',
  [ORE_ITEM_ID.gold]: 'ouro',
}

/** Toasts of the mine (pt-BR). */
export const MINE_TEXT = {
  locked: (level: number): string => `A mina abre no Nível ${level}`,
} as const
