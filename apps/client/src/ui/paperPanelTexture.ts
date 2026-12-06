import Phaser from 'phaser'
import { BUBBLE_PAPER_COLOURS } from '../constants/interaction'
import { PAPER_PANEL_CORNER, PAPER_PANEL_SIZE } from '../constants/ui'

/**
 * A small paper panel (tone outline, light on the upper left edge, shade on the lower right) to stretch as a
 * nine-slice for paper UI: the "tool in hand" strip and its button. Drawn in code like the bubbles until atelier's
 * paper material is exported for the game.
 */
export function createPaperPanelTexture(scene: Phaser.Scene, key: string): void {
  const size = PAPER_PANEL_SIZE
  const corner = PAPER_PANEL_CORNER
  const g = scene.make.graphics({}, false)
  g.fillStyle(BUBBLE_PAPER_COLOURS.outline).fillRoundedRect(0, 0, size, size, corner)
  g.fillStyle(BUBBLE_PAPER_COLOURS.shade).fillRoundedRect(1, 1, size - 2, size - 2, corner - 1)
  g.fillStyle(BUBBLE_PAPER_COLOURS.light).fillRoundedRect(1, 1, size - 3, size - 3, corner - 1)
  g.fillStyle(BUBBLE_PAPER_COLOURS.paper).fillRoundedRect(2, 2, size - 4, size - 4, corner - 2)
  g.generateTexture(key, size, size)
  g.destroy()
}

/** The marker over a cell waiting to be worked: a filled diamond the size of a tile. */
export function createDiamondTexture(scene: Phaser.Scene, key: string, width: number, height: number): void {
  const g = scene.make.graphics({}, false)
  g.fillStyle(0xffffff).fillPoints(
    [
      new Phaser.Math.Vector2(width / 2, 0),
      new Phaser.Math.Vector2(width, height / 2),
      new Phaser.Math.Vector2(width / 2, height),
      new Phaser.Math.Vector2(0, height / 2),
    ],
    true,
  )
  g.generateTexture(key, width, height)
  g.destroy()
}
