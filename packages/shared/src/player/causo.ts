import type { MapId } from '../maps/mapIds'
import type { Fish } from '../fishing/catalogue'
import { isBridgeOpen } from '../repairs/repairPieces'
import type { PlayerDoc } from './PlayerDoc'

/** Combine prerequisites on the tale itself. E.g. { level: 12, seen: ['cida:serra:pista'] }.
 * The caller still checks the live interaction (speaker, position, timing). */
export interface CausoRequirements {
  world?: { map?: MapId; hours?: readonly [number, number]; raining?: boolean }
  level?: number
  seen?: readonly string[]
  riverAccess?: true
  caught?: { fish: Fish['id']; minimum: number }
}

export interface CausoWorld {
  map: MapId
  minute: number
  raining: boolean
}

/** Clock ranges include the opening minute and exclude the closing minute, even over midnight. */
function matchesWorld(rule: NonNullable<CausoRequirements['world']>, live?: CausoWorld) {
  if (
    !live ||
    (rule.map !== undefined && live.map !== rule.map) ||
    (rule.raining !== undefined && live.raining !== rule.raining)
  )
    return false
  if (!rule.hours) return true
  const [from, to] = rule.hours
  const hour = live.minute / 60
  return from < to ? hour >= from && hour < to : hour >= from || hour < to
}

export function meetsCausoRequirements(doc: PlayerDoc, requirements: CausoRequirements, live?: CausoWorld): boolean {
  const { level, seen, riverAccess, caught } = requirements
  return (
    (!requirements.world || matchesWorld(requirements.world, live)) &&
    (level === undefined || doc.progress.level >= level) &&
    (seen === undefined || seen.every((step) => doc.story.seen.includes(step))) &&
    (!riverAccess || isBridgeOpen(doc.repairs)) &&
    (!caught || (doc.fishing.album[caught.fish]?.caught ?? 0) >= caught.minimum)
  )
}
