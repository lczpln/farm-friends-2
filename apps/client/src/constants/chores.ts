import { atDensity } from '@ff2/shared'
import { ACTION, BAG_FULL_SHAKE, BUBBLE_PAPER_COLOURS, type ActionId } from './interaction'

/** Ground work whose places stand apart (a tree needs room round it): each is a chore by itself, with its own number. */
export const LONE_PLACE_ACTIONS: ReadonlySet<ActionId> = new Set([ACTION.plantTree])

/**
 * The pin over each thing the farmer was told to do (Lucas 2026-12-25): a paper disc with its
 * number in the very middle, its beak on the thing. Sizes are art px of the screen: a pin keeps its size as the camera
 * moves away, but for one step down, painted again so its px stay whole.
 */
export const CHORE_PIN = {
  /** The disc is smaller with the camera away: the things stand closer to each other there (critic). */
  radius: { near: atDensity(8), away: atDensity(6.5) },
  /** The camera counts as away below this zoom. */
  awayBelowZoom: 0.85,
  line: atDensity(1),
  /** The beak under the disc, `tuck` of it hidden inside, so it grows out of the paper. */
  beak: { halfWidth: atDensity(3.5), height: atDensity(3), tuck: atDensity(1.5) },
  /** A pin that leans aside: how far from straight up, and its longer beak, so the disc clears what it leans from. */
  lean: { angle: Math.PI / 4, beakHeight: atDensity(4.5) },
  /** Where the beak's tip stands: this share of the thing's height over its foot, within these bounds (world px). */
  tip: { heightShare: 0.78, least: atDensity(4), most: atDensity(50) },
  /** A finger this far from the disc's middle means the number when it is on nothing else, whatever the disc's size. */
  tapReach: atDensity(11),
} as const

/**
 * What a pin's disc should not hide, by the share of it that it would: another number, or a thing one may tap (in the
 * queue or not). A flame counts as a thing, and its beak should not lead to one either. `cut` is for the share of the
 * disc past the screen's edge, `overhead` for the share over what else hangs in the air. Leaning costs a little, and so
 * does moving: a pin stands straight up unless it must not.
 */
export const CHORE_PIN_SIGHT = { number: 2, thing: 1, cut: 1, overhead: 2, leaning: 0.15, moving: 0.1 } as const

/** A torch's flame round its light (`PIECE_LIGHTS`), art px. */
export const TORCH_FLAME = { halfWidth: atDensity(3.5), halfHeight: atDensity(5.5) } as const

export interface ChorePinLook {
  key: string
  outline: number
  /** The disc's edge towards the light (upper left) and away from it, and its face. */
  light: number
  shade: number
  face: number
}

/** The next one he gets to is lime, like nothing else on the ground; the others are the bubbles' paper. */
export const CHORE_PIN_LOOK = {
  next: {
    key: 'chore-pin-next',
    outline: BUBBLE_PAPER_COLOURS.outline,
    light: 0xecf59a,
    shade: 0x9bb82e,
    face: 0xcfe85a,
  },
  waiting: {
    key: 'chore-pin-waiting',
    outline: BUBBLE_PAPER_COLOURS.outline,
    light: BUBBLE_PAPER_COLOURS.light,
    shade: BUBBLE_PAPER_COLOURS.fibre,
    face: BUBBLE_PAPER_COLOURS.paper,
  },
} as const satisfies Record<string, ChorePinLook>

/** How the pins move: they spring up, bounce as they count down, fold away; the next one floats over its thing. */
export const CHORE_PIN_FEEL = {
  inMs: 220,
  inEase: 'Back.easeOut',
  inOvershoot: 2.6,
  outMs: 130,
  outEase: 'Back.easeIn',
  /** A pin folds with this much of the way left, a good step, so it is gone before it could hide his face (critic). */
  foldsAheadTiles: 1.5,
  countScale: 1.25,
  countMs: 160,
  floatPx: atDensity(1),
  floatMs: 1600,
  /** One more does not fit: every pin shakes, as what was tapped does. */
  refuse: BAG_FULL_SHAKE,
} as const
