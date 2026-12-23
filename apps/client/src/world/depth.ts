import { tileToWorld, vec2, type MapPiece } from '@ff2/shared'
import { BRIDGE_PIECES, DEPTH, FLAT_PIECES } from '../constants/depth'

/** Depth of a world sprite standing with its foot at world y: lower on screen draws in front (y-sort). */
export function depthOfFoot(footWorldY: number): number {
  return DEPTH.worldSprites + footWorldY
}

/** The world y a y-sorted sprite sorts at (the inverse of depthOfFoot). */
export function sortYOfDepth(depth: number): number {
  return depth - DEPTH.worldSprites
}

/**
 * The world y a map piece sorts at: the middle of its footprint, not its pivot, so a building whose pivot sits off
 * its middle (the forja's lean-to reaches far right of its foot) still draws in front of a farmer behind it. A piece
 * without a footprint sorts at its foot.
 */
export function pieceSortY(piece: MapPiece): number {
  const corners = piece.footprint
  if (corners.length === 0) return tileToWorld(piece.position.x, piece.position.y, vec2()).y
  let u = 0
  let v = 0
  for (const corner of corners) {
    u += corner.x
    v += corner.y
  }
  return tileToWorld(u / corners.length, v / corners.length, vec2()).y
}

/** The depth a map piece draws at: flat ground pieces and the bridge under everyone, the rest y-sorted. */
export function depthOfPiece(piece: MapPiece): number {
  if (FLAT_PIECES.has(piece.piece) || BRIDGE_PIECES.has(piece.piece)) return DEPTH.flatPieces
  return depthOfFoot(pieceSortY(piece))
}
