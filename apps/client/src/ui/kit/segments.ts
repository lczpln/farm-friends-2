import type Phaser from 'phaser'

/** A fill's three tones: its lit top row, its body, its shaded bottom row (light from above). */
export interface SegmentTones {
  readonly light: number
  readonly body: number
  readonly shade: number
}

/** One segment of a bar painted in a dark wood slot (the energy bar, the menu's volumes). */
export function fillSegment(
  graphics: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  width: number,
  height: number,
  tones: SegmentTones,
): void {
  graphics.fillStyle(tones.body).fillRect(x, y, width, height)
  graphics.fillStyle(tones.light).fillRect(x, y, width, 1)
  graphics.fillStyle(tones.shade).fillRect(x, y + height - 1, width, 1)
}
