import { FARM_REFUSAL, type FarmContext, type FarmRefusal } from '../farming/plots'
import type { Vec2 } from '../iso/vector'
import { isMovablePiece, pieceOf, snappedPosition, type PieceRef } from './layout'
import { checkPlacement } from './placement'

/**
 * "Mover" (#257): puts a piece of the owner's farm at `wanted` (its foot, tiles), snapped to whole tiles from where it
 * stands, if it may stand there. No energy or réis cost (owner default). The server then blocks the ground again.
 */
export function movePiece(ctx: FarmContext, ref: PieceRef, wanted: Vec2): FarmRefusal | null {
  const wilds = ctx.wilds
  const map = wilds?.map
  if (!wilds || !map) return FARM_REFUSAL.notMovable
  const layout = ctx.doc.layout
  const piece = pieceOf(map, layout, ref)
  if (!piece || !isMovablePiece(piece)) return FARM_REFUSAL.notMovable
  const job = ctx.doc.builds[0]
  if (job?.place && job.place.x === piece.position.x && job.place.y === piece.position.y) return FARM_REFUSAL.workBusy
  const position = snappedPosition(piece, wanted, map)
  const refusal = checkPlacement({ ...ctx, wilds }, ref, position)
  if (refusal) return refusal
  if ('placed' in ref) {
    const placed = layout.placed.find((each) => each.id === ref.placed)!
    placed.position = position
    return null
  }
  const drawn = map.pieces.find((each) => each.id === ref.map)!.position
  // Back on the map's own spot: no entry, as if it never moved.
  if (drawn.x === position.x && drawn.y === position.y) delete layout.moved[ref.map]
  else layout.moved[ref.map] = position
  return null
}
