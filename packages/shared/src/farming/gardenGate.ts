import { wildNow, wildSpotsInCell } from '../wilds/wildSpots'
import { expandGarden, GARDEN_START, nextGardenStep, unlockedGardenStep, type GardenStep } from './garden'
import { fenceCellsOf, isNearFence } from './gardenFence'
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
  if (isFenceLineBlocked(ctx, next)) return FARM_REFUSAL.fenceBlocked
  return null
}

/** Pays the next fence step and grows the garden; returns the step, or why not (nothing changed then). */
export function buyGardenStep(ctx: FarmContext): GardenStep | FarmRefusal {
  const refusal = checkBuyGardenStep(ctx)
  if (refusal) return refusal
  const step = expandGarden(ctx.doc)!
  ctx.doc.wallet.reis -= step.price
  return step
}

/** A wild thing's foot this near a fence run (tiles) stands where the run's posts go. */
export const WILD_FENCE_CLEARANCE_TILES = 0.3

/**
 * Whether a wild thing stands where the step's fence will go (#314). The map keeps its wild things off every step's
 * fence and nothing grows on its cells, so this guards against what should never happen. Things inside the new strip
 * stay there for the player to clear (Lucas 2026-12-16).
 */
function isFenceLineBlocked(ctx: FarmContext, step: GardenStep): boolean {
  if (!ctx.fieldOrigin || !ctx.wilds) return false
  const { wilds, fieldOrigin } = ctx
  return fenceCellsOf(fieldOrigin, step).some((cell) =>
    wildSpotsInCell(ctx.doc, wilds, cell.u, cell.v, ctx.now).some(
      (spot) =>
        wildNow(ctx.doc, ctx.ground, spot, ctx.now).stage !== null &&
        isNearFence(fieldOrigin, step, spot.position, WILD_FENCE_CLEARANCE_TILES),
    ),
  )
}
