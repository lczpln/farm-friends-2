import type { Biome } from '../account/biomes'
import type { CharacterLook } from '../account/characterLook'
import type { WorldPoint } from '../player/PlayerDoc'
import { sortByTrailOrder } from './trailRules'

/** The trail's gates of the player (#337, part 2): their own, their friends' and the day's suggested neighbours. */
export const TRAIL_ROUTE = '/api/trail'

export const TRAIL_GATE_KIND = {
  own: 'own',
  friend: 'friend',
  /** A suggested neighbour: blue sign with a + (players with fewer than three friends). */
  suggested: 'suggested',
} as const
export type TrailGateKind = (typeof TRAIL_GATE_KIND)[keyof typeof TRAIL_GATE_KIND]

/** One gate on the trail: a farm sign and a mailbox. */
export interface TrailGate {
  kind: TrailGateKind
  /** The owner's character name. */
  owner: string
  /** The farm's name, the one a visit asks for. */
  farm: string
  /** Read from the farm's point (`trailBiomeOf`): which biome stretch the gate stands in. */
  biome: Biome
  /** The farm's point on the world map: its latitude places the gate (and the village road, at the village's). */
  world: WorldPoint
  /** A friend playing right now (as of the trail's seat); always false for the player's own and suggested gates. */
  online: boolean
  /** A friend's look, for their head on the gate's plaque (#639); absent on the player's own and suggested gates. */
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
