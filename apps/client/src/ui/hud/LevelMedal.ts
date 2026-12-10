import Phaser from 'phaser'
import { HUD_FONT_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { HUD_LAYER, XP_RING, XP_RING_COLOURS } from '../../constants/hud'
import { UI_DEPTH } from '../../constants/ui'
import { pulseFeel } from '../kit/feel'
import { addScreenText } from '../paperSlice'
import { ringPixel } from './hudMath'

const BYTE = 255
const CHANNELS = 4

/**
 * The Nível medal: a wood disc with the number, and a gold ring around it that fills with the XP of the level. The XP a
 * harvest gives flies into the ring; the ring then fills to the new share. A new Nível fills the ring, flashes, swaps
 * the number and starts the new level's ring from empty. The ring is painted pixel by pixel (hudMath.ringPixel) only
 * when its share changes.
 */
export class LevelMedal {
  private readonly ring: Phaser.GameObjects.Image
  private readonly disc: Phaser.GameObjects.Image
  private readonly number: Phaser.GameObjects.BitmapText
  private readonly canvas: Phaser.Textures.CanvasTexture
  private readonly pixels: ImageData
  private shown = 0
  private level: number
  private fill?: Phaser.Tweens.TweenChain | Phaser.Tweens.Tween

  constructor(
    private readonly scene: Phaser.Scene,
    level: number,
    share: number,
  ) {
    this.level = level
    // A scene that starts again paints its own ring: the old one went with the old scene's medal.
    if (scene.textures.exists(XP_RING.key)) scene.textures.remove(XP_RING.key)
    this.canvas = scene.textures.createCanvas(XP_RING.key, XP_RING.size, XP_RING.size)!
    this.pixels = this.canvas.context.createImageData(XP_RING.size, XP_RING.size)
    this.ring = scene.add
      .image(0, 0, XP_RING.key)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.medal)
    this.disc = scene.add
      .image(0, 0, HUD_SCENE.medal)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.medal)
    this.number = addScreenText(scene, HUD_FONT_KEY, String(level)).setDepth(UI_DEPTH + HUD_LAYER.medalNumber)
    this.paint(share)
  }

  /** The ring's width on screen (art px). */
  get size(): number {
    return XP_RING.size
  }

  /** Places the medal by its middle. */
  setCentre(x: number, y: number): void {
    this.ring.setPosition(x, y)
    this.disc.setPosition(x, y)
    this.placeNumber()
  }

  centre(): { x: number; y: number } {
    return { x: this.ring.x, y: this.ring.y }
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.disc || gameObject === this.ring
  }

  /** The ring fills to `share` of the level; a higher `level` first closes the ring and swaps the number. */
  show(level: number, share: number): void {
    this.fill?.stop()
    if (level === this.level) {
      this.fill = this.tweenShare(this.shown, share)
      return
    }
    this.level = level
    this.fill = this.scene.tweens.chain({
      tweens: [
        this.shareTweenConfig(this.shown, 1),
        {
          targets: { flash: 0 },
          flash: 1,
          duration: XP_RING.levelUpFlashMs,
          onStart: () => {
            this.number.setText(String(level))
            this.placeNumber()
            this.pulse()
            this.ring.setTintMode(Phaser.TintModes.FILL).setTint(XP_RING_COLOURS.goldLight)
          },
          onComplete: () => this.ring.setTintMode(Phaser.TintModes.MULTIPLY).clearTint(),
        },
        this.shareTweenConfig(0, share),
      ],
    })
  }

  /** XP landed: the medal swells. */
  pulse(): void {
    pulseFeel(this.scene, [this.ring, this.disc, this.number])
  }

  private tweenShare(from: number, to: number): Phaser.Tweens.Tween {
    return this.scene.tweens.add(this.shareTweenConfig(from, to))
  }

  private shareTweenConfig(from: number, to: number): Phaser.Types.Tweens.TweenBuilderConfig {
    const value = { share: from }
    return {
      targets: value,
      share: to,
      duration: XP_RING.fillMs,
      ease: 'Quad.easeOut',
      onUpdate: () => this.paint(value.share),
      onComplete: () => this.paint(to),
    }
  }

  /** The bitmap number sits on whole pixels from its top left (a half-pixel origin drops glyph columns). */
  private placeNumber(): void {
    this.number.setPosition(
      Math.round(this.disc.x - this.number.width / 2),
      Math.round(this.disc.y - this.number.height / 2),
    )
  }

  private paint(share: number): void {
    this.shown = share
    const data = this.pixels.data
    for (let y = 0; y < XP_RING.size; y++) {
      for (let x = 0; x < XP_RING.size; x++) {
        const i = (y * XP_RING.size + x) * CHANNELS
        const kind = ringPixel(x, y, share)
        if (kind === 'none') {
          data[i + 3] = 0
          continue
        }
        const colour = XP_RING_COLOURS[kind]
        data[i] = (colour >> 16) & BYTE
        data[i + 1] = (colour >> 8) & BYTE
        data[i + 2] = colour & BYTE
        data[i + 3] = BYTE
      }
    }
    this.canvas.context.putImageData(this.pixels, 0, 0)
    this.canvas.refresh()
  }
}
