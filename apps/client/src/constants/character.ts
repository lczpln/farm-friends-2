import {
  atDensity,
  type CharacterBody,
  type CharacterLook,
  type CharacterTone,
  type ToolId,
  type WearChoice,
} from '@ff2/shared'

/**
 * The player's character: atelier's paperdoll (a bare base body plus clothes as layers, all on the same frames).
 * A layer's texture key is personagem_<body>[_<tone>]__<item>[_<variant>], with `corpo` the body itself;
 * personagem_<body>__camadas is the json that orders the layers.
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
  milk: 'ordenhar',
  sneeze: 'espirrar',
  hammer: 'martelar',
  knock: 'bater',
  sit: 'sentar',
  hammock: 'deitar-rede',
  swing: 'balançar',
  climb: 'subir',
  lieDown: 'deitar',
  wake: 'acordar',
  idle: 'idle',
  walk: 'walk',
  till: 'arar',
  water: 'regar',
  plant: 'plantar',
  harvest: 'colher',
  /** A gesture loop while a line types out (the farm-creation talk). */
  talk: 'falar',
  /** The one listening nods once when a line ends. */
  nod: 'concordar',
  /** The machado: a two-handed overhead chop into a trunk (the hit on its event frame). */
  chop: 'cortar',
  /** The foice: a low sweep through tall weeds. */
  cut: 'rocar',
  gather: 'catar',
  /** The picareta: an overhead blow down onto a rock (Lucas 2026-12-11). */
  mine: 'minerar',
  /** The rod (#420): the cast, played once into `fish`. */
  cast: 'lancar',
  /** The rod held out while the line is in the water. */
  fish: 'pescar',
  /** The rod hauled up and back while a fish fights. */
  reel: 'puxar',
  /** From the ground beside a horse into its saddle (#888), played once; backwards, down again. */
  mount: 'montar',
  /** Sitting still in the saddle. */
  astride: 'montado',
  /** In the saddle of a horse that trots, and of one that gallops. */
  trot: 'trotar',
  gallop: 'galopar',
  /** Blowing the horse's whistle. */
  whistle: 'apitar',
  /** A dish tossed up, caught, one bite and chewed (`constants/meals.ts`). */
  eat: 'comer',
  /** Good luck powder thrown up over a friend's plant with both hands (`constants/luck.ts`). */
  wishLuck: 'jogar-pozinho',
} as const
export type CharacterCycle = (typeof CHARACTER_CYCLE)[keyof typeof CHARACTER_CYCLE]

/**
 * Cycles whose drawings the game shows in another order, by their place in the sheet's tag (each place keeps its time).
 * The axe's drawn rest pose slides the blade on through the trunk, so between blows it stays in the wood, is pulled out
 * and drawn back (Lucas 2026-12-25).
 */
export const CYCLE_DRAWING_ORDER: Readonly<Partial<Record<CharacterCycle, readonly number[]>>> = {
  [CHARACTER_CYCLE.chop]: [1, 2, 2, 3, 4, 4],
}

/**
 * The cycles the entry screens' dolls play: they only stand. Only that part of each sheet is baked there, so changing
 * a look stays quick however many work cycles the sheets carry.
 */
export const ENTRY_DOLL_CYCLES: readonly CharacterCycle[] = [CHARACTER_CYCLE.idle]
/** The farm-creation talk's dolls: standing, gesturing while they talk, nodding while they listen. */
export const TALK_DOLL_CYCLES: readonly CharacterCycle[] = [
  CHARACTER_CYCLE.idle,
  CHARACTER_CYCLE.talk,
  CHARACTER_CYCLE.nod,
]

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
 * Footsteps per second while walking (critic, 2026-12-11): a calm walk. Holding the ground exactly at the walking speed
 * would take about 8.7 steps a second with these short legs, which reads as frantic; at this pace the planted foot slides
 * a little, hidden by the dust and the shadow.
 */
export const WALK_STEPS_PER_SECOND = 3
/** The walk cycle plays this much faster than drawn, to take WALK_STEPS_PER_SECOND. */
export const WALK_CYCLE_TIME_SCALE =
  (WALK_STEPS_PER_SECOND * WALK_CYCLE_FRAMES) / (WALK_STEP_FRAMES.length * WALK_DRAWN_FPS)
/** How far behind the foot (tiles, against the walk) a step's puff starts, so it reads as kicked up. */
export const STEP_DUST_BACK_TILES = 0.12

/** The top of a farmer's head over their foot (art px; the doll's frame has headroom above it). */
export const FARMER_HEAD_ABOVE_FOOT = atDensity(25)

/**
 * The tools held in a work cycle, each its own wear layer of the body's wardrobe (art/wear/mao-*.json, #420): the game
 * lays the one of the tier the player owns, so a bronze can is bronze in the hand.
 */
export const HELD_TOOL_WEAR: Readonly<Partial<Record<ToolId, string>>> = {
  regador: 'mao-regador',
  enxada: 'mao-enxada',
  machado: 'mao-machado',
  picareta: 'mao-picareta',
  vara: 'mao-vara',
}
/** The wear variant of each tier (index = tier): the start is the item's own colours (iron; the bamboo rod). */
export const HELD_TOOL_TIER_VARIANT: readonly (string | undefined)[] = [
  undefined,
  'bronze',
  'prata',
  'ouro',
  'diamante',
]

/** The point of every drawing where the right hand holds what is small: seeds, a dish, good luck powder. */
export const HAND_POINT = 'semente-mao'
