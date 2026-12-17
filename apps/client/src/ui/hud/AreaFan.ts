import Phaser from 'phaser'
import type { WorkAreaShape } from '@ff2/shared'
import { AREA_SLOT, AREA_TEXT } from '../../constants/workArea'
import { HUD_LAYER } from '../../constants/hud'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import type { AreaChoice } from '../../farm/ToolAreas'
import { ensurePressedSlotTexture } from '../kit/pressedSlot'
import { addScreenText } from '../paperSlice'
import { ensureAreaGlyph } from './areaGlyphs'

interface FanSlot {
  slot: Phaser.GameObjects.Image
  glyph: Phaser.GameObjects.Image
  caption: Phaser.GameObjects.BitmapText
  choice: AreaChoice
}

/**
 * The fan of work areas over the tool chip (#401), opened by a long press on the chip's area slot: every unlocked shape
 * in a row of pressed paper slots, and the next locked one greyed with the Nível that opens it. A tap on a shape picks
 * it; a tap anywhere else closes the fan.
 */
export class AreaFan {
  private slots: FanSlot[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onPick: (shape: WorkAreaShape) => void,
  ) {}

  get isOpen(): boolean {
    return this.slots.length > 0
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.slots.some((s) => s.slot === gameObject)
  }

  /** Opens the fan centred over a point (the chip's area slot), its slots popping in. */
  open(choices: readonly AreaChoice[], centreX: number, bottomY: number): void {
    this.close()
    ensurePressedSlotTexture(this.scene, AREA_SLOT.key, AREA_SLOT.size)
    const depth = UI_DEPTH + HUD_LAYER.icon + 1
    const firstX = centreX - ((choices.length - 1) * AREA_SLOT.fanStep) / 2
    const y = Math.round(bottomY - AREA_SLOT.fanLift - AREA_SLOT.size / 2)
    this.slots = choices.map((choice, i) => {
      const x = Math.round(firstX + i * AREA_SLOT.fanStep)
      const alpha = choice.lockedUntil === undefined ? 1 : AREA_SLOT.lockedAlpha
      const slot = this.scene.add.image(x, y, AREA_SLOT.key).setScrollFactor(0).setDepth(depth).setAlpha(alpha)
      const glyph = this.scene.add
        .image(x, y, ensureAreaGlyph(this.scene, choice.shape))
        .setScrollFactor(0)
        .setDepth(depth + 1)
        .setAlpha(alpha)
      const caption = addScreenText(this.scene, LABEL_FONT_KEY)
        .setText(choice.lockedUntil === undefined ? '' : AREA_TEXT.locked(choice.lockedUntil))
        .setDepth(depth + 1)
      caption.setPosition(Math.round(x - caption.width / 2), y + AREA_SLOT.size / 2 + AREA_SLOT.captionDrop)
      if (choice.lockedUntil === undefined) {
        slot.setInteractive({ useHandCursor: true })
        slot.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.onPick(choice.shape))
      }
      for (const part of [slot, glyph]) {
        part.setScale(0)
        this.scene.tweens.add({ targets: part, scale: 1, duration: AREA_SLOT.fanPopMs, ease: 'Back.easeOut' })
      }
      return { slot, glyph, caption, choice }
    })
  }

  close(): void {
    for (const { slot, glyph, caption } of this.slots) {
      slot.destroy()
      glyph.destroy()
      caption.destroy()
    }
    this.slots = []
  }

  /** The fan's shapes as shown (scripted checks). */
  get shown(): AreaChoice[] {
    return this.slots.map((s) => s.choice)
  }
}
