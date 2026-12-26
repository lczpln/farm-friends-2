import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { HUD_LAYER, WEATHER_LAYER } from '../../constants/hud'
import { UI_DEPTH } from '../../constants/ui'
import type { WeatherKind } from '../../constants/weather'
import { iconFrame } from '../icons'
import { prefersReducedMotion, pulseFeel } from '../kit/feel'
import { DropShadow } from './DropShadow'
import { skyIcon, type SkyHour } from './skyIcon'

/**
 * The sky of now on a small paper disc under the coins (Lucas 2026-12-10, #306): the sun or the moon, in its phase,
 * by the Brasília hour the world's light follows, with the weather over it (clouds, rain, storm, fog, frost; atelier icons of #308).
 * A new sky's icon takes the old one's place at once and swells: two icons fading over each other read as a smudge
 * (critic 2026-12-24). A tap opens the weather panel.
 */
export class DayClock {
  private readonly disc: Phaser.GameObjects.Image
  private readonly shadow: DropShadow
  private readonly icon: Phaser.GameObjects.Image
  private hour: SkyHour | undefined
  private kind: WeatherKind = 'limpo'
  private iconId = ''

  constructor(
    private readonly scene: Phaser.Scene,
    onTap: () => void,
  ) {
    this.disc = scene.add
      .image(0, 0, HUD_SCENE.clock)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.base)
    this.disc.setInteractive({ useHandCursor: true }).on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, onTap)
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

  /** The disc's middle on the screen (the weather panel hangs under it; scripted checks tap it). */
  centre(): { x: number; y: number } {
    return { x: this.disc.x + this.disc.width / 2, y: this.disc.y + this.disc.height / 2 }
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.disc
  }

  /** Places the disc by its top right corner. */
  setTopRight(right: number, top: number): void {
    this.disc.setPosition(Math.round(right - this.disc.width), Math.round(top))
    this.shadow.follow()
    const { x, y } = this.centre()
    this.icon.setPosition(x, y)
  }

  /** The hour the world shows: day or night picks the sun or the moon in its phase. */
  update(hour: SkyHour): void {
    const first = this.hour === undefined
    this.hour = hour
    this.showIcon(!first)
  }

  /** The sky of now (a clear one without a reading). */
  showSky(kind: WeatherKind): void {
    if (kind === this.kind) return
    this.kind = kind
    this.showIcon(true)
  }

  /** Rises over the weather panel's dim while it is open (the panel hangs from it), or settles back into the HUD. */
  setRaised(raised: boolean): void {
    this.disc.setDepth(UI_DEPTH + (raised ? WEATHER_LAYER.clock : HUD_LAYER.base))
    this.shadow.setLayer(raised ? WEATHER_LAYER.clockShadow : HUD_LAYER.shadow)
    this.icon.setDepth(UI_DEPTH + (raised ? WEATHER_LAYER.clockIcon : HUD_LAYER.icon))
  }

  /** Hides or shows the disc with its shadow and icon (the mine has no day and night, #180). */
  setVisible(shown: boolean): void {
    this.disc.setVisible(shown)
    this.shadow.setVisible(shown)
    this.icon.setVisible(shown)
  }

  /** The icon id shown: 'sol', a phase of the moon or a weather icon (scripted checks). */
  get shown(): string {
    return this.iconId
  }

  private showIcon(changed: boolean): void {
    if (!this.hour) return
    const id = skyIcon(this.kind, this.hour)
    if (id === this.iconId) return
    this.iconId = id
    this.icon.setFrame(iconFrame(this.scene, id))
    if (changed && !prefersReducedMotion()) pulseFeel(this.scene, [this.icon])
  }
}
