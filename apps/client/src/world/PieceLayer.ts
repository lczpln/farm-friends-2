import { tileToWorld, vec2, type GameMap } from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY, SHADOW_FRAME_SUFFIX } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { SHADOW_ALPHA } from '../constants/shadow'
import { depthOfFoot } from './depth'
import type { WorldBounds } from './worldBounds'

/** One ground shadow to stamp into the shared shadow texture. */
export interface ShadowStamp {
  frame: string
  x: number
  y: number
  width: number
  height: number
  originX: number
  originY: number
}

/**
 * Tight integer bounding box around every stamped shadow, so the shadow RenderTexture only allocates video memory
 * where shadows actually fall instead of spanning the entire isometric world bounds.
 */
export function shadowBoundsOf(stamps: readonly ShadowStamp[]): WorldBounds | undefined {
  if (stamps.length === 0) return undefined
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const s of stamps) {
    const left = s.x - s.width * s.originX
    const top = s.y - s.height * s.originY
    if (left < minX) minX = left
    if (top < minY) minY = top
    if (left + s.width > maxX) maxX = left + s.width
    if (top + s.height > maxY) maxY = top + s.height
  }
  const x = Math.floor(minX)
  const y = Math.floor(minY)
  return { x, y, width: Math.ceil(maxX) - x, height: Math.ceil(maxY) - y }
}

/**
 * The map's static pieces (house, props, trees) as y-sorted images, and their ground shadows baked once into one
 * tightly bounded render texture: one draw for every shadow, and overlapping shadows never darken twice.
 */
export function createPieceLayer(scene: Phaser.Scene, map: GameMap): Phaser.GameObjects.Image[] {
  const atlas = scene.textures.get(PIECES_ATLAS_KEY)
  const foot = vec2()
  const stamps: ShadowStamp[] = []

  const images = map.pieces.map((piece) => {
    tileToWorld(piece.position.x, piece.position.y, foot)
    const shadowFrame = `${piece.piece}${SHADOW_FRAME_SUFFIX}`
    if (atlas.has(shadowFrame)) {
      const frame = atlas.get(shadowFrame)
      stamps.push({
        frame: shadowFrame,
        x: foot.x,
        y: foot.y,
        width: frame.width,
        height: frame.height,
        originX: frame.pivotX,
        originY: frame.pivotY,
      })
    }
    // The atlas frame's pivot (the foot) becomes the image's origin.
    return scene.add.image(foot.x, foot.y, PIECES_ATLAS_KEY, piece.piece).setDepth(depthOfFoot(foot.y))
  })

  const shadowBounds = shadowBoundsOf(stamps)
  if (shadowBounds) {
    const shadows = scene.add
      .renderTexture(shadowBounds.x, shadowBounds.y, shadowBounds.width, shadowBounds.height)
      .setOrigin(0, 0)
      .setAlpha(SHADOW_ALPHA)
      .setDepth(DEPTH.shadows)
    for (const s of stamps) {
      shadows.stamp(PIECES_ATLAS_KEY, s.frame, s.x - shadowBounds.x, s.y - shadowBounds.y, {
        originX: s.originX,
        originY: s.originY,
      })
    }
    shadows.render()
  }

  return images
}
