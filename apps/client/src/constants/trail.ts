import { atDensity } from '@ff2/shared'
import { SOUND } from './audio'

/** The trail's name on the card shown when it opens (#337). */
export const TRAIL_NAME = 'Trilha'

/** The farm name over each neighbour's gate on the trail (a villager's paper tag, `PaperTag`). */
export const GATE_TAG = {
  /** Paper around the letters, as a villager's tag (`NPC_TAG`). */
  padX: 4,
  padY: 3,
  /** The tag's foot this far above the gate's middle on the ground (world px): over the gate's posts. */
  liftPx: atDensity(30),
  /** Fully shown within this many tiles of the farmer, gone beyond `hideTiles`. */
  showTiles: 6,
  hideTiles: 9,
  /** Alpha change per frame while fading. */
  fadeStep: 0.08,
} as const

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
