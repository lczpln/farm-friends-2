import { ACTION, type ActionId } from '../constants/interaction'

/** A piece of plot work waiting in the queue, as far as the bar, the bag and the can care. */
interface BudgetJob {
  action: ActionId
  seedId?: string
}

/**
 * Whether the can runs dry before this watering: every watering waiting in the queue takes a charge first, so a
 * stroke over more cells than the can holds stops marking where the water ends (Lucas 2026-12-10).
 */
export function canRunsDry(charges: number, job: BudgetJob, waiting: readonly BudgetJob[]): boolean {
  if (job.action !== ACTION.water) return false
  const uses = 1 + waiting.filter((other) => other.action === ACTION.water).length
  return uses > charges
}
