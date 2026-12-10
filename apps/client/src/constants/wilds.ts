import { atDensity } from '@ff2/shared'
import { ACTION, type ActionId } from './interaction'
import { CHARACTER_CYCLE, type CharacterCycle } from './character'

/** The clearing actions (Lucas 2026-12-10): the foice on weeds, the machado on trees and stumps, twigs by hand. */
export type WildAction = typeof ACTION.cut | typeof ACTION.chop | typeof ACTION.gather

export function isWildAction(action: ActionId): action is WildAction {
  return action === ACTION.cut || action === ACTION.chop || action === ACTION.gather
}

/**
 * How a blow plays: the farmer's cycle, how long it takes and when the tool lands in it (ms from its start, the
 * cycle's event frame in art/characters; workTiming.test.ts checks them against the exported sheet).
 */
export const WILD_SWING: Readonly<Record<WildAction, { cycle: CharacterCycle; durationMs: number; impactMs: number }>> =
  {
    [ACTION.cut]: { cycle: CHARACTER_CYCLE.cut, durationMs: 490, impactMs: 200 },
    [ACTION.chop]: { cycle: CHARACTER_CYCLE.chop, durationMs: 560, impactMs: 250 },
    /** Twigs: a deep stoop held while they are gathered (catar "pick" at frame 3). */
    [ACTION.gather]: { cycle: CHARACTER_CYCLE.gather, durationMs: 650, impactMs: 270 },
  }

/**
 * Where the farmer stands to strike (tiles from the piece's foot): beside weeds, a step off a trunk. The stand is
 * inside the server's WILD_REACH_TILES so the blow is never refused for reach.
 */
export const WILD_STAND_TILES = { weeds: 0.55, trunk: 0.95 } as const
/** Stand points tried around the foot, this many, evenly round it; the reachable one nearest the farmer wins. */
export const WILD_STAND_DIRECTIONS = 8

/**
 * What a blow looks like on the piece (Lucas 2026-12-10: movement, animation and look tell what happens): a tree
 * shudders from its foot, weeds squash flat and spring back.
 */
export const WILD_HIT_FEEL = {
  /** A trunk struck: the tree leans this far (degrees) away from the blow and shakes back, in this long. */
  shakeDegrees: 4,
  shakeMs: 260,
  /** Weeds cut: squashed to this height share, then they pop (swell and vanish). */
  weedsSquashY: 0.35,
  weedsSquashMs: 110,
  weedsPopScale: 1.2,
  weedsPopMs: 150,
} as const

/**
 * A tree's fall, timed on the sound arvore_cai (creak, leaves rushing, the trunk landing at 1.15 s): a copy of the
 * tree leans a little away from the farmer while it creaks, then tips over, slowly then fast, lands with a bounce, a
 * puff of dust and a small camera jolt, and fades; the stump stays.
 */
export const TREE_FALL_FEEL = {
  leanDegrees: 8,
  leanMs: 450,
  degrees: 86,
  ms: 700,
  ease: 'Quad.easeIn',
  bounceDegrees: 6,
  bounceMs: 150,
  fadeMs: 320,
  /** The camera jolts when it lands (Phaser camera shake: ms and intensity). */
  shakeMs: 140,
  shakeIntensity: 0.004,
  /** Where the dust rises: this far (tiles) from the foot, along the fall. */
  dustReachTiles: 1.2,
} as const

/** Logs knocked off a fallen tree: hops out along the fall (tiles), spin, a bounce, a rest and a fade. */
export const LOGS_TUMBLE_FEEL = {
  iconId: 'tora',
  count: 3,
  reachTiles: [0.6, 1.4],
  /** Each log lands a little off the fall's line, by this share of its reach. */
  spread: [0.4, -0.1, 0.25],
  staggerMs: 70,
  hopMs: 320,
  hopPx: atDensity(14),
  spinDegrees: 200,
  bouncePx: atDensity(3),
  bounceMs: 90,
  restMs: 500,
  fadeMs: 250,
} as const

/** From the last blow until the fallen tree's logs have settled: its wood flies to the bag then. */
export const TREE_LANDS_MS =
  TREE_FALL_FEEL.leanMs +
  TREE_FALL_FEEL.ms +
  LOGS_TUMBLE_FEEL.staggerMs * (LOGS_TUMBLE_FEEL.count - 1) +
  LOGS_TUMBLE_FEEL.hopMs +
  LOGS_TUMBLE_FEEL.bounceMs * 2 +
  LOGS_TUMBLE_FEEL.restMs

/** A pulled stump is wrenched up out of the ground, tilting away from the farmer, and gone (toco_arrancar's thud at 0.45 s). */
export const STUMP_PULL_FEEL = { liftPx: atDensity(6), tiltDegrees: 18, ease: 'Back.easeIn', ms: 450 } as const

/** Picked twigs are drawn up into the farmer's hands (this high over his foot), shrinking, and are gone. */
export const TWIGS_PICK_FEEL = { handPx: atDensity(14), scale: 0.6, ease: 'Sine.easeIn', ms: 260 } as const

/** Toasts for clearing refusals (pt-BR). */
export const WILD_TEXT = {
  needIronAxe: 'Essa árvore pede um machado de ferro',
  seedFound: 'Achou uma semente!',
  /** Tilling or planting where weeds stand (Lucas 2026-12-10: clear the cell first). */
  clearFirst: 'Roce o mato antes',
} as const
