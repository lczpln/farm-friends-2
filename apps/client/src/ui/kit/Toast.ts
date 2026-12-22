import { DURATION_ICON } from '../duration'
import type Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { NOTICE_SCENE } from '../../constants/entryArt'
import { FEEL, TAKE_OVER, PAPER_LABEL, LABEL_FONT_KEY, TOAST_LAYER, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { addScreenText } from '../paperSlice'
import { CutPaper } from './CutPaper'

export const TOAST_PRESENTED = 'toast-presented'

/**
 * A short notice on the parchment (critique 06: the same paper as the menu, cut to size) centred under the top bar ("Danilo passou: +120" with a coin), fading after a while, or held
 * until `hide` (a state such as "Reconectando..."). A new notice replaces the one shown.
 */
export class Toast {
  private readonly frame: CutPaper
  private readonly panel: CutPaper
  private readonly text: Phaser.GameObjects.BitmapText
  private readonly clock: Phaser.GameObjects.Image
  private readonly duration: Phaser.GameObjects.BitmapText
  private readonly icon: Phaser.GameObjects.Image
  private hideTimer?: Phaser.Time.TimerEvent

  constructor(
    private readonly scene: Phaser.Scene,
    /** The paper's top on the screen (art px); notices sit under the top bar. */
    private top: number = FEEL.toastTop,
    /** Draw order: over the HUD by default; a sheet's own notices go over the sheet. */
    depth: number = UI_DEPTH + TOAST_LAYER.paper,
  ) {
    this.frame = new CutPaper(scene, NOTICE_SCENE.frame, FEEL.toastCorner, depth)
    this.panel = new CutPaper(scene, NOTICE_SCENE.strip, FEEL.toastCorner, depth)
    this.text = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth + 1)
    this.duration = addScreenText(scene, LABEL_FONT_KEY).setDepth(depth + 1)
    this.clock = scene.add
      .image(0, 0, ICONS_KEY)
      .setOrigin(0, 0.5)
      .setScrollFactor(0)
      .setDepth(depth + 1)
    this.icon = scene.add
      .image(0, 0, ICONS_KEY)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(depth + 1)
    this.setVisible(false)
  }

  get shownText(): string | null {
    if (!this.panel.visible) return null
    return this.text.text + (this.clock.visible ? ' ' + this.duration.text : '')
  }

  /** The shown notice's paper on the screen (scripted checks keep it inside the column). */
  get shownBounds(): { left: number; right: number; top: number; bottom: number } | null {
    if (!this.panel.visible) return null
    const { x, y, width, height } = this.frame
    return { left: x, right: x + width, top: y, bottom: y + height }
  }

  /** Moves where the next notices hang (a sheet's notices hang under the sheet). */
  setTop(top: number): void {
    this.top = Math.round(top)
  }

  /** Optional shop feedback must leave the tabs and close button reachable on short screens. */
  showAbove(bottom: number, message: string, iconId?: string): void {
    if (this.top + FEEL.toastHeight + TAKE_OVER.border * 2 > bottom) return
    const previous = this.text.text
    this.wrap(iconId)
    const height = this.text.setText(message).height + FEEL.toastPadding * 2
    this.text.setText(previous)
    if (this.top + height + TAKE_OVER.border * 2 <= bottom) this.show(message, iconId)
  }

  /** Keep the retry time together on its own line, with the action icon still at the right. */
  showCooldown(message: string, duration: string, iconId: string): void {
    this.present(message, iconId, message, duration)
    this.hideTimer = this.scene.time.delayedCall(FEEL.toastMs, () => this.hide())
  }

  /** Shows a notice that fades by itself after `durationMs`. */
  show(message: string, iconId?: string, durationMs: number = FEEL.toastMs): void {
    this.present(message, iconId)
    this.hideTimer = this.scene.time.delayedCall(durationMs, () => this.hide())
  }

  /**
   * Shows a notice that stays until `hide` or another notice. The paper is sized for `widest` when given, so
   * `retext` can change the text in place (dots that count) without the paper jumping.
   */
  hold(message: string, widest: string = message): void {
    this.present(message, undefined, widest)
  }

  /** Changes the held notice's text in place, with no pop. */
  retext(message: string): void {
    this.text.setText(message)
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

  private wrap(iconId?: string) {
    const iconWidth = iconId ? PAPER_LABEL.iconSize + PAPER_LABEL.iconGap : 0
    this.text.setMaxWidth(this.scene.scale.width - FEEL.toastPadding * 4 - TAKE_OVER.border * 2 - iconWidth)
    return iconWidth
  }

  private present(message: string, iconId?: string, widest: string = message, duration?: string): void {
    this.scene.events.emit(TOAST_PRESENTED)
    const { toastPadding: padding } = FEEL
    const border = TAKE_OVER.border
    const top = this.top + border
    const iconWidth = this.wrap(iconId)
    let textWidth = this.text.setText(widest).width
    let clockX = 0
    if (duration) {
      const prefix = 'Tente em'
      clockX = this.text.setText(prefix).width + PAPER_LABEL.iconGap
      this.clock.setFrame(iconFrame(this.scene, DURATION_ICON)).setDisplaySize(this.text.height, this.text.height)
      this.duration.setText(duration)
      textWidth = Math.max(textWidth, clockX + this.clock.displayWidth + PAPER_LABEL.iconGap + this.duration.width)
      message += '\n' + prefix
    }
    this.text.setText(message)
    if (iconId) this.icon.setFrame(iconFrame(this.scene, iconId))
    const width = padding * 2 + textWidth + iconWidth
    const height = Math.max(FEEL.toastHeight, this.text.height + padding * 2)
    const left = Math.round((this.scene.scale.width - width) / 2)
    this.frame.place(left - border, this.top, width + 2 * border, height + 2 * border)
    this.panel.place(left, top, width, height)
    const before = iconId === DURATION_ICON
    this.text.setPosition(left + padding + (before ? iconWidth : 0), Math.round(top + (height - this.text.height) / 2))
    this.icon.setPosition(
      left + padding + (before ? 0 : textWidth + PAPER_LABEL.iconGap),
      Math.round(top + (height - PAPER_LABEL.iconSize) / 2),
    )
    this.setVisible(true, iconId !== undefined)
    if (duration) {
      const y = this.text.y + this.text.height - this.duration.height
      this.clock.setPosition(this.text.x + clockX, y + this.duration.height / 2).setVisible(true)
      this.duration.setPosition(this.clock.x + this.clock.displayWidth + PAPER_LABEL.iconGap, y).setVisible(true)
    }
    const parts = this.parts()
    this.scene.tweens.killTweensOf(parts)
    for (const part of parts) part.setAlpha(0)
    this.scene.tweens.add({ targets: parts, alpha: 1, duration: FEEL.popMs })
    this.hideTimer?.remove()
    this.hideTimer = undefined
  }

  private parts(): (Phaser.GameObjects.BitmapText | Phaser.GameObjects.Image)[] {
    return [...this.frame.parts, ...this.panel.parts, this.text, this.icon, this.clock, this.duration]
  }

  private setVisible(visible: boolean, withIcon = visible): void {
    this.frame.setVisible(visible)
    this.panel.setVisible(visible)
    this.text.setVisible(visible)
    this.icon.setVisible(visible && withIcon)
    this.clock.setVisible(false)
    this.duration.setVisible(false)
  }
}
