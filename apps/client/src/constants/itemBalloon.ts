import { atDensity } from '@ff2/shared'

/** The thought with an item over a place that made it (world/ItemBalloon). */
export const ITEM_BALLOON = {
  /** How far over the top of the place's picture its tip rests. */
  above: atDensity(2),
  /** The middle and the side of the small item, in the balloon's 32 px icon. */
  emblem: { x: 16, y: 12, side: 12 },
  keyPrefix: 'balao-item:',
} as const
