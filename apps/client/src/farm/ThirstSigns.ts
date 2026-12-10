import type Phaser from 'phaser'
import { ICONS_KEY } from '../constants/entry'
import { THIRST } from '../constants/farm'
import { iconFrame } from '../ui/icons'

/**
 * The drops over thirsty crops (audit 01, 4.1a): one pooled image per cell that needs it, standing over the plant's
 * top and bobbing together on one shared beat. The plant itself leans to a drier tone while it waits.
 */
export class ThirstSigns {
  private readonly signs = new Map<string, Phaser.GameObjects.Image>()
  /** Where each sign rests (its bob is added on top). */
  private readonly restY = new Map<string, number>()
  private bobOffset = 0

  constructor(private readonly scene: Phaser.Scene) {
    const beat = { t: 0 }
    scene.tweens.add({
      targets: beat,
      t: 1,
      duration: THIRST.bobMs,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      onUpdate: () => this.bob(Math.round(beat.t) * THIRST.bob),
    })
  }

  /** Cells showing a drop now (scripted checks). */
  get thirstyCells(): string[] {
    return [...this.signs].filter(([, sign]) => sign.visible).map(([key]) => key)
  }

  /** Marks the crop image of a cell thirsty or not. */
  set(key: string, plant: Phaser.GameObjects.Image, thirsty: boolean): void {
    if (!thirsty) {
      this.hide(key, plant)
      return
    }
    plant.setTint(THIRST.tint)
    const sign = this.signAt(key)
    const rest = Math.round(plant.y - plant.displayOriginY - THIRST.gap)
    this.restY.set(key, rest)
    sign
      .setPosition(plant.x, rest - this.bobOffset)
      .setDepth(plant.depth + 1)
      .setVisible(true)
  }

  hide(key: string, plant?: Phaser.GameObjects.Image): void {
    plant?.clearTint()
    this.signs.get(key)?.setVisible(false)
  }

  private bob(offset: number): void {
    if (offset === this.bobOffset) return
    this.bobOffset = offset
    for (const [key, sign] of this.signs) {
      if (sign.visible) sign.setY(this.restY.get(key)! - offset)
    }
  }

  private signAt(key: string): Phaser.GameObjects.Image {
    let sign = this.signs.get(key)
    if (!sign) {
      sign = this.scene.add.image(0, 0, ICONS_KEY, iconFrame(this.scene, THIRST.icon)).setOrigin(0.5, THIRST.iconBottom)
      this.signs.set(key, sign)
    }
    return sign
  }
}
