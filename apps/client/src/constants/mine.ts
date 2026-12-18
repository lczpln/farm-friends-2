import { atDensity, MINE_ORE, ORE_ITEM_ID, type MineOre } from '@ff2/shared'
import { LIGHT_MAP_DEPTH, type DaylightKey } from './lighting'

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
  /** The lump is drawn a little smaller than the Bolsa's icon (a chunk off the rock), and swells from it. */
  lumpScale: 0.8,
  swellScale: 1.3,
  /** A cream rim round the lump (critic r1: it vanished on the dark floor): copies this far out on each side. */
  rimPx: atDensity(1),
  rimColour: 0xf4e4c1,
  /** At the top of the hop it glints: a white flash this long. */
  glintMs: 70,
  /** The lump lands this far from the rock (tiles), on the side away from the farmer. */
  reachTiles: 0.6,
} as const

/** The "+N" beside the ore's icon is in the metal's colour (critic r1: icon, not the word). */
export const ORE_LABEL_TINT: Readonly<Record<string, number>> = {
  [ORE_ITEM_ID.copper]: 0xf0a06a,
  [ORE_ITEM_ID.silver]: 0xe4ebf2,
  [ORE_ITEM_ID.gold]: 0xffd75e,
}

/**
 * The rock's labels are staggered (critic r1): "-2" on each blow, then the ore's "+N" over the rock's top when the
 * lump lands, then the blows' XP last and higher.
 */
export const MINE_LABELS = {
  /** The XP rises this long after the ore's label, and this much higher. */
  xpAfterMs: 300,
  xpAbove: atDensity(14),
} as const

/**
 * A pickaxe too weak for the rock (#182): the swing plays to the bite, then the pickaxe bounces back up (the cycle's
 * frames 3 to 1 over `bounceMs`) while the rock jolts `joltPx` and back, with the denied sound. A paper over the rock
 * names the pickaxe it asks for (its icon, its Nível and who forges it), held `noteHoldMs`, then shrinking away.
 */
export const WEAK_PICKAXE_FEEL = {
  bounceFromFrame: 3,
  bounceToFrame: 1,
  bounceMs: 120,
  joltPx: atDensity(1),
  noteHoldMs: 1800,
} as const

/** Toasts and papers of the mine (pt-BR). */
export const MINE_TEXT = {
  locked: (level: number): string => `A mina abre no Nível ${level}`,
  /** The paper over a rock the pickaxe can't break: the Nível the right one opens at and who forges it (#182). */
  missingPickaxe: (level: number, smith: string): string => `Nível ${level} · ${smith}`,
} as const

/**
 * A glint over an ore rock's vein (#181, #188 critic): the light map darkens the nuggets with the rock, so a small
 * star drawn over the light map blinks slowly on every standing ore rock and players find ore in the dark. Drawn in
 * code from these rows (provisional, like the bubble's padlock): `#` the white core, `+` the arms the metal's colour.
 */
export const ORE_GLINT = {
  key: 'brilho-minerio',
  rows: [
    '....+....',
    '....+....',
    '...+#+...',
    '..+###+..',
    '++#####++',
    '..+###+..',
    '...+#+...',
    '....+....',
    '....+....',
  ],
  core: 0xffffff,
  /** Over the light map (it multiplies the world), under the names and bubbles. */
  depth: LIGHT_MAP_DEPTH + 1,
  /** Where on the rock: this share of its height up from the foot, this share of its width off the middle. */
  heightShare: 0.45,
  sideShare: 0.18,
  blinkMs: 260,
  restMs: 1700,
  /** Each rock blinks at its own moment: up to this much later than the others. */
  phaseMs: 1400,
} as const

/** The glint's arms take the metal's colour. */
export const ORE_GLINT_TINT: Readonly<Record<Exclude<MineOre, 'stone'>, number>> = {
  [MINE_ORE.copper]: 0xffa45c,
  [MINE_ORE.silver]: 0xdff0ff,
  [MINE_ORE.gold]: 0xffe066,
}
