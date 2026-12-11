import type Phaser from 'phaser'
import { PLAQUE_FONT_KEY } from '../constants/entry'
import { VILLAGE_SCENE } from '../constants/entryArt'
import { CLOSED_PLAQUE } from '../constants/village'

/**
 * A wooden plank hung by a string from a nail on a villager's door, a word painted on it in cream ("Fechado" at night,
 * critic 2026-12-11: a paper chip floating before the door read as interface, not as part of the village). The plank is
 * the atelier screen scene `vila-fechado`; the string is two short lines of twine from the nail to its top corners.
 */
export class HangingPlaque {
  private readonly string: Phaser.GameObjects.Graphics
  private readonly plank: Phaser.GameObjects.Image
  private readonly text: Phaser.GameObjects.BitmapText

  /** `nailX`/`nailY`: the nail on the door (world px); the plank hangs under it. */
  constructor(scene: Phaser.Scene, label: string, nailX: number, nailY: number, depth: number) {
    const { drop, inset, twine, twineWidth, nail, nailSize, textNudgeY } = CLOSED_PLAQUE
    // made first at the plank's depth: drawn under it, never under the door it hangs on
    this.string = scene.add.graphics().setDepth(depth)
    this.plank = scene.add.image(0, 0, VILLAGE_SCENE.closedPlank).setOrigin(0, 0).setDepth(depth)
    const left = Math.round(nailX - this.plank.width / 2)
    const top = Math.round(nailY + drop)
    this.plank.setPosition(left, top)
    this.text = scene.add
      // The plaque font holds capitals only (atelier "case": "upper"); a small letter would be skipped.
      .bitmapText(0, 0, PLAQUE_FONT_KEY, label.toLocaleUpperCase('pt-BR'))
      .setDepth(depth + 1)
    this.text.setPosition(
      left + Math.round((this.plank.width - this.text.width) / 2),
      top + Math.round((this.plank.height - this.text.height) / 2) + textNudgeY,
    )
    this.string.lineStyle(twineWidth, twine)
    this.string.lineBetween(nailX, nailY, left + inset, top + twineWidth)
    this.string.lineBetween(nailX, nailY, left + this.plank.width - inset, top + twineWidth)
    this.string.fillStyle(nail)
    this.string.fillRect(Math.round(nailX - nailSize / 2), Math.round(nailY - nailSize / 2), nailSize, nailSize)
    this.setVisible(false)
  }

  setVisible(visible: boolean): void {
    this.plank.setVisible(visible)
    this.text.setVisible(visible)
    this.string.setVisible(visible)
  }

  /** The plank's top (world px): where a snore starts. */
  get top(): number {
    return this.plank.y
  }

  destroy(): void {
    this.plank.destroy()
    this.text.destroy()
    this.string.destroy()
  }
}
