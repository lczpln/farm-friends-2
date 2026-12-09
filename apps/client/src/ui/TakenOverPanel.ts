import type Phaser from 'phaser'
import { HUD_FONT_KEY } from '../constants/entry'
import { ENTRY_SCENE } from '../constants/entryArt'
import { CONNECTION_TEXT } from '../constants/net'
import { LABEL_FONT_KEY, MODAL, TAKE_OVER, UI_DEPTH } from '../constants/ui'
import { pressFeel } from './kit/feel'
import { Modal, type ModalContent } from './kit/Modal'
import { addScreenText } from './paperSlice'

/**
 * The farm was opened in another tab: this tab's seat ended for good. A paper modal says so and offers to play
 * here instead ("Jogar aqui"), which takes the farm back (the other tab then shows this same panel). It never
 * closes by itself. The modal's paper takes the taps (kit Modal); the button is drawn on it.
 */
export class TakenOverPanel {
  private readonly modal: Modal
  private readonly hint: Phaser.GameObjects.BitmapText
  private readonly face: Phaser.GameObjects.Image
  private readonly caption: Phaser.GameObjects.BitmapText
  private pressed = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onTakeBack: () => void,
  ) {
    this.modal = new Modal(
      scene,
      () => undefined,
      () => undefined,
    )
    this.hint = addScreenText(scene, LABEL_FONT_KEY, CONNECTION_TEXT.replacedHint).setDepth(UI_DEPTH + 3)
    this.face = scene.add
      .image(0, 0, ENTRY_SCENE.button)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 3)
    this.caption = scene.add
      .bitmapText(0, 0, HUD_FONT_KEY, CONNECTION_TEXT.takeBack)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 4)
    this.setVisible(false)
  }

  get isOpen(): boolean {
    return this.modal.isOpen
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.modal.owns(gameObject)
  }

  show(): void {
    const { hint, face, caption } = this
    const buttonTop = TAKE_OVER.hintGap + hint.height + MODAL.padding
    const content: ModalContent = {
      width: Math.max(hint.width, face.width),
      height: buttonTop + face.height,
      layout: (left, top, alpha) => {
        const centreX = left + Math.round(content.width / 2)
        hint
          .setPosition(left + Math.round((content.width - hint.width) / 2), top + TAKE_OVER.hintGap)
          .setAlpha(alpha * TAKE_OVER.hintAlpha)
        face.setPosition(centreX, top + buttonTop + Math.round(face.height / 2)).setAlpha(alpha)
        caption.setPosition(face.x, face.y).setAlpha(alpha)
      },
      onTap: (x, y) => {
        const left = Math.round((content.width - face.width) / 2)
        const onButton = x >= left && x < left + face.width && y >= buttonTop && y < buttonTop + face.height
        if (onButton) this.press()
      },
    }
    this.setVisible(true)
    this.modal.show([{ title: CONNECTION_TEXT.replaced }], 0, content)
  }

  /** Where the button is on the screen (scripted checks). */
  buttonCentre(): { x: number; y: number } | null {
    return this.isOpen ? { x: this.face.x, y: this.face.y } : null
  }

  private press(): void {
    if (this.pressed) return
    this.pressed = true
    pressFeel(this.scene, [this.face, this.caption])
    this.onTakeBack()
  }

  private setVisible(visible: boolean): void {
    this.hint.setVisible(visible)
    this.face.setVisible(visible)
    this.caption.setVisible(visible)
  }
}
