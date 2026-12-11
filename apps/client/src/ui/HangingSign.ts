import Phaser from 'phaser'
import { CONNECTION_NOTICE } from '../constants/entry'
import { HANGING_SIGN, LABEL_FONT_KEY, PAPER_PANEL_CORNER, PAPER_PANEL_KEY } from '../constants/ui'
import { placeWhole } from './entryText'
import { createPaperPanelTexture } from './paperPanelTexture'

/**
 * A paper sign hanging by two cords under the loading bar, for what the load is waiting on ("Sem conexão", then
 * "Conectando..." with dots that count). It swings in, swings again when its news changes, and rises away when done.
 */
export class HangingSign {
  private readonly container: Phaser.GameObjects.Container
  private readonly text: Phaser.GameObjects.BitmapText
  private readonly dots: Phaser.Time.TimerEvent
  private readonly textY: number
  private dotBase: string | undefined
  private dotCount = 0
  private gone = false

  /** Hangs from (`hangX`, `hangY`), the bar's bottom centre, `width` wide. */
  constructor(
    private readonly scene: Phaser.Scene,
    hangX: number,
    private readonly hangY: number,
    width: number,
    depth: number,
  ) {
    if (!scene.textures.exists(PAPER_PANEL_KEY)) createPaperPanelTexture(scene, PAPER_PANEL_KEY)
    const { cordWidthPx, cordLengthPx, cordInsetPx, cordColour, heightPx } = HANGING_SIGN
    const left = -Math.round(width / 2)
    const cords = [left + cordInsetPx, left + width - cordInsetPx - cordWidthPx].map((x) =>
      scene.add.rectangle(x, 0, cordWidthPx, cordLengthPx, cordColour).setOrigin(0, 0),
    )
    const c = PAPER_PANEL_CORNER
    const paper = scene.add
      .nineslice(left, cordLengthPx, PAPER_PANEL_KEY, undefined, width, heightPx, c, c, c, c)
      .setOrigin(0, 0)
    this.textY = cordLengthPx + heightPx / 2
    this.text = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, '').setOrigin(0.5, 0.5).setCenterAlign()
    this.container = scene.add
      .container(Math.round(hangX), Math.round(hangY), [...cords, paper, this.text])
      .setScrollFactor(0)
      .setDepth(depth)
      .setVisible(false)
    this.dots = scene.time.addEvent({
      delay: CONNECTION_NOTICE.dotEveryMs,
      loop: true,
      callback: () => this.stepDots(),
    })
  }

  /** Shows `text` (swinging in, or again when it changes); `countDots` adds dots that come and go after it. */
  say(text: string, countDots = false): void {
    if (this.gone) return
    this.dotBase = countDots ? text : undefined
    this.dotCount = 0
    this.setText(text)
    this.container.setVisible(true)
    this.swing()
  }

  get isShown(): boolean {
    return this.container.visible && !this.gone
  }

  /** Rises away and is gone. */
  leave(): void {
    if (this.gone) return
    this.gone = true
    this.dots.remove()
    this.scene.tweens.killTweensOf(this.container)
    this.scene.tweens.add({
      targets: this.container,
      y: this.hangY - HANGING_SIGN.leaveRisePx,
      alpha: 0,
      angle: 0,
      duration: HANGING_SIGN.leaveMs,
      ease: Phaser.Math.Easing.Quadratic.In,
      onComplete: () => this.container.destroy(),
    })
  }

  private swing(): void {
    this.scene.tweens.killTweensOf(this.container)
    this.container.setAngle(0)
    this.scene.tweens.chain({
      targets: this.container,
      tweens: HANGING_SIGN.swingDegrees.map((angle) => ({
        angle,
        duration: HANGING_SIGN.swingStepMs,
        ease: Phaser.Math.Easing.Sine.InOut,
      })),
    })
  }

  private stepDots(): void {
    if (this.dotBase === undefined) return
    this.dotCount = (this.dotCount + 1) % (CONNECTION_NOTICE.maxDots + 1)
    this.setText(this.dotBase + '.'.repeat(this.dotCount))
  }

  private setText(text: string): void {
    this.text.setText(text)
    placeWhole(this.text, 0, this.textY)
  }
}
