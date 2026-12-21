import { atDensity } from '@ff2/shared'

/** The village's name, on its entry card. */
export const VILLAGE_NAME = 'Vila do Sino'

/** Other players' names: light text on a dark chip over the head, so they never read as place labels. */
export const NAME_CHIP = {
  colour: 0x2a2018,
  alpha: 0.7,
  padX: atDensity(3),
  padY: atDensity(1),
} as const
/** Place labels keep this far inside the screen's edge (art px). */
export const PLACE_LABEL_MARGIN = atDensity(4)

/**
 * Another player arriving on the farm or leaving it (critic follow-up of #169): never a hard cut. They pop up from
 * their feet with an overshoot in a ring of the dust the hoe raises, like a rock growing (WILD_APPEAR_FEEL), and
 * leaving they shrink into their feet in the same ring. Whoever already stood there when the farm loaded just stands.
 */
export const FIGURE_COMING_FEEL = {
  arrive: { fromScale: 0.6, ms: 280, ease: 'Back.Out' },
  leave: { toScale: 0, ms: 200, ease: 'Quad.In' },
  /** Puffs round the feet: this many, this far out (tiles), at this scale. */
  puffs: { count: 4, spreadTiles: 0.35, scale: 1 },
} as const
