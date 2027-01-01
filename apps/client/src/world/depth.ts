import {
  isTiedToGate,
  TILE_HALF_HEIGHT,
  TILE_HALF_WIDTH,
  TILE_HEIGHT,
  TILE_WIDTH,
  tileToWorld,
  vec2,
  type MapPiece,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { BRIDGE_PIECES, DEPTH, FLAT_PIECES } from '../constants/depth'
import { FARMER_BODY_HEIGHT_PX, FARMER_BODY_WIDTH_PX } from '../constants/render'
import { baseOf } from './standingOrder'

/** Depth of a world sprite standing with its foot at world y: lower on screen draws in front (y-sort). */
export function depthOfFoot(footWorldY: number): number {
  return DEPTH.worldSprites + footWorldY
}

/** The world y a y-sorted sprite sorts at (the inverse of depthOfFoot). */
export function sortYOfDepth(depth: number): number {
  return depth - DEPTH.worldSprites
}

/**
 * How far in front of its foot (world px) what is tied to the gate sorts. The gate sorts at the middle of its footprint,
 * a hair before the foot they share, and its next piece half a tile lower: the ribbons hang over the first, not over that.
 */
const TIED_IN_FRONT_PX = 1

/**
 * The world y a map piece sorts at: the middle of its footprint, not its pivot, so a building whose pivot sits off
 * its middle (the forja's lean-to reaches far right of its foot) still draws in front of a farmer behind it. A piece
 * without a footprint sorts at its foot.
 */
export function pieceSortY(piece: MapPiece): number {
  const corners = piece.footprint
  if (corners.length === 0) {
    const footY = tileToWorld(piece.position.x, piece.position.y, vec2()).y
    return isTiedToGate(piece.piece) ? footY + TIED_IN_FRONT_PX : footY
  }
  const { u0, v0, u1, v1 } = baseOf(corners)
  return tileToWorld((u0 + u1) / 2, (v0 + v1) / 2, vec2()).y
}

/** The depth a map piece draws at: flat ground pieces and the bridge under everyone, the rest y-sorted. */
export function depthOfPiece(piece: MapPiece): number {
  if (FLAT_PIECES.has(piece.piece) || BRIDGE_PIECES.has(piece.piece)) return DEPTH.flatPieces
  return depthOfFoot(pieceSortY(piece))
}

/** A box on the ground (world px). */
export interface GroundBox {
  left: number
  top: number
  width: number
  height: number
}

/** Whether something lying on the ground would be painted over somebody whose foot is at a point (world px). */
export function crossesBody({ left, top, width, height }: GroundBox, foot: Vec2): boolean {
  const isBeside = left >= foot.x + FARMER_BODY_WIDTH_PX / 2 || left + width <= foot.x - FARMER_BODY_WIDTH_PX / 2
  const isUnderFeet = top >= foot.y
  const isOverHead = top + height <= foot.y - FARMER_BODY_HEIGHT_PX
  return !isBeside && !isUnderFeet && !isOverHead
}

/**
 * The depth of a mark on a cell that draws over the crowns (`raised`): on the ground while it would cross the farmer,
 * whose foot is at `foot` (critic: it washed out his face as he came to plant). In world px.
 */
export function depthOfRaisedMark(cellMiddle: Vec2, foot: Vec2, raised: number): number {
  const cell = {
    left: cellMiddle.x - TILE_HALF_WIDTH,
    top: cellMiddle.y - TILE_HALF_HEIGHT,
    width: TILE_WIDTH,
    height: TILE_HEIGHT,
  }
  return crossesBody(cell, foot) ? DEPTH.groundMarkers : raised
}

/** Once a frame: a raised mark goes under the farmer as he comes to it, and back up as he leaves. */
export function keepOffFarmer(mark: Phaser.GameObjects.Image, foot: Vec2, raised: number): void {
  const depth = depthOfRaisedMark(mark, foot, raised)
  // Every depth set, even the same one, has the engine sort the whole scene again.
  if (mark.depth !== depth) mark.setDepth(depth)
}
