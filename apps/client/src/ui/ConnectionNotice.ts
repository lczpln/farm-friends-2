import Phaser from 'phaser'
import { CONNECTION_NOTICE, ENTRY_TEXT } from '../constants/entry'
import { ENTRY_SCENE } from '../constants/entryArt'
import { LABEL_FONT_KEY } from '../constants/ui'
import { placeWhole } from './entryText'

/**
 * The title's notice when the game server cannot be reached (the game is online only): dark text on the speech paper
 * so it reads on any backdrop. "Conectando..." while a try runs, so a tap is seen to have counted; a soft shake when
 * a try fails again.
 */
export class ConnectionNotice {
  readonly container: Phaser.GameObjects.Container
  private readonly text: Phaser.GameObjects.BitmapText
  private readonly dots: Phaser.Time.TimerEvent
  private connecting = false
  private dotCount = 0

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly centreX: number,
    private readonly centreY: number,
    depth: number,
  ) {
    const paper = scene.add.image(0, 0, ENTRY_SCENE.dialogBox)
    this.text = scene.add.bitmapText(0, 0, LABEL_FONT_KEY, '').setOrigin(0.5, 0.5).setCenterAlign()
    this.container = scene.add
      .container(Math.round(centreX), Math.round(centreY), [paper, this.text])
      .setDepth(depth)
      .setVisible(false)
    this.dots = scene.time.addEvent({
      delay: CONNECTION_NOTICE.dotEveryMs,
      loop: true,
      callback: () => this.stepDots(),
    })
  }

  showConnecting(): void {
    this.connecting = true
    this.dotCount = 0
    this.setText(ENTRY_TEXT.connecting)
    this.container.setVisible(true)
  }

  /** The server is still out of reach; `again` shakes the paper (a retry failed). */
  showOffline(again: boolean, text: string = ENTRY_TEXT.offline): void {
    this.connecting = false
    this.setText(text)
    this.container.setVisible(true)
    if (again) this.shake()
  }

  destroy(): void {
    this.dots.remove()
    this.container.destroy()
  }

  private stepDots(): void {
    if (!this.connecting) return
    this.dotCount = (this.dotCount + 1) % (CONNECTION_NOTICE.maxDots + 1)
    this.setText(ENTRY_TEXT.connecting + '.'.repeat(this.dotCount))
  }

  private setText(text: string): void {
    this.text.setText(text)
    placeWhole(this.text, 0, 0)
  }

  private shake(): void {
    this.scene.tweens.killTweensOf(this.container)
    this.container.setX(Math.round(this.centreX))
    this.scene.tweens.add({
      targets: this.container,
      x: Math.round(this.centreX) + CONNECTION_NOTICE.shakeOffset,
      duration: CONNECTION_NOTICE.shakeMs,
      yoyo: true,
      repeat: CONNECTION_NOTICE.shakeRepeats - 1,
      ease: Phaser.Math.Easing.Sine.InOut,
      onComplete: () => this.container.setX(Math.round(this.centreX)),
    })
  }
}
