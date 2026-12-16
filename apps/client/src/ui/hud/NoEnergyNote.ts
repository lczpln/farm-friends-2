import Phaser from 'phaser'
import { ENERGY_REFUSED, HUD_LAYER, HUD_MARGIN } from '../../constants/hud'
import { LABEL_FONT_KEY, PAPER_PANEL_CORNER, PAPER_PANEL_KEY, UI_DEPTH } from '../../constants/ui'
import { shakeFeel } from '../kit/feel'

type NoteState = 'hidden' | 'delayed' | 'shown' | 'fading'

/**
 * Small parchment note "Sem energia" with a little upward tail pointing at the energy bar's lightning (#293).
 * Pops in from under the lightning after a brief delay, holds after the last refusal, then rises and fades.
 * A repeat refusal while it is up wobbles it in place and restarts its hold timer instead of stacking a second note.
 */
export class NoEnergyNote {
  private readonly container: Phaser.GameObjects.Container
  private readonly paper: Phaser.GameObjects.NineSlice
  private readonly tail: Phaser.GameObjects.Graphics
  private readonly text: Phaser.GameObjects.BitmapText
  private state: NoteState = 'hidden'
  private homeX = 0
  private homeY = 0
  private delayTimer?: Phaser.Time.TimerEvent
  private holdTimer?: Phaser.Time.TimerEvent
  private wobbleTween?: Phaser.Tweens.Tween

  constructor(private readonly scene: Phaser.Scene) {
    const { text: label, padX, padY, tailWidth, tailHeight, tailFill, tailOutline } = ENERGY_REFUSED.note
    const depth = UI_DEPTH + HUD_LAYER.medalNumber + 1
    this.text = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, label).setOrigin(0, 0)
    const width = Math.round(this.text.width + padX * 2)
    const height = Math.round(this.text.height + padY * 2)
    const c = PAPER_PANEL_CORNER
    this.paper = scene.add
      .nineslice(0, tailHeight, PAPER_PANEL_KEY, undefined, width, height, c, c, c, c)
      .setOrigin(0, 0)
    this.tail = scene.add.graphics()
    const halfTail = tailWidth / 2
    this.tail.fillStyle(tailFill, 1)
    this.tail.fillTriangle(0, 0, -halfTail, tailHeight + 1, halfTail, tailHeight + 1)
    this.tail.lineStyle(1, tailOutline, 1)
    this.tail.lineBetween(0, 0, -halfTail, tailHeight)
    this.tail.lineBetween(0, 0, halfTail, tailHeight)
    this.container = scene.add
      .container(0, 0, [this.paper, this.tail, this.text])
      .setScrollFactor(0)
      .setDepth(depth)
      .setVisible(false)
    this.placeBody(width, height)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.clearTimers())
  }

  get isShown(): boolean {
    return this.state === 'shown'
  }

  /** Shows the note anchored under the lightning at `(anchorX, anchorY)`, or wobbles it if already up. */
  show(anchorX: number, anchorY: number): void {
    const { delayMs, popMs, popFromScale, holdMs, wobble } = ENERGY_REFUSED.note
    this.anchor(anchorX, anchorY)

    if (this.state === 'shown') {
      this.holdTimer?.remove()
      this.holdTimer = this.scene.time.delayedCall(holdMs, () => this.fadeOut())
      this.wobbleTween?.stop()
      this.container.setPosition(this.homeX, this.homeY)
      this.wobbleTween = shakeFeel(this.scene, [this.container], wobble, () => {
        this.wobbleTween = undefined
      })
      return
    }

    if (this.state === 'delayed') {
      return
    }

    this.clearTimers()
    this.scene.tweens.killTweensOf(this.container)
    this.wobbleTween?.stop()
    this.wobbleTween = undefined
    this.container.setPosition(this.homeX, this.homeY).setAlpha(1).setScale(popFromScale)
    this.state = 'delayed'
    this.delayTimer = this.scene.time.delayedCall(delayMs, () => {
      this.delayTimer = undefined
      this.state = 'shown'
      this.container.setVisible(true).setAlpha(1).setScale(popFromScale).setPosition(this.homeX, this.homeY)
      this.scene.tweens.add({
        targets: this.container,
        scale: 1,
        duration: popMs,
        ease: 'Back.easeOut',
      })
      this.holdTimer = this.scene.time.delayedCall(holdMs, () => this.fadeOut())
    })
  }

  private anchor(anchorX: number, anchorY: number): void {
    const width = this.paper.width
    const height = this.paper.height
    this.homeX = Math.round(anchorX)
    this.homeY = Math.round(anchorY)
    const minLeft = HUD_MARGIN - this.homeX
    const maxLeft = this.scene.scale.width - HUD_MARGIN - width - this.homeX
    const paperLeft = Math.round(Math.max(minLeft, Math.min(maxLeft, -width / 2)))
    this.placeBody(width, height, paperLeft)
  }

  private placeBody(width: number, height: number, paperLeft = -Math.round(width / 2)): void {
    const { padX, tailHeight } = ENERGY_REFUSED.note
    this.paper.setPosition(paperLeft, tailHeight)
    this.text.setPosition(paperLeft + padX, Math.round(tailHeight + (height - this.text.height) / 2))
  }

  private fadeOut(): void {
    this.holdTimer = undefined
    this.state = 'fading'
    const { fadeRisePx, fadeMs } = ENERGY_REFUSED.note
    this.scene.tweens.killTweensOf(this.container)
    this.scene.tweens.add({
      targets: this.container,
      y: this.homeY - fadeRisePx,
      alpha: 0,
      duration: fadeMs,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.state = 'hidden'
        this.container.setVisible(false)
      },
    })
  }

  private clearTimers(): void {
    this.delayTimer?.remove()
    this.delayTimer = undefined
    this.holdTimer?.remove()
    this.holdTimer = undefined
  }
}
