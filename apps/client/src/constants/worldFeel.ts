import { atDensity } from '@ff2/shared'

/** Arriving on a map: its name as a title on a plank just under the HUD, sliding in after the fade in and out again. */
export const NAME_CARD = {
  showMs: 1500,
  slideMs: 300,
  /** How far the plank slides (art px). */
  slide: atDensity(12),
  /** Gap under the HUD bar (art px). */
  gap: atDensity(6),
  padding: atDensity(12),
  height: atDensity(28),
} as const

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
