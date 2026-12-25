import type Phaser from 'phaser'
import { NAME_FONT_KEY } from '../constants/entry'
import { PAPER_PANEL_CORNER, PAPER_PANEL_KEY } from '../constants/ui'
import type { Box } from '../names/nameBox'

/**
 * A small paper tag standing in the world (a villager's name, "Fechado" on a door): dark small capitals on the
 * game's paper, placed by the middle of its foot on whole pixels, faded in and out by `alpha`.
 */
export class PaperTag {
  private readonly paper: Phaser.GameObjects.NineSlice
  private readonly text: Phaser.GameObjects.BitmapText
  private alpha = 0

  constructor(
    scene: Phaser.Scene,
    label: string,
    depth: number,
    private readonly padX: number,
    private readonly padY: number,
  ) {
    this.text = scene.add
      // The name font holds capitals only (accented ones too, no digits yet: #456); a small letter would be skipped.
      .bitmapText(0, 0, NAME_FONT_KEY, label.toLocaleUpperCase('pt-BR'))
      .setOrigin(0, 0)
      .setDepth(depth + 1)
    const c = PAPER_PANEL_CORNER
    const width = Math.max(c * 2, this.text.width + padX * 2)
    const height = Math.max(c * 2, this.text.height + padY * 2)
    this.paper = scene.add
      .nineslice(0, 0, PAPER_PANEL_KEY, undefined, width, height, c, c, c, c)
      .setOrigin(0, 0)
      .setDepth(depth)
    this.setAlpha(0)
  }

  makeInteractive() {
    return this.paper.setInteractive()
  }

  get height(): number {
    return this.paper.height
  }

  /** Puts the middle of the tag's foot at a world point. */
  placeFoot(x: number, y: number): void {
    const left = Math.round(x - this.paper.width / 2)
    const top = Math.round(y - this.paper.height)
    this.paper.setPosition(left, top)
    this.text.setPosition(left + Math.round((this.paper.width - this.text.width) / 2), top + this.padY)
  }

  /** Where the tag is (world px); undefined while it does not show. */
  get box(): Box | undefined {
    if (this.alpha <= 0) return undefined
    const { x: left, y: top, width, height } = this.paper
    return { left, top, right: left + width, bottom: top + height }
  }

  /** The tag's top in world px. */
  get top(): number {
    return this.paper.y
  }

  /** Eases towards shown (1) or hidden (0). */
  fadeTowards(target: number, step: number): void {
    const next = target > this.alpha ? Math.min(target, this.alpha + step) : Math.max(target, this.alpha - step)
    if (next !== this.alpha) this.setAlpha(next)
  }

  setAlpha(alpha: number): void {
    this.alpha = alpha
    this.paper.setAlpha(alpha).setVisible(alpha > 0)
    this.text.setAlpha(alpha).setVisible(alpha > 0)
  }

  destroy(): void {
    this.paper.destroy()
    this.text.destroy()
  }
}
