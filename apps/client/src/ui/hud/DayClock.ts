import type Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { HUD_ICON, HUD_LAYER } from '../../constants/hud'
import { UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { DropShadow } from './DropShadow'
import { isDaytime } from './hudMath'

/**
 * The sun or the moon on a small paper disc under the coins, by the Brasília hour the world's light follows (Lucas
 * 2026-12-10; it will show rain when weather lands).
 */
export class DayClock {
  private readonly disc: Phaser.GameObjects.Image
  private readonly shadow: DropShadow
  private readonly icon: Phaser.GameObjects.Image
  private day: boolean | undefined

  constructor(private readonly scene: Phaser.Scene) {
    this.disc = scene.add
      .image(0, 0, HUD_SCENE.clock)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.base)
    this.shadow = new DropShadow(scene, this.disc, HUD_LAYER.shadow)
    this.icon = scene.add
      .image(0, 0, ICONS_KEY)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.icon)
  }

  get width(): number {
    return this.disc.width
  }

  /** The disc's bottom edge on the screen. */
  get bottom(): number {
    return this.disc.y + this.disc.height
  }

  /** Places the disc by its top right corner. */
  setTopRight(right: number, top: number): void {
    this.disc.setPosition(Math.round(right - this.disc.width), Math.round(top))
    this.shadow.follow()
    this.icon.setPosition(this.disc.x + this.disc.width / 2, this.disc.y + this.disc.height / 2)
  }

  /** The minute of the Brasília day the world shows; swaps the icon only at dawn and dusk. */
  update(minuteOfDay: number): void {
    const day = isDaytime(minuteOfDay)
    if (day === this.day) return
    this.day = day
    this.icon.setFrame(iconFrame(this.scene, day ? HUD_ICON.day : HUD_ICON.night))
  }

  /** Hides or shows the disc with its shadow and icon (the mine has no day and night, #180). */
  setVisible(shown: boolean): void {
    this.disc.setVisible(shown)
    this.shadow.setVisible(shown)
    this.icon.setVisible(shown)
  }

  /** 'sol' or 'lua' (scripted checks). */
  get shown(): string {
    return this.day ? HUD_ICON.day : HUD_ICON.night
  }
}
