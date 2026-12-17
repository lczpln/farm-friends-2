import { ACTION, type ActionId } from '../constants/interaction'

/** A piece of plot work waiting in the queue, as far as the bar, the bag and the can care. */
interface BudgetJob {
  action: ActionId
  seedId?: string
  /** An area's plots (#401): each takes a charge of the can. */
  cells?: readonly unknown[]
}

/**
 * Whether the can runs dry before this watering: every watering waiting in the queue takes a charge first, so a
 * stroke over more cells than the can holds stops marking where the water ends (Lucas 2026-12-10).
 */
export function canRunsDry(charges: number, job: BudgetJob, waiting: readonly BudgetJob[]): boolean {
  if (job.action !== ACTION.water) return false
  const uses = waiting.reduce((sum, other) => sum + (other.action === ACTION.water ? (other.cells?.length ?? 1) : 0), 1)
  return uses > charges
}

/** A plot of the farm. */
interface Plot {
  u: number
  v: number
}

/**
 * The plots an area mark adds (#401): those of its plan no earlier mark covers (a drag never pays a plot twice), cut to
 * the water the can has left (`charges`, Infinity for the hoe), centre first as planned.
 */
export function newAreaPlots<T extends Plot>(planned: readonly T[], marked: readonly Plot[], charges: number): T[] {
  const taken = new Set(marked.map((p) => `${p.u},${p.v}`))
  return planned.filter((p) => !taken.has(`${p.u},${p.v}`)).slice(0, Math.max(0, charges))
}
