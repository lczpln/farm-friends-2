import type Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { FEEL, LABEL_FONT_KEY, PAPER_LABEL, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { addPaperSlice, addScreenText } from '../paperSlice'

/**
 * A word on a strip of paper fixed to the screen ("Perfeito!", "!", "Mandi, 29 cm"), placed by its top middle and
 * kept inside the screen's column, with an icon after the word when given (as the Toast does). One label is reused
 * for every word it shows.
 */
export class PaperLabel {
  private readonly paper: Phaser.GameObjects.NineSlice
  private readonly text: Phaser.GameObjects.BitmapText
  private readonly icon: Phaser.GameObjects.Image
  private shrink: Phaser.Tweens.Tween | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    depth: number = UI_DEPTH + 1,
  ) {
    this.paper = addPaperSlice(scene, FEEL.toastHeight, FEEL.toastHeight, depth)
    this.text = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth + 1)
    this.icon = scene.add
      .image(0, 0, ICONS_KEY)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(depth + 1)
    this.setVisible(false)
  }

  private get parts(): readonly (
    Phaser.GameObjects.NineSlice | Phaser.GameObjects.BitmapText | Phaser.GameObjects.Image
  )[] {
    return [this.paper, this.text, this.icon]
  }

  get shownText(): string | null {
    return this.paper.visible ? this.text.text : null
  }

  /** What the paper covers (screen px); undefined while it is hidden. */
  get box(): { left: number; right: number; top: number; bottom: number } | undefined {
    const { visible, x, y, width, height } = this.paper
    return visible ? { left: x, right: x + width, top: y, bottom: y + height } : undefined
  }

  /** Shows `text` (and `iconId` after it) centred on `centreX` with its top at `top` (screen px), nudged back inside the screen. */
  showAt(text: string, centreX: number, top: number, iconId?: string): void {
    this.shrink?.stop()
    this.shrink = undefined
    for (const part of this.parts) part.setScale(1)
    const { toastPadding: padding, toastHeight: height } = FEEL
    this.text.setText(text)
    const iconWidth = iconId ? PAPER_LABEL.iconGap + PAPER_LABEL.iconSize : 0
    const width = padding * 2 + this.text.width + iconWidth
    const maxLeft = Math.max(0, this.scene.scale.width - width - padding)
    const left = Math.round(Math.min(maxLeft, Math.max(padding, centreX - width / 2)))
    const y = Math.round(top)
    this.paper.setSize(width, height).setPosition(left, y)
    this.text.setPosition(left + padding, Math.round(y + (height - this.text.height) / 2))
    if (iconId) {
      this.icon
        .setFrame(iconFrame(this.scene, iconId))
        .setPosition(
          left + padding + this.text.width + PAPER_LABEL.iconGap,
          Math.round(y + (height - PAPER_LABEL.iconSize) / 2),
        )
    }
    this.setVisible(true, iconId !== undefined)
  }

  setAlpha(alpha: number): void {
    for (const part of this.parts) part.setAlpha(alpha)
  }
  hide(): void {
    this.shrink?.stop()
    this.shrink = undefined
    this.setVisible(false)
  }

  destroy(): void {
    this.shrink?.stop()
    for (const part of this.parts) part.destroy()
  }

  /** Shrinks the paper about its middle to `toScale` over `ms`, then hides it (an action bubble's way out). */
  shrinkAway(ms: number, toScale: number): void {
    if (!this.paper.visible) return
    const centreX = this.paper.x + this.paper.width / 2
    const centreY = this.paper.y + this.paper.height / 2
    const from = this.parts.map((part) => ({ x: part.x, y: part.y }))
    const progress = { scale: 1 }
    this.shrink?.stop()
    this.shrink = this.scene.tweens.add({
      targets: progress,
      scale: toScale,
      duration: ms,
      ease: 'Quad.easeIn',
      onUpdate: () => {
        this.parts.forEach((part, i) => {
          const start = from[i]!
          part
            .setScale(progress.scale)
            .setPosition(
              Math.round(centreX + (start.x - centreX) * progress.scale),
              Math.round(centreY + (start.y - centreY) * progress.scale),
            )
        })
      },
      onComplete: () => this.hide(),
    })
  }

  private setVisible(shown: boolean, withIcon = shown): void {
    this.paper.setVisible(shown)
    this.text.setVisible(shown)
    this.icon.setVisible(shown && withIcon)
  }
}
