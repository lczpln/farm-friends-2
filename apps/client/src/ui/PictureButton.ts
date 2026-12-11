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
  private dimmedNow = false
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

  /** Shown as not ready yet (setDimmed). */
  get dimmed(): boolean {
    return this.dimmedNow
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
    if (dimmed === this.dimmedNow) return this
    this.dimmedNow = dimmed
    // Paler wood, not see-through (half-transparent wood showed the grass) nor darker (it read as the name slot).
    if (dimmed) {
      if (!this.face.filters) this.face.enableFilters()
      this.face.filters!.internal.addColorMatrix().colorMatrix.saturate(DIMMED_LOOK.saturate)
    } else this.face.filters?.internal.clear()
    if (dimmed) this.caption?.setTint(DIMMED_LOOK.captionTint)
    else this.caption?.clearTint()
    return this
  }

  /** A button that just became ready swells a little and settles, so the eye catches it. */
  popReady(): void {
    const scene = this.container.scene
    scene.tweens.killTweensOf(this.container)
    this.container.setScale(DIMMED_LOOK.readyPopScale)
    scene.tweens.add({ targets: this.container, scale: 1, duration: DIMMED_LOOK.readyPopMs, ease: 'Back.easeOut' })
  }

  /** Lays a picture before the label, the two centred together on the button ("Sortear" with its dice). */
  placeIconBeforeLabel(icon: Phaser.GameObjects.Image, gap: number): this {
    if (!this.caption) return this
    const total = icon.width + gap + this.caption.width
    const left = -Math.floor(total / 2)
    icon.setPosition(left + Math.floor(icon.width / 2), 0)
    this.caption.setOrigin(0, 0.5).setPosition(left + icon.width + gap, 0)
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
    this.face.setTint(pressed ? PRESSED_TINT : 0xffffff)
    // A button that is not ready yet gives no spring: its press is refused.
    if (!this.dimmedNow) this.sink(pressed)
    for (const child of this.container.list) {
      if (child !== this.face) (child as unknown as Phaser.GameObjects.Components.Transform).y = pressed ? 1 : 0
    }
  }
}
