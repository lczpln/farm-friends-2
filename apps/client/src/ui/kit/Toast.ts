import type Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { FEEL, HUD_BAR, LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { addPaperSlice, addScreenText } from '../paperSlice'

/**
 * A short paper notice centred under the top bar ("Danilo passou: +120" with a coin), fading after a while, or held
 * until `hide` (a state such as "Reconectando..."). A new notice replaces the one shown.
 */
export class Toast {
  private readonly panel: Phaser.GameObjects.NineSlice
  private readonly text: Phaser.GameObjects.BitmapText
  private readonly icon: Phaser.GameObjects.Image
  private hideTimer?: Phaser.Time.TimerEvent

  constructor(private readonly scene: Phaser.Scene) {
    this.panel = addPaperSlice(scene, FEEL.toastHeight, FEEL.toastHeight, UI_DEPTH + 6)
    this.text = addScreenText(scene, LABEL_FONT_KEY).setDepth(UI_DEPTH + 7)
    this.icon = scene.add
      .image(0, 0, ICONS_KEY)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 7)
    this.setVisible(false)
  }

  get shownText(): string | null {
    return this.panel.visible ? this.text.text : null
  }

  /** Shows a notice that fades by itself. */
  show(message: string, iconId?: string): void {
    this.present(message, iconId)
    this.hideTimer = this.scene.time.delayedCall(FEEL.toastMs, () => this.hide())
  }

  /** Shows a notice that stays until `hide` or another notice. */
  hold(message: string): void {
    this.present(message)
  }

  /** Fades the notice out. */
  hide(): void {
    this.hideTimer?.remove()
    this.hideTimer = undefined
    if (!this.panel.visible) return
    const parts = this.parts()
    this.scene.tweens.killTweensOf(parts)
    this.scene.tweens.add({
      targets: parts,
      alpha: 0,
      duration: FEEL.toastFadeMs,
      onComplete: () => this.setVisible(false),
    })
  }

  private present(message: string, iconId?: string): void {
    const { toastPadding: padding, toastHeight: height, toastTop: top } = FEEL
    this.text.setText(message)
    const iconWidth = iconId ? HUD_BAR.iconSize + HUD_BAR.iconGap : 0
    if (iconId) this.icon.setFrame(iconFrame(this.scene, iconId))
    const width = padding * 2 + this.text.width + iconWidth
    const left = Math.round((this.scene.scale.width - width) / 2)
    this.panel.setSize(width, height).setPosition(left, top)
    this.text.setPosition(left + padding, Math.round(top + (height - this.text.height) / 2))
    this.icon.setPosition(
      left + padding + this.text.width + HUD_BAR.iconGap,
      Math.round(top + (height - HUD_BAR.iconSize) / 2),
    )
    this.setVisible(true, iconId !== undefined)
    const parts = this.parts()
    this.scene.tweens.killTweensOf(parts)
    for (const part of parts) part.setAlpha(0)
    this.scene.tweens.add({ targets: parts, alpha: 1, duration: FEEL.popMs })
    this.hideTimer?.remove()
    this.hideTimer = undefined
  }

  private parts(): (Phaser.GameObjects.NineSlice | Phaser.GameObjects.BitmapText | Phaser.GameObjects.Image)[] {
    return [this.panel, this.text, this.icon]
  }

  private setVisible(visible: boolean, withIcon = visible): void {
    this.panel.setVisible(visible)
    this.text.setVisible(visible)
    this.icon.setVisible(visible && withIcon)
  }
}
