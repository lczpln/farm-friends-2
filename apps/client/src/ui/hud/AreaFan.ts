import Phaser from 'phaser'
import type { WorkAreaShape } from '@ff2/shared'
import { AREA_SLOT, AREA_TEXT } from '../../constants/workArea'
import { HUD_LAYER } from '../../constants/hud'
import { FEEL, UI_DEPTH } from '../../constants/ui'
import type { AreaChoice } from '../../farm/ToolAreas'
import { ensurePressedSlotTexture } from '../kit/pressedSlot'
import { PaperLabel } from '../kit/PaperLabel'
import { ensureAreaGlyph } from './areaGlyphs'
import { fanFirstX } from './hudMath'
import { LOCK_BADGE } from '../../constants/interaction'
import { createLockBadgeTexture } from '../../interaction/lockBadgeTexture'

interface FanSlot {
  slot: Phaser.GameObjects.Image
  glyph: Phaser.GameObjects.Image
  lock?: Phaser.GameObjects.Image
  choice: AreaChoice
}

/**
 * The fan of work areas over the tool chip (#401), opened by a long press on the chip's area slot: every unlocked shape
 * in a row of pressed paper slots, and the next locked one greyed with the Nível that opens it. A tap on a shape picks
 * it; a tap anywhere else closes the fan.
 */
export class AreaFan {
  private slots: FanSlot[] = []
  /** "Nível N" on paper over the locked shape. */
  private readonly caption: PaperLabel

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly onPick: (shape: WorkAreaShape) => void,
  ) {
    this.caption = new PaperLabel(scene, UI_DEPTH + HUD_LAYER.icon + 3)
  }

  get isOpen(): boolean {
    return this.slots.length > 0
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return this.slots.some((s) => s.slot === gameObject)
  }

  /** Opens the fan over a point (the chip's area slot), moved left where it would reach `rightX`; its slots pop in. */
  open(choices: readonly AreaChoice[], centreX: number, bottomY: number, rightX: number): void {
    this.close()
    ensurePressedSlotTexture(this.scene, AREA_SLOT.key, AREA_SLOT.size)
    const depth = UI_DEPTH + HUD_LAYER.icon + 1
    const firstX = fanFirstX(choices.length, centreX, rightX)
    const y = Math.round(bottomY - AREA_SLOT.fanLift - AREA_SLOT.size / 2)
    this.slots = choices.map((choice, i) => {
      const x = Math.round(firstX + i * AREA_SLOT.fanStep)
      const alpha = choice.lockedUntil === undefined ? 1 : AREA_SLOT.lockedAlpha
      const slot = this.scene.add.image(x, y, AREA_SLOT.key).setScrollFactor(0).setDepth(depth).setAlpha(alpha)
      const glyph = this.scene.add
        .image(x, y, ensureAreaGlyph(this.scene, choice.shape))
        .setScrollFactor(0)
        .setDepth(depth + 1)
        .setAlpha(choice.lockedUntil === undefined ? 1 : AREA_SLOT.lockedGlyphAlpha)
      let lock: Phaser.GameObjects.Image | undefined
      if (choice.lockedUntil === undefined) {
        slot.setInteractive({ useHandCursor: true })
        slot.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => this.onPick(choice.shape))
      } else {
        // The padlock in the middle of the slot over the faded glyph; the Nível that opens it on paper above the fan.
        const half = AREA_SLOT.size / 2
        createLockBadgeTexture(this.scene)
        lock = this.scene.add
          .image(x, y, LOCK_BADGE.key)
          .setScrollFactor(0)
          .setDepth(depth + 2)
        const top = y - half - AREA_SLOT.captionGap - FEEL.toastHeight
        this.caption.showAt(AREA_TEXT.locked(choice.lockedUntil), x, top)
      }
      const parts: [Phaser.GameObjects.Image, number][] = [
        [slot, 1],
        [glyph, 1],
      ]
      if (lock) parts.push([lock, AREA_SLOT.lockScale])
      for (const [part, scale] of parts) {
        part.setScale(0)
        this.scene.tweens.add({ targets: part, scale, duration: AREA_SLOT.fanPopMs, ease: 'Back.easeOut' })
      }
      return { slot, glyph, lock, choice }
    })
  }

  close(): void {
    for (const { slot, glyph, lock } of this.slots) {
      slot.destroy()
      glyph.destroy()
      lock?.destroy()
    }
    this.caption.hide()
    this.slots = []
  }

  /** The fan's shapes as shown (scripted checks). */
  get shown(): AreaChoice[] {
    return this.slots.map((s) => s.choice)
  }
}
