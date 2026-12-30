import type Phaser from 'phaser'
import { QUEUE_MARK } from '../../constants/cookingQueue'

const { ink, green, light, track, check } = QUEUE_MARK

/** Half the width of each of the seal's rows, from the top, and the check's dots from its middle. */
const SEAL_ROWS = [3, 5, 7, 8, 8, 9, 9, 9, 9, 8, 8, 7, 5, 3]
const CHECK_DOTS = [
  [-5, 0],
  [-3, 2],
  [-1, 2],
  [1, 0],
  [3, -2],
] as const

/** A white check on a green seal, readable on paper: something here is ready. */
export function addReadySeal(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Graphics {
  const seal = scene.add.graphics({ x, y })
  SEAL_ROWS.forEach((half, i) => seal.fillStyle(ink).fillRect(-half - 1, i - 8, half * 2 + 2, 2))
  SEAL_ROWS.slice(1, -1).forEach((half, i) => seal.fillStyle(green).fillRect(1 - half, i - 6, half * 2 - 2, 1))
  seal.fillStyle(check)
  for (const [dotX, dotY] of CHECK_DOTS) seal.fillRect(dotX, dotY - 1, 3, 3)
  return seal
}

export function addPlus(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Graphics {
  const plus = scene.add.graphics({ x, y })
  plus.fillStyle(ink).fillRect(-11, -5, 22, 10).fillRect(-5, -11, 10, 22)
  plus.fillStyle(green).fillRect(-9, -3, 18, 6).fillRect(-3, -9, 6, 18)
  plus.fillStyle(light).fillRect(-9, -3, 18, 2).fillRect(-3, -9, 6, 2)
  return plus
}

/** Fills a small bar drawn on paper, its left edge at the graphics' own place. */
export function drawSmallBar(bar: Phaser.GameObjects.Graphics, width: number, height: number, share: number): void {
  const filled = Math.round((width - 4) * Math.min(1, Math.max(0, share)))
  bar.clear().fillStyle(ink).fillRect(0, 0, width, height)
  bar.fillStyle(track).fillRect(2, 2, width - 4, height - 4)
  bar.fillStyle(green).fillRect(2, 2, filled, height - 4)
  bar.fillStyle(light).fillRect(2, 2, filled, 2)
}
