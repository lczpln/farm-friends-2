import {
  WALK_SPEED_TILES_PER_SECOND,
  atDensity,
  type CharacterBody,
  type CharacterLook,
  type CharacterTone,
  type WearChoice,
} from '@ff2/shared'

/**
 * The player's character: atelier's paperdoll (a bare base body plus clothes as layers, all on the same frames).
 * Texture keys follow atelier's export: personagem_<body>[_<tone>]__<item>[_<variant>], with `corpo` the body
 * itself and `camadas` the json that orders the layers.
 */
export const CHARACTER_KEY_PREFIX = 'personagem_'
export const CHARACTER_ITEM_SEPARATOR = '__'
export const CHARACTER_BODY_ITEM = 'corpo'
export const CHARACTER_LAYERS_ITEM = 'camadas'
/** A look baked into one texture (body and clothes stamped together) is kept under this prefix + its layers. */
export const BAKED_CHARACTER_PREFIX = 'paperdoll:'

/** Base bodies and skin tones atelier exports (art/characters/*.json); no tone is the default skin. */
export const CHARACTER_BODY = { man: 'homem', woman: 'mulher' } as const satisfies Record<string, CharacterBody>
export const SKIN_TONE = { morena: 'morena', escura: 'escura' } as const satisfies Record<string, CharacterTone>
export type { CharacterBody, CharacterTone as SkinTone }

/**
 * Animation cycles in the sheets; a cycle's tag is `<cycle>-<facing>` (idle-down, walk-up-left...). The work cycles
 * (critique 01) hold their tool only while they play: the hoe in `arar`, the can in `regar`.
 */
export const CHARACTER_CYCLE = {
  idle: 'idle',
  walk: 'walk',
  till: 'arar',
  water: 'regar',
  plant: 'plantar',
  harvest: 'colher',
  /** The machado: a two-handed overhead chop into a trunk (the hit on its event frame). */
  chop: 'cortar',
  /** The foice: a low sweep through tall weeds. */
  cut: 'rocar',
  gather: 'catar',
} as const
export type CharacterCycle = (typeof CHARACTER_CYCLE)[keyof typeof CHARACTER_CYCLE]

/**
 * The cycles the entry screens' dolls play: they only stand. Only that part of each sheet is baked there, so changing
 * a look stays quick however many work cycles the sheets carry.
 */
export const ENTRY_DOLL_CYCLES: readonly CharacterCycle[] = [CHARACTER_CYCLE.idle]

/** How a character looks (body, skin, what they wear) and one worn item: the shared shape the server stores. */
export type { CharacterLook, WearChoice as WornItem }

/** The farmer the player starts as, until the character creator exists (M3 with accounts). */
export const DEFAULT_LOOK: CharacterLook = {
  body: CHARACTER_BODY.man,
  wearing: [
    { item: 'botas' },
    { item: 'calca', variant: 'caqui' },
    { item: 'camisa', variant: 'azul' },
    { item: 'cabelo-curto' },
    { item: 'chapeu' },
  ],
}

/** The walk cycle's frames (art/characters/*.json, cycle `walk`). */
export const WALK_CYCLE_FRAMES = 8
/**
 * The walk cycle's frames where a foot lands (the `step` events of the walk in art/characters/*.json): a footstep's
 * sound and dust go off there, so they keep time with the feet at any pace.
 */
export const WALK_STEP_FRAMES: readonly number[] = [0, 4]
/** The walk cycle's pace as drawn (art/characters/*.json, walk `fps`). */
export const WALK_DRAWN_FPS = 10
/**
 * The ground one step of the walk covers, in tiles: how far the planted foot slides back under the body (art/models/
 * personagem.py WALK_STRIDE_DEG; measured on the model: 0.978 units of the 2.64 that make a tile's side).
 */
export const WALK_STEP_TILES = 0.37
/** The ground the walk cycle covers per second as drawn, in tiles. */
const WALK_DRAWN_TILES_PER_SECOND = (WALK_STEP_TILES * WALK_STEP_FRAMES.length * WALK_DRAWN_FPS) / WALK_CYCLE_FRAMES
/** The walk cycle plays this much faster than drawn, so the planted foot keeps pace with the ground going by. */
export const WALK_CYCLE_TIME_SCALE = WALK_SPEED_TILES_PER_SECOND / WALK_DRAWN_TILES_PER_SECOND
/** How far behind the foot (tiles, against the walk) a step's puff starts, so it reads as kicked up. */
export const STEP_DUST_BACK_TILES = 0.12

/** The top of a farmer's head over their foot (art px; the doll's frame has headroom above it). */
export const FARMER_HEAD_ABOVE_FOOT = atDensity(25)
