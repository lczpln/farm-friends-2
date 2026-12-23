import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import { BUBBLE_BADGE, BUBBLE_LIST } from '../constants/interaction'
import { LABEL_FONT_KEY } from '../constants/ui'
import { paperPillTexture } from './paperBubbleTexture'

/**
 * The words on a bubble (#649): a floor number on a small paper badge at its lower right, or the text of a list row
 * beside its icon. A container centred on the bubble, so it springs, shrinks and shakes with it.
 */
export class BubbleBadge {
  readonly container: Phaser.GameObjects.Container
  private readonly paper: Phaser.GameObjects.Image
  private readonly label: Phaser.GameObjects.BitmapText
  /** The badge's box from the bubble's centre, for taps on its overhang. */
  private halfWidth = 0

  constructor(private readonly scene: Phaser.Scene) {
    this.paper = scene.add.image(0, 0, paperPillTexture(scene, BUBBLE_BADGE.height, BUBBLE_BADGE.height))
    this.label = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, '').setOrigin(0, 0)
    this.container = scene.add.container(0, 0, [this.paper, this.label]).setDepth(DEPTH.actionArc).setVisible(false)
  }

  showNumber(value: number, x: number, y: number): void {
    this.label.setText(String(value))
    const { height, padX, offset } = BUBBLE_BADGE
    // Even, so the paper's centre stays on a whole pixel.
    const width = Math.max(height, Math.ceil((this.label.width + padX * 2) / 2) * 2)
    this.halfWidth = width / 2
    this.paper
      .setTexture(paperPillTexture(this.scene, width, height))
      .setPosition(offset, offset)
      .setVisible(true)
    this.place(offset - Math.round(this.label.width / 2), offset, x, y)
  }

  /** A row's text, starting after its icon. */
  showRowText(text: string, x: number, y: number): void {
    this.label.setText(text)
    this.halfWidth = 0
    this.paper.setVisible(false)
    const { width, iconX, iconHalf, textGap } = BUBBLE_LIST
    this.place(-width / 2 + iconX + iconHalf + textGap, 0, x, y)
  }

  /** Whether a point, from the bubble's centre, is on the badge. */
  covers(dx: number, dy: number): boolean {
    if (!this.container.visible || !this.paper.visible) return false
    const { offset, height } = BUBBLE_BADGE
    return Math.abs(dx - offset) <= this.halfWidth && Math.abs(dy - offset) <= height / 2
  }

  hide(): void {
    this.container.setVisible(false)
  }

  private place(labelX: number, middle: number, x: number, y: number): void {
    this.label.setPosition(labelX, middle - Math.round(this.label.height / 2))
    this.container.setPosition(x, y).setScale(1).setAlpha(1).setVisible(true)
  }
}
