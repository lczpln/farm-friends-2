import { wildNow, wildSpotsInCell } from '../wilds/wildSpots'
import { fenceCellsOf, isNearFence } from './gardenFence'
import type { FieldOrigin } from './garden'
import type { GardenSize } from '../player/PlayerDoc'
import type { FarmContext } from './plots'

/** A wild thing's foot this near a fence run (tiles) stands where the run's posts go. */
export const WILD_FENCE_CLEARANCE_TILES = 0.3

/**
 * Whether a wild thing stands where the step's fence will go (#314). The map keeps its wild things off every step's
 * fence and nothing grows on its cells, so this guards against what should never happen. Things inside the new strip
 * stay there for the player to clear (Lucas 2026-12-16).
 */
export function isFenceLineBlocked(ctx: FarmContext, fieldOrigin: FieldOrigin, step: GardenSize): boolean {
  const { wilds } = ctx
  if (!wilds) return false
  return fenceCellsOf(fieldOrigin, step).some((cell) =>
    wildSpotsInCell(ctx.doc, wilds, cell.u, cell.v, ctx.now).some(
      (spot) =>
        wildNow(ctx.doc, ctx.ground, spot, ctx.now).stage !== null &&
        isNearFence(fieldOrigin, step, spot.position, WILD_FENCE_CLEARANCE_TILES),
    ),
  )
}
