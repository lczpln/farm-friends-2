import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { COIN_PILL, HUD_ICON, HUD_LAYER, HUD_SHADOW } from '../../constants/hud'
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
  private count?: Phaser.Tweens.Tween
  private right = 0
  private top = 0

  constructor(
    private readonly scene: Phaser.Scene,
    reis: number,
  ) {
    const art = scene.textures.getFrame(HUD_SCENE.coinPill)
    const cap = COIN_PILL.capWidth
    this.pill = scene.add
      .nineslice(0, 0, HUD_SCENE.coinPill, undefined, art.width, art.height, cap, cap, 0, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.base)
    this.shadow = scene.add
      .nineslice(0, 0, HUD_SCENE.coinPill, undefined, art.width, art.height, cap, cap, 0, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.shadow)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(HUD_SHADOW.colour)
      .setAlpha(HUD_SHADOW.alpha)
    this.coin = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, HUD_ICON.coin))
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.icon)
    this.number = addScreenText(scene, LABEL_FONT_KEY, formatReis(reis)).setDepth(UI_DEPTH + HUD_LAYER.number)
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
    this.count?.stop()
    // sized once for the larger sum, so the coin does not slide while paid coins fly into it
    this.fitTo(formatReis(Math.max(reis, before)))
    const show = (value: number) => {
      this.number.setText(formatReis(value))
      this.placeNumber()
    }
    if (reis > before) this.count = countUp(this.scene, before, reis, show, timing)
    else {
      show(reis)
      this.pulse()
    }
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
