import type { Biome } from '../account/biomes'
import type { CharacterLook } from '../account/characterLook'
import type { WorldPoint } from '../player/PlayerDoc'
import { sortByTrailOrder } from './trailRules'

/** Every gate on the trail (#671), and what each one is to the player asking. */
export const TRAIL_ROUTE = '/api/trail'

export const TRAIL_GATE_KIND = {
  own: 'own',
  friend: 'friend',
  /** Anyone else's farm: its plaque has a "+", and the gate only offers a friend request. */
  neighbour: 'neighbour',
} as const
export type TrailGateKind = (typeof TRAIL_GATE_KIND)[keyof typeof TRAIL_GATE_KIND]

/** A farm on the trail, the same for everyone: all the map is built from (#671). */
export interface TrailFarm {
  /** The farm's name, the one a visit asks for. */
  farm: string
  /** Read from the farm's point (`trailBiomeOf`): which biome stretch the gate stands in. */
  biome: Biome
  /** The farm's point on the world map: its latitude places the gate (and the village road, at the village's). */
  world: WorldPoint
  /**
   * A farm made while the trail was open stands on this reserved lot at the end of its biome's stretch (0 first), so
   * no other gate moves; absent for every farm sorted in by its latitude.
   */
  lot?: number
}

/** One farm's gate as one player sees it: a farm sign and a mailbox. */
export interface TrailGate extends TrailFarm {
  kind: TrailGateKind
  /** The owner's character name. */
  owner: string
  /** A friend playing right now (as of the trail's seat); always false for anyone else's gate. */
  online: boolean
  /** A friend's look, for their head on the gate's plaque (#639); absent on every other gate. */
  look?: CharacterLook
}

/** The answer to `TRAIL_ROUTE`: every gate north to south, the west one first on a tie. */
export interface TrailReply {
  gates: TrailGate[]
}

/** The trail's reply from its gates in any order. */
export function trailReplyOf(gates: readonly TrailGate[]): TrailReply {
  return { gates: sortByTrailOrder(gates) }
}
