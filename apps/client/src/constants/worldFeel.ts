import { atDensity } from '@ff2/shared'

/** A piece standing in front of the player fades to this while the player is behind it (critic, 2026-12-07). */
export const OCCLUDER_ALPHA = 0.4
/** How fast an occluder fades out and back (alpha per ms). */
export const OCCLUDER_FADE_PER_MS = 1 / 150
/** The point of the player checked for being hidden: this far above the foot, the middle of the body (art px). */
export const PLAYER_BODY_LIFT = atDensity(12)

/** Arriving on a map: its name on a paper card in the upper third, after the fade in (village doc, entry card). */
export const NAME_CARD = {
  showMs: 1500,
  fadeMs: 250,
  /** Top of the card, as a share of the screen height. */
  topShare: 0.22,
  padding: atDensity(8),
  height: atDensity(22),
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
