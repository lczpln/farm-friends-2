import Phaser from 'phaser'
import { ICONS_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { CLOCK_FADE_MS, HUD_LAYER, WEATHER_ICON, WEATHER_LAYER } from '../../constants/hud'
import { UI_DEPTH } from '../../constants/ui'
import type { WeatherKind } from '../../constants/weather'
import { iconFrame } from '../icons'
import { DropShadow } from './DropShadow'
import { isDaytime } from './hudMath'

/**
 * The sky of now on a small paper disc under the coins (Lucas 2026-12-10, #306): the sun or the moon by the Brasília
 * hour the world's light follows, with the weather over it (clouds, rain, storm, fog, frost; atelier icons of #308).
 * A new sky cross-fades in. A tap opens the weather panel.
 */
export class DayClock {
  private readonly disc: Phaser.GameObjects.Image
  private readonly shadow: DropShadow
  /** The icon shown, and the one fading in over it while the sky changes. */
  private icon: Phaser.GameObjects.Image
  private incoming: Phaser.GameObjects.Image
  private day: boolean | undefined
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
    const makeIcon = () =>
      scene.add
        .image(0, 0, ICONS_KEY)
        .setScrollFactor(0)
        .setDepth(UI_DEPTH + HUD_LAYER.icon)
    this.icon = makeIcon()
    this.incoming = makeIcon().setAlpha(0)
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
    this.incoming.setPosition(x, y)
  }

  /** The minute of the Brasília day the world shows: day or night picks the sun or the moon. */
  update(minuteOfDay: number): void {
    const day = isDaytime(minuteOfDay)
    if (day === this.day) return
    const first = this.day === undefined
    this.day = day
    this.showIcon(!first)
  }

  /** The sky of now (a clear one without a reading). */
  showSky(kind: WeatherKind): void {
    if (kind === this.kind) return
    this.kind = kind
    if (this.day !== undefined) this.showIcon(true)
  }

  /** Rises over the weather panel's dim while it is open (the panel hangs from it), or settles back into the HUD. */
  setRaised(raised: boolean): void {
    this.disc.setDepth(UI_DEPTH + (raised ? WEATHER_LAYER.clock : HUD_LAYER.base))
    this.shadow.setLayer(raised ? WEATHER_LAYER.clockShadow : HUD_LAYER.shadow)
    for (const icon of [this.icon, this.incoming])
      icon.setDepth(UI_DEPTH + (raised ? WEATHER_LAYER.clockIcon : HUD_LAYER.icon))
  }

  /** Hides or shows the disc with its shadow and icon (the mine has no day and night, #180). */
  setVisible(shown: boolean): void {
    this.disc.setVisible(shown)
    this.shadow.setVisible(shown)
    this.icon.setVisible(shown)
    this.incoming.setVisible(shown)
  }

  /** The icon id shown: 'sol', 'lua' or a weather icon (scripted checks). */
  get shown(): string {
    return this.iconId
  }

  private showIcon(fade: boolean): void {
    const icons = WEATHER_ICON[this.kind]
    const id = this.day ? icons.day : icons.night
    if (id === this.iconId) return
    this.iconId = id
    const frame = iconFrame(this.scene, id)
    if (!fade) {
      this.icon.setFrame(frame)
      return
    }
    this.scene.tweens.killTweensOf([this.icon, this.incoming])
    this.incoming.setFrame(frame).setAlpha(0)
    this.scene.tweens.add({ targets: this.incoming, alpha: 1, duration: CLOCK_FADE_MS })
    this.scene.tweens.add({
      targets: this.icon,
      alpha: 0,
      duration: CLOCK_FADE_MS,
      onComplete: () => {
        // The new icon is the one shown now; the old one waits for the next change.
        const old = this.icon
        this.icon = this.incoming
        this.incoming = old
      },
    })
  }
}
