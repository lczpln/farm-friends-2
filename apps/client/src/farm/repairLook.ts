import { ESTUFA_SIDES, REPAIR_ID, repairFrame, type MapPiece, type RepairId } from '@ff2/shared'
import type Phaser from 'phaser'
import type { GroundShadows } from '../world/GroundShadows'
import { shadowStampOf } from '../world/PieceLayer'
import { pieceNameOf } from '../world/pieceName'

/**
 * The frame of a repair's piece at a level; null where nothing stands yet (the weather station's empty site), undefined
 * where the piece keeps its own. The greenhouse shows through its glass how much of it is `planted`.
 */
export function repairLook(repair: RepairId, level: number, planted = 0): string | null | undefined {
  if (repair === REPAIR_ID.estacao && level === 0) return null
  const side = repair === REPAIR_ID.estufa ? ESTUFA_SIDES[level - 1] : undefined
  if (side && planted) return planted >= side * side ? 'estufa_cheia' : 'estufa_brotos'
  return repairFrame(repair, level)
}

/** Draws a repair's piece with that look, its shadow with it. */
export function wearRepair(
  image: Phaser.GameObjects.Image,
  piece: MapPiece,
  look: string | null | undefined,
  shadows: GroundShadows,
): void {
  if (look === null) {
    image.setVisible(false)
    shadows.replace(piece.id, null)
    return
  }
  const shown = pieceNameOf(image)
  const frame = look ?? shown
  // Only the station's site is ever empty: a bica hidden under its garden's scaffold stays hidden.
  const appears = !image.visible && look !== undefined && frame.startsWith(REPAIR_ID.estacao)
  if (frame === shown && !appears) return
  if (frame !== shown) image.setFrame(frame).setName(frame)
  if (appears) image.setVisible(true)
  shadows.replace(piece.id, shadowStampOf(image.texture, frame, piece, image.x, image.y))
}
