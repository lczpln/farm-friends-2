import { countOf, type PlayerDoc } from '@ff2/shared'
import { ACTION, type ActionId } from '../constants/interaction'

/** What is in the hand: the tool's action and, for planting, the seed. */
export interface Held {
  action: ActionId | undefined
  seedId?: string
}

/**
 * Whether what is in the hand ran out and can do nothing more: the last seed was planted, or the can is dry (the well
 * fills it from the Bolsa). It then puts itself away (Lucas 2026-12-25). The hoe never runs out: energy comes back.
 */
export function isSpent(held: Held, doc: Pick<PlayerDoc, 'inventory' | 'tools'>): boolean {
  if (held.action === ACTION.water) return doc.tools.canCharges < 1
  if (held.seedId) return countOf(doc.inventory, held.seedId) < 1
  return false
}
