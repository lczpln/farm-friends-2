import { DESKTOP_HUD_MARGIN, isDesktopLayout } from '../../constants/render'
import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { COIN_PILL, HUD_ICON, HUD_LAYER, HUD_MARGIN, HUD_SHADOW } from '../../constants/hud'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { countUp, pulseFeel, type CountTiming } from '../kit/feel'
import { formatReis } from '../formatReis'
import { addScreenText } from '../paperSlice'

/**
 * The réis on a paper pill of their own at the top right, the coin riding its left end. A gain counts up (coins fly
 * into the coin first); a cost shows at once and the coin swells. The pill grows to the left for a long sum (its
 * round ends kept whole, the middle stretched), its right end staying put.
 */
export class CoinPill {
  private readonly pill: Phaser.GameObjects.NineSlice
  /** The HUD's 1 px drop shadow (DropShadow's look), a stretched copy since the pill stretches. */
  private readonly shadow: Phaser.GameObjects.NineSlice
  private readonly coin: Phaser.GameObjects.Image
  private readonly number: Phaser.GameObjects.BitmapText
  /** Rises still rolling, each with the réis it has yet to show: one never cuts short another's roll. */
  private readonly rises = new Set<{ left: number; count?: Phaser.Tweens.Tween }>()
  private right = 0
  private top = 0

  constructor(
    private readonly scene: Phaser.Scene,
    private reis: number,
    depth = UI_DEPTH,
  ) {
    const art = scene.textures.getFrame(HUD_SCENE.coinPill)
    const cap = COIN_PILL.capWidth
    this.pill = scene.add
      .nineslice(0, 0, HUD_SCENE.coinPill, undefined, art.width, art.height, cap, cap, 0, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(depth + HUD_LAYER.base)
    this.shadow = scene.add
      .nineslice(0, 0, HUD_SCENE.coinPill, undefined, art.width, art.height, cap, cap, 0, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(depth + HUD_LAYER.shadow)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(HUD_SHADOW.colour)
      .setAlpha(HUD_SHADOW.alpha)
    this.coin = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, HUD_ICON.coin))
      .setScrollFactor(0)
      .setDepth(depth + HUD_LAYER.icon)
    this.number = addScreenText(scene, LABEL_FONT_KEY, formatReis(reis)).setDepth(depth + HUD_LAYER.number)
  }

  /** A temporary signed receipt, drawn over an open shop with the HUD's own art and type. */
  static change(scene: Phaser.Scene, delta: number, depth: number, coinX: number): CoinPill {
    const pill = new CoinPill(scene, delta, depth)
    pill.number
      .setText((delta < 0 ? '-' : '+') + formatReis(Math.abs(delta)))
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(delta < 0 ? 0x762619 : 0x16492b)

    // Scale the art alone. Keep the bitmap digits at their native size and on whole pixels.
    const height = 22
    const scale = height / pill.height
    const margin = isDesktopLayout(scene.scale.width) ? DESKTOP_HUD_MARGIN : HUD_MARGIN
    const top = margin + pill.height + 5
    const textX = 16
    const width = Math.ceil((textX + pill.number.width + 8) / scale)
    const clockLeft = scene.scale.width - margin - scene.textures.getFrame(HUD_SCENE.clock).width
    const left = Math.min(Math.round(coinX) - 3, clockLeft - 6 - HUD_SHADOW.offset - Math.ceil(width * scale))
    pill.pill.setSize(width, pill.height).setScale(scale).setPosition(left, top)
    pill.shadow
      .setSize(width, pill.height)
      .setScale(scale)
      .setPosition(left + HUD_SHADOW.offset, top + HUD_SHADOW.offset)
    pill.coin.setScale(0.75).setPosition(left + 3, top + height / 2)
    pill.number.setPosition(left + textX, Math.round(top + (height - pill.number.height) / 2))
    return pill
  }

  setAlpha(alpha: number): void {
    this.pill.setAlpha(alpha)
    this.shadow.setAlpha(alpha * HUD_SHADOW.alpha)
    this.coin.setAlpha(alpha)
    this.number.setAlpha(alpha)
  }

  destroy(): void {
    for (const rise of this.rises) rise.count?.stop()
    this.pill.destroy()
    this.shadow.destroy()
    this.coin.destroy()
    this.number.destroy()
  }

  /** Width taken on screen, the coin hanging out of the pill included. */
  get width(): number {
    return this.pill.width + COIN_PILL.coinOverhang
  }

  get height(): number {
    return this.pill.height
  }

  /** Places the pill by its top right corner. */
  setTopRight(right: number, top: number): void {
    this.right = Math.round(right)
    this.top = Math.round(top)
    this.fitTo(this.number.text)
  }

  /** The coin's middle on the screen (where flying coins land). */
  coinCentre(): { x: number; y: number } {
    return { x: this.coin.x, y: this.coin.y }
  }

  pulse(): void {
    pulseFeel(this.scene, [this.coin])
  }

  /** Too few réis for something: the number blinks red `times` times. */
  blinkShort(times: number): void {
    const { colour, ms } = COIN_PILL.short
    const blink = { on: 0 }
    this.scene.tweens.add({
      targets: blink,
      on: 1,
      duration: ms,
      yoyo: true,
      repeat: times - 1,
      onUpdate: () => {
        if (blink.on > 0.5) this.number.setTintMode(Phaser.TintModes.FILL).setTint(colour)
        else this.number.clearTint()
      },
      onComplete: () => this.number.clearTint(),
    })
  }

  /** Shows a new sum; a rise rolls up (over `timing`, e.g. while paid coins fly in). */
  show(reis: number, before: number, timing?: CountTiming): void {
    // sized once for the larger sum, so the coin does not slide while paid coins fly into it
    this.fitTo(formatReis(Math.max(reis, before)))
    this.reis = reis
    if (reis > before) {
      const rise: { left: number; count?: Phaser.Tweens.Tween } = { left: reis - before }
      this.rises.add(rise)
      const roll = (risen: number) => {
        rise.left = reis - before - risen
        if (rise.left === 0) this.rises.delete(rise)
        this.showNumber()
      }
      rise.count = countUp(this.scene, 0, reis - before, roll, timing)
    } else {
      this.showNumber()
      this.pulse()
    }
  }

  /** The réis less what is still to roll in. */
  private showNumber(): void {
    let shown = this.reis
    for (const { left } of this.rises) shown -= left
    this.number.setText(formatReis(Math.max(0, shown)))
    this.placeNumber()
  }

  /** Widens the pill (never below its drawn width) to hold `text`, then places it all from the right end. */
  private fitTo(text: string): void {
    const drawn = this.scene.textures.getFrame(HUD_SCENE.coinPill).width
    const shown = this.number.text
    const needed = this.number.setText(text).width
    this.number.setText(shown)
    this.pill.setSize(Math.max(drawn, COIN_PILL.textX + needed + COIN_PILL.textEndPad), this.pill.height)
    const left = this.right - this.pill.width
    this.pill.setPosition(left, this.top)
    this.shadow.setSize(this.pill.width, this.pill.height)
    this.shadow.setPosition(left + HUD_SHADOW.offset, this.top + HUD_SHADOW.offset)
    this.coin.setPosition(left + COIN_PILL.coinX, Math.round(this.top + this.pill.height / 2))
    this.placeNumber()
  }

  private placeNumber(): void {
    this.number.setPosition(
      this.pill.x + COIN_PILL.textX,
      Math.round(this.pill.y + this.pill.height / 2 - this.number.height / 2),
    )
  }
}
