import { atDensity } from '@ff2/shared'

/** A piece standing in front of the player fades to this while the player is behind it (critic, 2026-12-07). */
export const OCCLUDER_ALPHA = 0.4
/** How fast an occluder fades out and back (alpha per ms). */
export const OCCLUDER_FADE_PER_MS = 1 / 150
/** The point of the player checked for being hidden: this far above the foot, the middle of the body (art px). */
export const PLAYER_BODY_LIFT = atDensity(12)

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
/** A signpost's words sit this far above the top of its board (art px). */
export const SIGN_TEXT_LIFT = atDensity(1)
