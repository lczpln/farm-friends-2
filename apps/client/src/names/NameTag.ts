import type Phaser from 'phaser'
import { Geom } from 'phaser'
import { DEPTH } from '../constants/depth'
import { NAME_FONT_KEY, PLAQUE_FONT_KEY } from '../constants/entry'
import { CHIP_MUTED } from '../constants/micPictures'
import { NAME_TAG } from '../constants/nameTags'
import { CHIP_MIC } from '../constants/voice'
import { ensurePixelTexture } from '../ui/kit/pixelTexture'
import type { Box } from './nameBox'
import { namePlateSize, type NamePlateSize } from './namePlate'

/** What a name chip says about a player's voice (#662). */
export type VoiceMark = 'off' | 'quiet' | 'speaking' | 'muted'

/** One player's name: its letters, the crossed microphone while muted, and the touch of its chip. */
export class NameTag {
  private readonly letters: Phaser.GameObjects.BitmapText
  private muted: Phaser.GameObjects.Image | undefined
  /** The chip mutes on a tap: only of who has spoken here or is muted, so a silent name never hides what is behind it. */
  private touch: Phaser.GameObjects.Zone | undefined
  private mark: VoiceMark = 'off'
  /** The chip's size in art px of the screen. */
  size: NamePlateSize

  constructor(
    private readonly scene: Phaser.Scene,
    readonly name: string,
  ) {
    this.letters = scene.add
      .bitmapText(0, 0, PLAQUE_FONT_KEY, name.toLocaleUpperCase('pt-BR'))
      .setOrigin(0)
      .setDepth(DEPTH.names)
      .setVisible(false)
    this.size = this.measure()
  }

  get voice(): VoiceMark {
    return this.mark
  }

  /** Shows what the voice chat says of this player; `onTap` runs when their chip is tapped. */
  setVoice(mark: VoiceMark, onTap: () => void): void {
    if (mark === this.mark) return
    this.mark = mark
    this.letters.setFont(mark === 'speaking' ? NAME_FONT_KEY : PLAQUE_FONT_KEY)
    this.size = this.measure()
    if (mark === 'off') this.dropTouch()
    else if (mark !== 'quiet') this.takeTouch(onTap)
    if (mark === 'muted' && !this.muted) {
      ensurePixelTexture(this.scene, CHIP_MUTED)
      this.muted = this.scene.add.image(0, 0, CHIP_MUTED.key).setOrigin(0, 0.5).setDepth(DEPTH.names)
    }
    this.muted?.setVisible(false)
  }

  /** Whether a game object is this chip while it takes taps. */
  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.touch
  }

  /** Lays the letters on their chip (world px), `scale` world px to one of the screen's. */
  place(chip: Box, scale: number, alpha: number): void {
    const isMuted = this.mark === 'muted'
    const left = chip.left + NAME_TAG.padX * scale
    const top = chip.top + (NAME_TAG.capitalsFrom + this.size.above - NAME_TAG.capitalsInLine) * scale
    this.letters
      .setVisible(true)
      .setAlpha(alpha * (isMuted ? NAME_TAG.mutedAlpha : 1))
      .setScale(scale)
      .setPosition(left + (isMuted ? (CHIP_MIC.width + NAME_TAG.mutedGap) * scale : 0), top)
    if (isMuted)
      this.muted
        ?.setVisible(true)
        .setAlpha(alpha)
        .setScale(scale)
        .setPosition(left, (chip.top + chip.bottom) / 2)
    if (!this.touch) return
    const pad = CHIP_MIC.touchPad * scale
    const width = chip.right - chip.left + pad * 2
    const height = chip.bottom - chip.top + pad * 2
    this.touch.setPosition(chip.left - pad, chip.top - pad).setActive(true)
    if (this.touch.width !== width || this.touch.height !== height) this.touch.setSize(width, height)
    this.touch.input!.enabled = true
  }

  hide(): void {
    this.letters.setVisible(false)
    this.muted?.setVisible(false)
    if (this.touch) this.touch.input!.enabled = false
  }

  destroy(): void {
    this.letters.destroy()
    this.muted?.destroy()
    this.dropTouch()
  }

  private measure(): NamePlateSize {
    const extra = this.mark === 'muted' ? CHIP_MIC.width + NAME_TAG.mutedGap : 0
    return namePlateSize(this.name, this.letters.width / this.letters.scaleX + extra)
  }

  private takeTouch(onTap: () => void): void {
    if (this.touch) return
    this.touch = this.scene.add
      .zone(0, 0, 1, 1)
      .setOrigin(0)
      .setDepth(DEPTH.names)
      .setInteractive(new Geom.Rectangle(0, 0, 1, 1), Geom.Rectangle.Contains)
    this.touch.input!.enabled = false
    this.touch.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      if (pointer.getDistance() < CHIP_MIC.dragPx) onTap()
    })
  }

  private dropTouch(): void {
    this.touch?.destroy()
    this.touch = undefined
  }
}
