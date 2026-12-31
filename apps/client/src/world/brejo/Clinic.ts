import type Phaser from 'phaser'
import { ROOM_LAYER } from '../../constants/interiors'
import { addRoomShadow } from '../../farm/rooms/roomShadow'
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
    addRoomShadow(image)
  }
}
