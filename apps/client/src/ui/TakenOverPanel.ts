import Phaser from 'phaser'
import { BUTTON_FONT_KEY, HUD_FONT_KEY } from '../constants/entry'
import { ENTRY_SCENE, NOTICE_SCENE } from '../constants/entryArt'
import { CONNECTION_TEXT } from '../constants/net'
import { LABEL_FONT_KEY, TAKE_OVER, TAKE_OVER_LAYER, UI_DEPTH } from '../constants/ui'
import { pressFeel } from './kit/feel'
import { WoodSheet } from './kit/WoodSheet'
import { addScreenText } from './paperSlice'

/**
 * The farm was opened in another tab: this tab's seat ended for good. A wood sheet with parchment inside, like the
 * Nível menu (critique 06), says so in ink and offers to play here instead ("Jogar aqui", the wood button), which
 * takes the farm back (the other tab then shows this same panel). It never closes by itself and has no X.
 */
export class TakenOverPanel {
  private readonly sheet: WoodSheet
  private readonly title: Phaser.GameObjects.BitmapText
  private readonly hint: Phaser.GameObjects.BitmapText
  private readonly face: Phaser.GameObjects.Image
  private readonly caption: Phaser.GameObjects.BitmapText
  private pressed = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onTakeBack: () => void,
  ) {
    const depth = UI_DEPTH + TAKE_OVER_LAYER.content
    this.sheet = new WoodSheet(scene, {
      layers: TAKE_OVER_LAYER,
      frameKey: NOTICE_SCENE.frame,
      paperKey: NOTICE_SCENE.paper,
      border: TAKE_OVER.border,
      from: 'below',
      closable: false,
      // The connection's veil already darkens the world; the sheet's dim only keeps taps off it.
      dimAlpha: 0,
      layout: (x, y, alpha) => this.layout(x, y, alpha),
      onClose: () => undefined,
      onHidden: () => this.setContentVisible(false),
    })
    // The button face filled with ink, like the menu card's name: the paper's title (critique 06).
    this.title = addScreenText(scene, BUTTON_FONT_KEY, CONNECTION_TEXT.replaced)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(TAKE_OVER.ink)
      .setCenterAlign()
      .setDepth(depth)
    this.hint = addScreenText(scene, LABEL_FONT_KEY, CONNECTION_TEXT.replacedHint).setDepth(depth)
    this.face = scene.add.image(0, 0, ENTRY_SCENE.button).setScrollFactor(0).setDepth(depth)
    this.face.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.press())
    this.caption = scene.add
      .bitmapText(0, 0, HUD_FONT_KEY, CONNECTION_TEXT.takeBack)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(depth + 1)
    this.setContentVisible(false)
  }

  get isOpen(): boolean {
    return this.sheet.isOpen
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.sheet.owns(gameObject) || gameObject === this.face
  }

  show(): void {
    const { width, height } = this.scene.scale
    this.setContentVisible(true)
    this.sheet.show({ x: (width - this.sheet.frame.width) / 2, y: (height - this.sheet.frame.height) / 2 })
  }

  /** Where the button is on the screen (scripted checks). */
  buttonCentre(): { x: number; y: number } | null {
    return this.sheet.isSettled ? { x: this.face.x, y: this.face.y } : null
  }

  /** The title at the paper's top, the button at its foot, the hint centred between them. */
  private layout(frameX: number, frameY: number, alpha: number): void {
    const { border, padding, hintAlpha } = TAKE_OVER
    const left = frameX + border
    const top = frameY + border
    const { width, height } = this.sheet.paper
    const centreX = left + Math.round(width / 2)
    this.title.setPosition(centreX - Math.round(this.title.width / 2), top + padding).setAlpha(alpha)
    const buttonTop = top + height - padding - this.face.height
    this.face.setPosition(centreX, buttonTop + Math.round(this.face.height / 2)).setAlpha(alpha)
    this.caption.setPosition(this.face.x, this.face.y).setAlpha(alpha)
    const titleBottom = this.title.y + this.title.height
    const hintTop = Math.round((titleBottom + buttonTop - this.hint.height) / 2)
    this.hint.setPosition(centreX - Math.round(this.hint.width / 2), hintTop).setAlpha(alpha * hintAlpha)
  }

  private press(): void {
    if (this.pressed) return
    this.pressed = true
    pressFeel(this.scene, [this.face, this.caption])
    this.onTakeBack()
  }

  private setContentVisible(visible: boolean): void {
    for (const o of [this.title, this.hint, this.face, this.caption]) o.setVisible(visible)
  }
}
