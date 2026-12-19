import Phaser from 'phaser'
import { CONNECTION_NOTICE, ENTRY_TEXT, BUTTON_FONT_KEY, HUD_FONT_KEY } from '../constants/entry'
import { ENTRY_SCENE, NOTICE_SCENE } from '../constants/entryArt'
import { LABEL_FONT_KEY, TAKE_OVER } from '../constants/ui'
import { addText, retext } from './entryText'

/** The title's retry notice, using the takeover sheet's wood, ink and paper. */
export class ConnectionNotice {
  private readonly container: Phaser.GameObjects.Container
  private readonly caption: Phaser.GameObjects.BitmapText
  private connecting = false
  private dotCount = 0
  private readonly buttonY: number

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly centreX: number,
    centreY: number,
    depth: number,
    private readonly automatic = false,
  ) {
    const image = (key: string) => scene.add.image(0, 0, key)
    const frame = image(NOTICE_SCENE.frame)
    const paper = image(NOTICE_SCENE.paper)
    const button = image(ENTRY_SCENE.button).setVisible(!automatic)
    const scale = Math.min(scene.scale.width * 0.94, frame.width / scene.scale.zoom) / frame.width
    button.setDisplaySize(button.width, Math.max(button.height, 44 / scene.scale.zoom / scale))
    this.buttonY = automatic
      ? Math.round(paper.height / 6)
      : Math.round(paper.height / 2 - TAKE_OVER.padding - button.displayHeight / 2)
    button.y = this.buttonY
    const title = addText(
      scene,
      0,
      -paper.height / 2 + TAKE_OVER.padding + (automatic ? TAKE_OVER.padding : 0),
      BUTTON_FONT_KEY,
      ENTRY_TEXT.offline,
    )
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(TAKE_OVER.ink)
    const hintY = (title.y + title.height + this.buttonY - button.displayHeight / 2) / 2
    const hint = addText(scene, 0, hintY, LABEL_FONT_KEY, ENTRY_TEXT.offlineHint, 0.5, 0.5)
      .setAlpha(TAKE_OVER.hintAlpha)
      .setVisible(!automatic)
    this.caption = addText(
      scene,
      0,
      this.buttonY,
      automatic ? LABEL_FONT_KEY : HUD_FONT_KEY,
      ENTRY_TEXT.retryConnection,
      0.5,
      0.5,
    )
    this.container = scene.add
      .container(centreX, centreY, [frame, paper, title, hint, button, this.caption])
      .setScrollFactor(0)
      .setScale(scale)
      .setDepth(depth)
    scene.time.addEvent({
      delay: CONNECTION_NOTICE.dotEveryMs,
      loop: true,
      callback: () => {
        if (!this.connecting) return
        this.dotCount = (this.dotCount + 1) % (CONNECTION_NOTICE.maxDots + 1)
        retext(this.caption, ENTRY_TEXT.connecting + '.'.repeat(this.dotCount), 0, this.buttonY)
      },
    })
  }
  hide(): void {
    this.container.setVisible(false)
    this.connecting = false
  }
  showConnecting(): void {
    this.container.setVisible(true)
    this.connecting = true
    this.dotCount = 0
    retext(this.caption, ENTRY_TEXT.connecting, 0, this.buttonY)
  }
  showOffline(again: boolean): void {
    this.connecting = false
    this.container.setVisible(true)
    retext(this.caption, this.automatic ? ENTRY_TEXT.retryingConnection : ENTRY_TEXT.retryConnection, 0, this.buttonY)
    if (!again) return
    this.scene.tweens.killTweensOf(this.container)
    this.container.x = this.centreX
    this.scene.tweens.add({
      targets: this.container,
      x: this.centreX + CONNECTION_NOTICE.shakeOffset,
      duration: CONNECTION_NOTICE.shakeMs,
      yoyo: true,
      repeat: CONNECTION_NOTICE.shakeRepeats - 1,
      ease: Phaser.Math.Easing.Sine.InOut,
    })
  }
}
