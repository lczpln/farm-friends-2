import type Phaser from 'phaser'
import { COUNT_FONT_KEY } from '../../constants/entry'
import { addScreenText } from '../paperSlice'
import { centreInkOn } from '../textInk'
import { paintPixelRows } from './pixelRows'

/** How a pip looks and moves: a small disc with a dark rim and a light dot at its upper left. */
export interface PipLook {
  /** Texture key, one per look. */
  key: string
  /** Diameter in screen px. */
  size: number
  /** The dark rim's width in screen px (1 when absent). */
  rimWidth?: number
  colours: { fill: number; light: number; rim: number }
  /** A small picture in its middle in place of the light dot, 'x' for each screen px of `colour`, 'o' of `lineColour`. */
  glyph?: { rows: readonly string[]; colour: number; lineColour?: number }
  /** It bounces once when it appears. */
  bounce: { scale: number; ms: number }
  /** While shown it breathes this much, this slowly (none when absent). */
  breathe?: { scale: number; ms: number }
}

/**
 * A pip on a button's rim saying something waits there (the Bolsa's green "new", the Nível's red "friend request").
 * With `showCount` it carries a number in the counting font (the menu's Amigos row).
 */
export class Pip {
  private readonly disc: Phaser.GameObjects.Image
  private readonly count: Phaser.GameObjects.BitmapText | undefined
  private shown = false

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly look: PipLook,
    depth: number,
    showCount = false,
  ) {
    ensurePipTexture(scene, look)
    this.disc = scene.add.image(0, 0, look.key).setScrollFactor(0).setDepth(depth).setVisible(false)
    this.count = showCount ? addScreenText(scene, COUNT_FONT_KEY).setOrigin(0.5, 0.5).setDepth(depth) : undefined
    this.count?.setVisible(false)
  }

  get visible(): boolean {
    return this.shown
  }

  /** Shows the pip (bouncing in when it was hidden), with `count` when it carries one; 0 hides it. */
  show(count = 1, bounce = true): void {
    if (count <= 0) return this.hide()
    if (this.count) {
      this.count.setText(String(count))
      centreInkOn(this.count, this.disc.x, this.disc.y)
    }
    const appearing = !this.shown
    this.shown = true
    this.setPartsVisible(true)
    if (appearing && bounce) this.bounce()
  }

  hide(): void {
    this.shown = false
    this.scene.tweens.killTweensOf(this.parts())
    this.setPartsVisible(false)
  }

  setDepth(depth: number): void {
    this.disc.setDepth(depth)
    this.count?.setDepth(depth)
  }

  /** Follows its owner (hidden owners hide it too, without forgetting it is due). */
  setPosition(x: number, y: number, alpha = 1, ownerVisible = true): void {
    const px = Math.round(x)
    const py = Math.round(y)
    this.disc.setPosition(px, py).setAlpha(alpha)
    if (this.count) centreInkOn(this.count.setAlpha(alpha), px, py)
    this.setPartsVisible(this.shown && ownerVisible)
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this.parts())
    this.disc.destroy()
    this.count?.destroy()
  }

  /** Everything it draws (its owner shakes them along). */
  parts(): (Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText)[] {
    return this.count ? [this.disc, this.count] : [this.disc]
  }

  private setPartsVisible(visible: boolean): void {
    this.disc.setVisible(visible)
    this.count?.setVisible(visible)
  }

  private bounce(): void {
    const { scale, ms } = this.look.bounce
    const parts = this.parts()
    this.scene.tweens.killTweensOf(parts)
    for (const part of parts) part.setScale(0)
    this.scene.tweens.add({
      targets: parts,
      scale: { from: 0, to: 1 },
      duration: ms,
      ease: 'Back.easeOut',
      easeParams: [scale],
      onComplete: () => this.breathe(),
    })
  }

  private breathe(): void {
    const breathe = this.look.breathe
    if (!breathe || !this.shown) return
    this.scene.tweens.add({
      targets: this.parts(),
      scale: breathe.scale,
      duration: breathe.ms,
      ease: 'Sine.easeInOut',
      yoyo: true,
      repeat: -1,
    })
  }
}

/** The pip's disc, drawn once pixel by pixel. */
export function ensurePipTexture(scene: Phaser.Scene, { key, size, colours, glyph, rimWidth = 1 }: PipLook): void {
  if (scene.textures.exists(key)) return
  const g = scene.make.graphics({}, false)
  const r = size / 2
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x + 0.5 - r, y + 0.5 - r)
      if (d > r) continue
      g.fillStyle(d > r - rimWidth ? colours.rim : colours.fill).fillRect(x, y, 1, 1)
    }
  }
  if (glyph) {
    const left = Math.round((size - glyph.rows[0]!.length) / 2)
    const top = Math.round((size - glyph.rows.length) / 2)
    paintPixelRows(g, glyph.rows, { x: glyph.colour, o: glyph.lineColour ?? glyph.colour }, left, top)
  } else {
    // The light at the upper left, two rim widths across.
    const light = Math.round(r * 0.6)
    g.fillStyle(colours.light).fillRect(light, light, 2 * rimWidth, rimWidth)
  }
  g.generateTexture(key, size, size)
  g.destroy()
}
