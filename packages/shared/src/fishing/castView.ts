import { closestInZone } from '../commands/placeRules'
import { FLOAT_REACH_TILES, POSITION_SLACK_TILES, ZONE_KIND } from '../constants/reach'
import { vec2, type Vec2 } from '../iso/vector'
import type { GameMap } from '../maps/GameMap'
import type { EpochMs } from '../player/PlayerDoc'
import { BITE_WINDOW_MS } from './fishing'

/**
 * A line in the water as the others on the map see it: where the float lies, when it was cast and when the fish bites.
 * Looks only. What bit and how the fight goes stay between the angler and the server until the line comes in.
 */
export interface CastView extends Vec2 {
  castAt: EpochMs
  biteAt: EpochMs
  /** The angler has the fish on the hook. */
  hooked: boolean
}

/** How a line that had a fish on it came in, told to the others on the map. A fish that never bit is not told. */
export interface LineEnd {
  sessionId: string
  fishId: string
  /** Set when the fish was landed; without it, it got away. */
  sizeCm?: number
}

/** What another player's line is doing. */
export const CAST_PHASE = {
  /** The float rests on the water: no bite yet, or nobody hooked it. */
  floating: 'floating',
  biting: 'biting',
  fighting: 'fighting',
} as const
export type CastPhase = (typeof CAST_PHASE)[keyof typeof CAST_PHASE]

/** A hook struck at the last moment reaches the others this much later: the float stays under until then. */
const HOOK_NEWS_MS = 350

export function castPhaseOf({ biteAt, hooked }: CastView, now: EpochMs): CastPhase {
  if (hooked) return CAST_PHASE.fighting
  const age = now - biteAt
  return age >= 0 && age <= BITE_WINDOW_MS + HOOK_NEWS_MS ? CAST_PHASE.biting : CAST_PHASE.floating
}

/** A farmer's `cast` in a room's state: '' while no line is out. */
export function readCastView(json: string): CastView | undefined {
  return json ? (JSON.parse(json) as CastView) : undefined
}

/** Where the float lies for everyone: where the angler threw it, or the water's nearest edge when that can't be. */
export function floatPlace(map: GameMap, angler: Vec2, thrown?: Vec2): Vec2 {
  const reach = FLOAT_REACH_TILES + POSITION_SLACK_TILES
  const isInReach = thrown !== undefined && Math.hypot(thrown.x - angler.x, thrown.y - angler.y) <= reach
  if (isInReach && closestInZone(map, ZONE_KIND.water, thrown, vec2()) === 0) return vec2(thrown.x, thrown.y)
  const edge = vec2(angler.x, angler.y)
  closestInZone(map, ZONE_KIND.water, angler, edge)
  return edge
}
