import Phaser from 'phaser'
import { FEEL, LABEL_FONT_KEY } from '../../constants/ui'
import { addPaperSlice, addScreenText } from '../paperSlice'
import { pressFeel } from './feel'

/** A word on a strip of paper that can be pressed ("Pular"), fixed to the screen, placed by its centre. */
export class PaperButton {
  private readonly paper: Phaser.GameObjects.NineSlice
  private readonly text: Phaser.GameObjects.BitmapText
  private readonly parts: Phaser.GameObjects.Container

  constructor(scene: Phaser.Scene, label: string, depth: number, onPress: () => void) {
    const { toastPadding: padding, toastHeight: height } = FEEL
    this.text = addScreenText(scene, LABEL_FONT_KEY, label)
    const width = padding * 2 + this.text.width
    this.paper = addPaperSlice(scene, width, height).setPosition(-Math.round(width / 2), -Math.round(height / 2))
    this.text.setPosition(this.paper.x + padding, Math.round(this.paper.y + (height - this.text.height) / 2))
    this.parts = scene.add.container(0, 0, [this.paper, this.text]).setScrollFactor(0).setDepth(depth)
    this.paper
      .setInteractive({ useHandCursor: true })
      .on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => pressFeel(scene, [this.parts]))
      .on(
        Phaser.Input.Events.GAMEOBJECT_POINTER_UP,
        (_pointer: Phaser.Input.Pointer, _x: number, _y: number, event: Phaser.Types.Input.EventData) => {
          // Pular can destroy this button synchronously before the farm inspects the hit list.
          event.stopPropagation()
          onPress()
        },
      )
  }

  get width(): number {
    return this.paper.width
  }

  get height(): number {
    return this.paper.height
  }

  /** Its middle on the screen. */
  get centre(): { x: number; y: number } {
    return { x: this.parts.x, y: this.parts.y }
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.paper
  }

  setCentre(x: number, y: number): this {
    this.parts.setPosition(Math.round(x), Math.round(y))
    return this
  }

  setVisible(visible: boolean): this {
    this.parts.setVisible(visible)
    return this
  }

  /** Fainter while it cannot act (a tap still answers: it says why). */
  setAlpha(alpha: number): this {
    this.parts.setAlpha(alpha)
    return this
  }

  destroy(): void {
    this.parts.destroy()
  }
}
