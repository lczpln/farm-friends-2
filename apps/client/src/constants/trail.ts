import { atDensity } from '@ff2/shared'
import { SOUND } from './audio'

/** The trail's name on the card shown when it opens (#337). */
export const TRAIL_NAME = 'Trilha'

/** The farm name over each neighbour's gate on the trail (a villager's paper tag, `PaperTag`). */
export const GATE_TAG = {
  /** Paper around the letters, as a villager's tag (`NPC_TAG`). */
  padX: 4,
  padY: 3,
  /** The tag's foot this far above the gate's middle on the ground (world px): clear over the gate's posts and the
   * FAZENDA sign beside it (critic r1). */
  liftPx: atDensity(42),
  /** Longer farm names are cut at a word to this many letters (names go up to 24), so a tag never spans the lane. */
  maxChars: 16,
  /** Fully shown within this many tiles of the farmer, gone beyond `hideTiles`. */
  showTiles: 6,
  hideTiles: 9,
  /** Alpha change per frame while fading. */
  fadeStep: 0.08,
} as const

/** Door bubbles over a trail gate open this much higher than over a piece, clear of the fence (critic r1). */
export const TRAIL_GATE_BUBBLE_LIFT_PX = atDensity(16)

/** The interface sounds the trail uses (no soundscape of its own yet). */
export const TRAIL_UI_SOUNDS = [
  SOUND.bubbles,
  SOUND.tap,
  SOUND.denied,
  SOUND.open,
  SOUND.close,
  SOUND.mapReady,
  SOUND.confirm,
  SOUND.itemIn,
  SOUND.notification,
] as const
