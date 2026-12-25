import type Phaser from 'phaser'
import type { Box } from '../names/nameBox'

/** The box a picture's own pixels cover (world px): its frame without the clear border the atlas trimmed off. */
export function pictureBox({ x, y, frame, originX, originY, scaleX, scaleY }: Phaser.GameObjects.Image): Box {
  const left = x + (frame.x - originX * frame.realWidth) * scaleX
  const top = y + (frame.y - originY * frame.realHeight) * scaleY
  return { left, right: left + frame.cutWidth * scaleX, top, bottom: top + frame.cutHeight * scaleY }
}
