import type Phaser from 'phaser'
import { BAG_SLOT, LABEL_FONT_KEY } from '../../constants/ui'

/**
 * A square slot pressed into the paper, drawn once per key: a darker paper fill, its top and left edges in shadow and
 * its bottom and right edges lit (the light comes from the upper left). The bag's cells and the HUD tool chip's niche.
 */
export function ensurePressedSlotTexture(scene: Phaser.Scene, key: string, size: number): void {
  if (scene.textures.exists(key)) return
  const { edge, colours } = BAG_SLOT
  const g = scene.make.graphics({}, false)
  g.fillStyle(colours.fill).fillRect(0, 0, size, size)
  g.fillStyle(colours.light)
    .fillRect(0, size - edge, size, edge)
    .fillRect(size - edge, 0, edge, size)
  g.fillStyle(colours.shadow).fillRect(0, 0, size, edge).fillRect(0, 0, edge, size)
  g.generateTexture(key, size, size)
  g.destroy()
}

/** A count's face, and the chip behind it (none: the face's own outline carries it). */
export interface CountBadgeLook {
  fontKey: string
  chip?: { fill: number; edge: number }
}

/** Dark letters on a chip of light paper (the tool chip's seed count). */
export const PAPER_COUNT_LOOK: CountBadgeLook = {
  fontKey: LABEL_FONT_KEY,
  chip: { fill: BAG_SLOT.colours.light, edge: BAG_SLOT.colours.shadow },
}

/**
 * A count in a corner (on a small chip, or bare in an outlined face): placed by its bottom right corner, over the corner
 * of the icon it counts.
 */
export class CountBadge {
  private readonly chip?: Phaser.GameObjects.Rectangle
  private readonly text: Phaser.GameObjects.BitmapText

  constructor(scene: Phaser.Scene, depth: number, look: CountBadgeLook = PAPER_COUNT_LOOK) {
    this.chip = look.chip
      ? scene.add
          .rectangle(0, 0, 1, 1, look.chip.fill)
          .setStrokeStyle(BAG_SLOT.edge, look.chip.edge)
          .setOrigin(0, 0)
          .setScrollFactor(0)
          .setDepth(depth)
      : undefined
    this.text = scene.add
      .bitmapText(0, 0, look.fontKey, '')
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(depth + 1)
  }

  setText(text: string): this {
    this.text.setText(text)
    return this
  }

  setVisible(visible: boolean): this {
    this.chip?.setVisible(visible)
    this.text.setVisible(visible)
    return this
  }

  /** The text's bottom right corner at (right, bottom); a chip pads it. */
  placeBottomRight(right: number, bottom: number, alpha = 1): void {
    const x = right - this.text.width
    const y = bottom - this.text.height
    this.text.setPosition(x, y).setAlpha(alpha)
    const pad = BAG_SLOT.chipPad
    this.chip
      ?.setPosition(x - pad, y - pad)
      .setSize(this.text.width + pad * 2, this.text.height + pad * 2)
      .setAlpha(alpha)
  }
}
