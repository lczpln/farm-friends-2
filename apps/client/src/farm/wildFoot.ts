import { tileToWorld, vec2, type Vec2, type WildSpot } from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { depthOfFoot } from '../world/depth'

/** The copy of a cut piece draws just over where the piece stood. */
export const OVER_PIECE = 0.5

/** Where a wild piece stands (world px). */
export function footOf(spot: WildSpot): Vec2 {
  return tileToWorld(spot.position.x, spot.position.y, vec2())
}

/** A point this far (tiles) from the piece's foot toward the farmer: where a blow's chips burst. */
export function towardFarmer(spot: WildSpot, farmer: Vec2, tiles: number): Vec2 {
  const dx = farmer.x - spot.position.x
  const dy = farmer.y - spot.position.y
  const length = Math.hypot(dx, dy) || 1
  return vec2(spot.position.x + (dx / length) * tiles, spot.position.y + (dy / length) * tiles)
}

/** +1 when the farmer stands left of the piece on screen (it leans and falls right), else -1. */
export function awayFrom(spot: WildSpot, farmer: Vec2): number {
  const screenDx = spot.position.x - spot.position.y - (farmer.x - farmer.y)
  return screenDx >= 0 ? 1 : -1
}

/** A copy of what stood at `foot` (tiles), on top of the piece's own image (which already shows what stands now) and as tinted. */
export function copyOfPiece(
  scene: Phaser.Scene,
  frame: string,
  foot: Vec2,
  tint: number | undefined,
): Phaser.GameObjects.Image {
  const { x, y } = tileToWorld(foot.x, foot.y, vec2())
  return scene.add
    .image(x, y, PIECES_ATLAS_KEY, frame)
    .setDepth(depthOfFoot(y) + OVER_PIECE)
    .setTint(tint)
}
