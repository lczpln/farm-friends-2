import Phaser from 'phaser'
import { SOUND } from '../constants/audio'
import { BUTTON_FEEL, DIMMED_LOOK, DISABLED_ALPHA, PRESSED_TINT } from '../constants/entry'
import { addText } from './entryText'
import { askButtonSound } from './kit/buttonSounds'

/** Every button on screen, so scripted checks can list and press them by their label. */
const liveButtons = new Set<PictureButton>()
export const visibleButtons = (): PictureButton[] =>
  [...liveButtons].filter((button) => button.enabled && button.container.visible && button.container.active)

/**
 * A button drawn from an atelier picture (a wood or paper panel at its exact size) with a label or an icon on it.
 * It answers on release over it; while pressed it shrinks a little, its face darkens and its label sinks a pixel, and
 * a wood knock sounds (when the scene plays button sounds).
 */
export class PictureButton {
  readonly container: Phaser.GameObjects.Container
  private readonly face: Phaser.GameObjects.Image
  private readonly caption: Phaser.GameObjects.BitmapText | undefined
  private pressed = false
  private dimmed = false
  enabled = true
  /** Asked for on every press; null for a silent button. */
  sound: string | null = SOUND.tap

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    textureKey: string,
    readonly label: string,
    fontKey: string | null,
    private readonly onPress: () => void,
    content?: Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform,
  ) {
    this.face = scene.add.image(0, 0, textureKey)
    const parts: Phaser.GameObjects.GameObject[] = [this.face]
    if (fontKey) {
      this.caption = addText(scene, 0, 0, fontKey, label, 0.5, 0.5)
      parts.push(this.caption)
    }
    if (content) parts.push(content)
    this.container = scene.add.container(Math.round(x), Math.round(y), parts)
    this.face.setInteractive({ useHandCursor: true })
    this.face.on(Phaser.Input.Events.POINTER_DOWN, () => {
      this.setPressed(true)
      if (this.pressed && this.sound) askButtonSound(scene, this.sound)
    })
    this.face.on(Phaser.Input.Events.POINTER_OUT, () => this.setPressed(false))
    this.face.on(Phaser.Input.Events.POINTER_UP, () => {
      if (!this.pressed) return
      this.setPressed(false)
      if (this.enabled) this.onPress()
    })
    liveButtons.add(this)
    this.container.once(Phaser.GameObjects.Events.DESTROY, () => liveButtons.delete(this))
  }

  get width(): number {
    return this.face.width
  }

  get height(): number {
    return this.face.height
  }

  /** Where the face is on screen, in art px. */
  bounds(): Phaser.Geom.Rectangle {
    return this.face.getBounds()
  }

  setEnabled(enabled: boolean): this {
    this.enabled = enabled
    this.container.setAlpha(enabled ? 1 : DISABLED_ALPHA)
    return this
  }

  /** Looks unavailable but still answers (a press can then say what is missing). */
  setDimmed(dimmed: boolean): this {
    // Greyed, not see-through: half-transparent wood showed the grass through it.
    this.dimmed = dimmed
    if (!this.pressed) this.face.setTint(dimmed ? DIMMED_LOOK.tint : 0xffffff)
    this.caption?.setAlpha(dimmed ? DIMMED_LOOK.captionAlpha : 1)
    return this
  }

  setText(text: string): this {
    this.caption?.setText(text)
    return this
  }

  /** Presses it as a tap would (scripted checks). */
  press(): void {
    if (this.enabled) this.onPress()
  }

  private sink(pressed: boolean): void {
    const scene = this.container.scene
    scene.tweens.killTweensOf(this.container)
    scene.tweens.add({
      targets: this.container,
      scale: pressed ? BUTTON_FEEL.pressScale : 1,
      duration: pressed ? BUTTON_FEEL.sinkMs : BUTTON_FEEL.springMs,
      ease: pressed ? 'Quad.easeOut' : 'Back.easeOut',
    })
  }

  private setPressed(pressed: boolean): void {
    if (pressed && !this.enabled) return
    if (pressed === this.pressed) return
    this.pressed = pressed
    this.face.setTint(pressed ? PRESSED_TINT : this.dimmed ? DIMMED_LOOK.tint : 0xffffff)
    this.sink(pressed)
    for (const child of this.container.list) {
      if (child !== this.face) (child as unknown as Phaser.GameObjects.Components.Transform).y = pressed ? 1 : 0
    }
  }
}
