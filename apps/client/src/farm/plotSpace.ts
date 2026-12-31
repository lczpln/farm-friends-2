import type Phaser from 'phaser'
import type { EstufaRoom } from './rooms/EstufaRoom'

/** Room projection for pooled plot markers, effects and feedback. Phaser reuses a scene on re-entry. */
export const activeEstufas = new WeakMap<Phaser.Scene, EstufaRoom>()
export function estufaOf(scene: Phaser.Scene) {
  return activeEstufas.get(scene)
}

export function placePlotMark(
  scene: Phaser.Scene,
  image: Phaser.GameObjects.Image,
  at: { x: number; y: number },
  depth: number,
) {
  const room = estufaOf(scene)
  const scale = room?.scale ?? 1
  image
    .setPosition(at.x * scale, at.y * scale)
    .setScale(scale)
    .setDepth(room ? room.depth + 4 + depth : depth)
  return scale
}
