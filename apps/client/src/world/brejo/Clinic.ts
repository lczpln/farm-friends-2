import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY, SHADOW_FRAME_SUFFIX } from '../../constants/assets'
import { ROOM_LAYER } from '../../constants/interiors'
import { SHADOW_ALPHA } from '../../constants/shadow'
import type { GroundLayer } from '../../world/GroundLayer'

export function indoors(layer: GroundLayer, images: Phaser.GameObjects.Image[]) {
  const { width, height } = layer.ground
  layer.leaveOut(Array.from({ length: width * height }, (_, i) => ({ u: i % width, v: Math.floor(i / width) })))
  for (const side of layer.bankImages) side.setVisible(false)
  for (const image of images) {
    if (image.name === 'clinica-assoalho') {
      image.setDepth(ROOM_LAYER.boards)
      continue
    }
    if (image.name === 'clinica-parede' || image.name === 'quarto-soleira') {
      image.setDepth(ROOM_LAYER.sill)
      continue
    }
    // As in HouseRoom, keep indoor shadows above the boards and behind the wall.
    image.scene.add
      .image(image.x, image.y, PIECES_ATLAS_KEY, image.name + SHADOW_FRAME_SUFFIX)
      .setDepth(ROOM_LAYER.shadow)
      .setAlpha(SHADOW_ALPHA)
  }
}
