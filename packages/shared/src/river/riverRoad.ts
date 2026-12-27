import type { SpotId } from '../fishing/catalogue'
import { PUBLIC_SPOT } from '../fishing/catalogue'
import type { PlayerDoc } from '../player/PlayerDoc'
import type { Vec2 } from '../iso/vector'
import { knowsPandoraClue, PANDORA } from '../village/npcLines'
import { isBridgeOpen } from '../repairs/repairPieces'

/**
 * The Rio da estrada (#275): the public river past the farm's bridge, a small map where everyone fishes side by side.
 * The repaired ponte (#271, #272) opens the way; the river's own door always leads back to the player's own farm.
 */
export const RIVER_ROOM_NAME = 'river'
export const RIVER_ROOM_JOIN_PATH = '/api/rooms/river'
export const RIVER_NAME = 'Rio da estrada'
/** Only acknowledges that a scene offered on this seat actually finished loading and played. */
export const RIVER_WITNESS = 'river-witness'
export function expectsShoal(doc: PlayerDoc, bridge: Vec2): boolean {
  const { seen } = doc.story
  // An occupied arrival tile can put the next angler one step to the side.
  return (
    knowsPandoraClue(doc) &&
    !seen.includes(PANDORA.witnessed) &&
    Math.hypot(doc.location.x - bridge.x, doc.location.y - bridge.y) <= 1.5
  )
}
/** The spot fished on the river map: every fish of the public table bites there. */
export const RIVER_SPOT: SpotId = PUBLIC_SPOT
/** The farm's door at the bridge's far end. */
export const RIVER_DOOR = 'para-rio'
/** The river map's door back over the bridge. */
export const RIVER_HOME_DOOR = 'para-fazenda'
export const RIVER_SPAWN = {
  /** On the river map: at the bridge's end, coming from a farm. */
  fromFarm: 'da-fazenda',
  /** On the farm: on the path before the bridge, coming back from the river. */
  farmFromRiver: 'do-rio',
} as const

export const RIVER_REFUSAL = {
  /** The bridge is still a ruin: Tio Cedinho has not repaired it yet. */
  bridgeBroken: 'bridge-broken',
} as const
export type RiverRefusal = (typeof RIVER_REFUSAL)[keyof typeof RIVER_REFUSAL]

/** Whether this player may cross to the river: their own farm's bridge is repaired. */
export function isRiverOpen(doc: PlayerDoc): boolean {
  return isBridgeOpen(doc.repairs)
}
