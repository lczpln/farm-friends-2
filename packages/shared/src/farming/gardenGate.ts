import { gardenOrigin, recordFence } from '../layout/gardenLayout'
import { checkGardenPlacement } from '../layout/placement'
import { isFenceLineBlocked } from './fenceClearance'
export { WILD_FENCE_CLEARANCE_TILES } from './fenceClearance'
import { gardenBounds, expandGarden, GARDEN_START, nextGardenStep, unlockedGardenStep, type GardenStep } from './garden'
import { FARM_REFUSAL, type FarmContext, type FarmRefusal } from './plots'

/**
 * Paying the garden gate's sign (#139): once a fence step is unlocked by Nível, the player pays its price there, once,
 * and the fence grows. The server decides; the client predicts with the same rule.
 */
export function checkBuyGardenStep(ctx: FarmContext): FarmRefusal | null {
  const garden = ctx.doc.garden ?? GARDEN_START
  const next = nextGardenStep(garden)
  if (!next) return FARM_REFUSAL.gardenFull
  if (!unlockedGardenStep(ctx.doc.progress.level, garden)) return FARM_REFUSAL.gardenLocked
  if (ctx.doc.wallet.reis < next.price) return FARM_REFUSAL.notEnoughMoney
  if (ctx.fieldOrigin) {
    const origin = gardenOrigin(ctx.doc.layout, ctx.fieldOrigin)
    const { u0, v0 } = gardenBounds(origin, next)
    if (ctx.wilds?.map && checkGardenPlacement({ ...ctx, wilds: ctx.wilds }, { x: u0, y: v0 }, next))
      return FARM_REFUSAL.fenceBlocked
    if (!ctx.wilds?.map && isFenceLineBlocked(ctx, origin, next)) return FARM_REFUSAL.fenceBlocked
  }
  return null
}

/** Pays the next fence step and grows the garden; returns the step, or why not (nothing changed then). */
export function buyGardenStep(ctx: FarmContext): GardenStep | FarmRefusal {
  const refusal = checkBuyGardenStep(ctx)
  if (refusal) return refusal
  const step = expandGarden(ctx.doc)!
  if (ctx.fieldOrigin) recordFence(ctx.doc.layout, ctx.fieldOrigin, gardenOrigin(ctx.doc.layout, ctx.fieldOrigin), step)
  ctx.doc.wallet.reis -= step.price
  return step
}
