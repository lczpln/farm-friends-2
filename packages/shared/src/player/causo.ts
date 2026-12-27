import type { Fish } from '../fishing/catalogue'
import { isBridgeOpen } from '../repairs/repairPieces'
import type { PlayerDoc } from './PlayerDoc'

/** Combine prerequisites on the tale itself. E.g. { level: 12, seen: ['cida:serra:pista'] }.
 * The caller still checks the live interaction (speaker, position, timing). */
export interface CausoRequirements {
  level?: number
  seen?: readonly string[]
  riverAccess?: true
  caught?: { fish: Fish['id']; minimum: number }
}

export function meetsCausoRequirements(doc: PlayerDoc, requirements: CausoRequirements): boolean {
  const { level, seen, riverAccess, caught } = requirements
  return (
    (level === undefined || doc.progress.level >= level) &&
    (seen === undefined || seen.every((step) => doc.story.seen.includes(step))) &&
    (!riverAccess || isBridgeOpen(doc.repairs)) &&
    (!caught || (doc.fishing.album[caught.fish]?.caught ?? 0) >= caught.minimum)
  )
}
