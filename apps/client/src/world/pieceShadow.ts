import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import type { SunShadowKey } from '../constants/shadow'
import type { FilledBlocks } from './filledBlocks'
import { shadowSweep } from './sunShadow'

/** A stamp lands on whole px: up to this far from where it was asked. */
const STAMP_ROUNDING_PX = 1

/** One piece's ground shadow: its `_sombra` frame, where the piece's foot is (world px) and how tall it stands. */
export interface ShadowStamp {
  frame: string
  /** The map piece it belongs to, when its shadow may change (a tree cut down to its stump). */
  pieceId?: number
  x: number
  y: number
  pivotX: number
  pivotY: number
  /** Art px from the top of the piece's sprite down to the back of its footprint: what casts the shadow. */
  height: number
  /** A silhouette shadow (a lying piece's own frame): its tint, and how far it is dropped from the piece. */
  tint?: number
  drop?: { x: number; y: number }
}

/**
 * Lays a piece's shadow under this sun into a texture whose top left corner is at (left, top), world px, and says in
 * `filled` where it went (px of the texture).
 */
export function layShadow(
  texture: Phaser.GameObjects.RenderTexture,
  left: number,
  top: number,
  stamp: ShadowStamp,
  sun: SunShadowKey,
  filled?: FilledBlocks,
): void {
  const x = stamp.x - left + (stamp.drop?.x ?? 0)
  const y = stamp.y - top + (stamp.drop?.y ?? 0)
  const origin = {
    originX: stamp.pivotX,
    originY: stamp.pivotY,
    ...(stamp.tint !== undefined && { tint: stamp.tint }),
  }
  const frame = texture.scene.textures.getFrame(PIECES_ATLAS_KEY, stamp.frame)
  const fromX = x - frame.realWidth * stamp.pivotX + frame.x - STAMP_ROUNDING_PX
  const fromY = y - frame.realHeight * stamp.pivotY + frame.y - STAMP_ROUNDING_PX
  const width = frame.width + STAMP_ROUNDING_PX * 2
  const height = frame.height + STAMP_ROUNDING_PX * 2
  for (const offset of shadowSweep(stamp.height, sun)) {
    texture.stamp(PIECES_ATLAS_KEY, stamp.frame, x + offset.x, y + offset.y, origin)
    filled?.fill(fromX + offset.x, fromY + offset.y, width, height)
  }
}
