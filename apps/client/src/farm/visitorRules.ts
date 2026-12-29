import { SOIL_WATER, cropById, type PlotView } from '@ff2/shared'
import { ACTION, type ActionId } from '../constants/interaction'
import { isWildAction } from '../constants/wilds'

/**
 * What a visitor may do on a friend's farm: knock, walk, fish, take with Pegar (#191), throw good luck powder (#359) or call either off, go home and read
 * a repair's name (#272).
 */
const VISITOR_ACTIONS: ReadonlySet<ActionId> = new Set([
  ACTION.walk,
  ACTION.knock,
  ACTION.decorate,
  ACTION.fish,
  ACTION.steal,
  ACTION.wishLuck,
  ACTION.dropChore,
  ACTION.goHome,
  ACTION.repairInfo,
])

/** On a friend's farm every other bubble is the owner's, shown with a padlock so the rule is seen (#405, #439). */
export function isLockedOnVisit(action: ActionId): boolean {
  return !VISITOR_ACTIONS.has(action)
}

/** Clearing a wild thing locks with its own line, "Só pescar visitando"; the rest says it is the owner's. */
export function lockedLineIsFishing(action: ActionId): boolean {
  return isWildAction(action)
}

/** Whether a visitor may throw good luck powder on this plot (#359): on a plant still growing that has none yet. */
export function takesLuck(plot: PlotView | undefined): boolean {
  if (!plot?.cropId || plot.lucky) return false
  const stages = cropById(plot.cropId)?.stages
  return stages !== undefined && plot.stage !== stages.at(-1)
}

/**
 * The one bubble the owner would see on this plot, read from the room's view of it (never the visitor's own doc):
 * none while a crop grows wet.
 */
export function visitorPlotAction(plot: PlotView | undefined): ActionId | null {
  if (!plot || !plot.tilled) return ACTION.till
  if (!plot.cropId) return ACTION.plant
  const stages = cropById(plot.cropId)?.stages
  if (stages && plot.stage === stages.at(-1)) return ACTION.harvest
  return plot.water === SOIL_WATER.wet ? null : ACTION.water
}
