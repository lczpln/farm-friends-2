import type { GardenId } from '../player/PlayerDoc'
import { gardenOrigin, recordFence } from '../layout/gardenLayout'
import { checkGardenPlacement, inGardensWay, type InGardensWay } from '../layout/gardenPlacement'
import { isFenceLineBlocked } from './fenceClearance'
export { WILD_FENCE_CLEARANCE_TILES } from './fenceClearance'
import {
  gardenBounds,
  expandGarden,
  gardenSizeFor,
  nextGardenStep,
  unlockedGardenStep,
  type GardenStep,
} from './garden'
import { FARM_REFUSAL, type FarmContext, type FarmRefusal } from './plots'

/**
 * Paying the garden gate's sign (#139): once a fence step is unlocked by Nível, the player pays its price there, once,
 * and the fence grows. The server decides; the client predicts with the same rule.
 */
export function checkBuyGardenStep(ctx: FarmContext, id: GardenId = 'first', plots?: number): FarmRefusal | null {
  const extra = ctx.doc.layout.secondGarden
  if (id === 'second' && (!extra || extra.building || !ctx.fieldOrigin)) return FARM_REFUSAL.gardenLocked
  const garden = gardenSizeFor(ctx.doc, id)
  const next = nextGardenStep(garden)
  if (!next) return FARM_REFUSAL.gardenFull
  // A replayed sign confirmation must never purchase the following step.
  if (plots !== undefined && next.plots !== plots) return FARM_REFUSAL.gardenLocked
  if (!unlockedGardenStep(ctx.doc.progress.level, garden)) return FARM_REFUSAL.gardenLocked
  if (ctx.doc.wallet.reis < next.price) return FARM_REFUSAL.notEnoughMoney
  if (ctx.fieldOrigin) {
    const origin = id === 'second' ? extra! : gardenOrigin(ctx.doc.layout, ctx.fieldOrigin)
    const { u0, v0 } = gardenBounds(origin, next)
    if (ctx.wilds?.map && checkGardenPlacement({ ...ctx, wilds: ctx.wilds }, { x: u0, y: v0 }, next, id))
      return FARM_REFUSAL.fenceBlocked
    if (!ctx.wilds?.map && isFenceLineBlocked(ctx, origin, next)) return FARM_REFUSAL.fenceBlocked
  }
  return null
}

/** What the owner has to move for the next step to fit (FARM_REFUSAL.fenceBlocked). */
export function inNextStepsWay(ctx: FarmContext, id: GardenId = 'first'): InGardensWay {
  const { doc, fieldOrigin, wilds } = ctx
  const next = nextGardenStep(gardenSizeFor(doc, id))
  if (!next || !fieldOrigin || !wilds?.map) return { pieces: [], fence: [] }
  const origin = id === 'second' ? doc.layout.secondGarden! : gardenOrigin(doc.layout, fieldOrigin)
  const { u0, v0 } = gardenBounds(origin, next)
  return inGardensWay({ ...ctx, wilds }, { x: u0, y: v0 }, next, id)
}

/** Pays the next fence step and grows the garden; returns the step, or why not (nothing changed then). */
export function buyGardenStep(ctx: FarmContext, id: GardenId = 'first', plots?: number): GardenStep | FarmRefusal {
  const refusal = checkBuyGardenStep(ctx, id, plots)
  if (refusal) return refusal
  const step = expandGarden(ctx.doc, id)!
  if (id === 'first' && ctx.fieldOrigin)
    recordFence(ctx.doc.layout, ctx.fieldOrigin, gardenOrigin(ctx.doc.layout, ctx.fieldOrigin), step)
  ctx.doc.wallet.reis -= step.price
  return step
}
