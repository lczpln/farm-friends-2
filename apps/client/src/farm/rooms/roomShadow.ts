import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY, SHADOW_FRAME_SUFFIX } from '../../constants/assets'
import { ROOM_LAYER } from '../../constants/interiors'
import { SHADOW_ALPHA } from '../../constants/shadow'

/** The shadow a piece casts indoors: over the boards and behind what stands against the wall. */
export function addRoomShadow({ scene, name, x, y }: Phaser.GameObjects.Image, depth = 0): Phaser.GameObjects.Image {
  return scene.add
    .image(x, y, PIECES_ATLAS_KEY, name + SHADOW_FRAME_SUFFIX)
    .setDepth(depth + ROOM_LAYER.shadow)
    .setAlpha(SHADOW_ALPHA)
}
