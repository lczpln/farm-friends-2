import type Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { COIN_PILL, HUD_ICON, HUD_LAYER } from '../../constants/hud'
import { LABEL_FONT_KEY, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { countUp, pulseFeel, type CountTiming } from '../kit/feel'
import { addScreenText } from '../paperSlice'
import { DropShadow } from './DropShadow'

/**
 * The réis on a paper pill of their own at the top right, the coin riding its left end. A gain counts up (coins fly
 * into the coin first); a cost shows at once and the coin swells.
 */
export class CoinPill {
  private readonly pill: Phaser.GameObjects.Image
  private readonly shadow: DropShadow
  private readonly coin: Phaser.GameObjects.Image
  private readonly number: Phaser.GameObjects.BitmapText
  private count?: Phaser.Tweens.Tween

  constructor(
    private readonly scene: Phaser.Scene,
    reis: number,
  ) {
    this.pill = scene.add
      .image(0, 0, HUD_SCENE.coinPill)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.base)
    this.shadow = new DropShadow(scene, this.pill, HUD_LAYER.shadow)
    this.coin = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, HUD_ICON.coin))
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.icon)
    this.number = addScreenText(scene, LABEL_FONT_KEY, String(reis)).setDepth(UI_DEPTH + HUD_LAYER.number)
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
    const left = Math.round(right - this.pill.width)
    this.pill.setPosition(left, Math.round(top))
    this.shadow.follow()
    this.coin.setPosition(left + COIN_PILL.coinX, Math.round(top + this.pill.height / 2))
    this.placeNumber()
  }

  /** The coin's middle on the screen (where flying coins land). */
  coinCentre(): { x: number; y: number } {
    return { x: this.coin.x, y: this.coin.y }
  }

  pulse(): void {
    pulseFeel(this.scene, [this.coin])
  }

  /** Shows a new sum; a rise rolls up (over `timing`, e.g. while paid coins fly in). */
  show(reis: number, before: number, timing?: CountTiming): void {
    this.count?.stop()
    const show = (value: number) => {
      this.number.setText(String(value))
      this.placeNumber()
    }
    if (reis > before) this.count = countUp(this.scene, before, reis, show, timing)
    else {
      show(reis)
      this.pulse()
    }
  }

  private placeNumber(): void {
    this.number.setPosition(
      this.pill.x + COIN_PILL.textX,
      Math.round(this.pill.y + this.pill.height / 2 - this.number.height / 2),
    )
  }
}
