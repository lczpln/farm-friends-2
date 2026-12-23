import type Phaser from 'phaser'
import { PICK_CELL } from '../../constants/characterPicker'

/** A cell's face with its ink outline, in `colour`, corners cut by a pixel step; drawn once per size and colour. */
export function cellTexture(scene: Phaser.Scene, width: number, height: number, colour: number): string {
  const { edge, ink, lightAlpha, shadeAlpha } = PICK_CELL
  return drawOnce(scene, `${PICK_CELL.keyPrefix}${width}x${height}:${colour}`, width, height, (g) => {
    fillCut(g.fillStyle(ink), 0, width, height)
    g.fillStyle(colour).fillRect(edge, edge, width - 2 * edge, height - 2 * edge)
    g.fillStyle(0xffffff, lightAlpha).fillRect(edge, edge, width - 2 * edge, edge)
    g.fillStyle(0x000000, shadeAlpha).fillRect(edge, height - 2 * edge, width - 2 * edge, edge)
  })
}

/** The wood rim that stands out around the chosen cell by `rimWidth` on every side. */
export function rimTexture(scene: Phaser.Scene, width: number, height: number): string {
  const { rimWidth, edge, ink, rim } = PICK_CELL
  const w = width + 2 * rimWidth
  const h = height + 2 * rimWidth
  return drawOnce(scene, `${PICK_CELL.keyPrefix}aro:${width}x${height}`, w, h, (g) => {
    fillCut(g.fillStyle(ink), 0, w, h)
    fillCut(g.fillStyle(rim), edge, w - 2 * edge, h - 2 * edge)
  })
}

function drawOnce(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (g: Phaser.GameObjects.Graphics) => void,
): string {
  if (scene.textures.exists(key)) return key
  const g = scene.make.graphics({}, false)
  draw(g)
  g.generateTexture(key, width, height)
  g.destroy()
  return key
}

/** A rectangle at (at, at) with its four corners cut by one edge step. */
function fillCut(g: Phaser.GameObjects.Graphics, at: number, width: number, height: number): void {
  const { edge } = PICK_CELL
  g.fillRect(at + edge, at, width - 2 * edge, height)
  g.fillRect(at, at + edge, width, height - 2 * edge)
}
