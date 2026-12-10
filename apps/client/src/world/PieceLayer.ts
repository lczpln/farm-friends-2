import { tileToWorld, vec2, type GameMap } from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY, SHADOW_FRAME_SUFFIX } from '../constants/assets'
import { DEPTH, FLAT_PIECES } from '../constants/depth'
import { SHADOW_ALPHA } from '../constants/shadow'
import { depthOfFoot, pieceSortY } from './depth'
import type { WorldBounds } from './worldBounds'

/**
 * The map's static pieces (house, props, trees) as y-sorted images, and their ground shadows baked once into one
 * render texture: one draw for every shadow, and overlapping shadows never darken twice.
 */
export function createPieceLayer(scene: Phaser.Scene, map: GameMap, bounds: WorldBounds): Phaser.GameObjects.Image[] {
  const shadows = scene.add
    .renderTexture(bounds.x, bounds.y, bounds.width, bounds.height)
    .setOrigin(0, 0)
    .setAlpha(SHADOW_ALPHA)
    .setDepth(DEPTH.shadows)
  const atlas = scene.textures.get(PIECES_ATLAS_KEY)
  const foot = vec2()

  const images = map.pieces.map((piece) => {
    tileToWorld(piece.position.x, piece.position.y, foot)
    const shadowFrame = `${piece.piece}${SHADOW_FRAME_SUFFIX}`
    if (atlas.has(shadowFrame)) {
      const frame = atlas.get(shadowFrame)
      shadows.stamp(PIECES_ATLAS_KEY, shadowFrame, foot.x - bounds.x, foot.y - bounds.y, {
        originX: frame.pivotX,
        originY: frame.pivotY,
      })
    }
    // The atlas frame's pivot (the foot) becomes the image's origin.
    const depth = FLAT_PIECES.has(piece.piece) ? DEPTH.flatPieces : depthOfFoot(pieceSortY(piece))
    return scene.add.image(foot.x, foot.y, PIECES_ATLAS_KEY, piece.piece).setDepth(depth)
  })

  shadows.render()
  return images
}
