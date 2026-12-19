import { BIOME_TEXT, type Biome } from '@ff2/shared'
import Phaser from 'phaser'
import { atDensity } from '@ff2/shared'
import { BUTTON_FONT_KEY, HUD_FONT_KEY } from '../constants/entry'
import { TRAIL_SCENE } from '../constants/entryArt'
import { HUD_BOTTOM } from '../constants/hud'
import { BIOME_SIGN_SOUND } from '../constants/audio'
import { BIOME_SIGN, BIOME_SIGN_ORNAMENTS } from '../constants/trail'
import { BUBBLE_PAPER_COLOURS } from '../constants/interaction'
import { UI_DEPTH } from '../constants/ui'
import { addIcon } from '../ui/icons'
import { biomeSignPose } from './biomeSignMotion'
import type { WeatherLine } from './weatherLine'

/** Under the HUD, over the world, its names and bubbles: it never takes a tap. */
const SIGN_DEPTH = UI_DEPTH - 1

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true

/**
 * The hanging biome sign of the trail (#337): one wooden plank for every biome on two cords from the top of the screen,
 * the biome's corner ornaments mirrored over its top corners, the name and the sky over that stretch. `show` drops
 * it, it swings and settles, holds, and rises away; a new one sends the one still hanging up at once. It only ever
 * slides by whole pixels, never turns, so its pixels and text stay sharp.
 */
export class BiomeSign {
  private current: { container: Phaser.GameObjects.Container; tween: Phaser.Tweens.Tween; rising: boolean } | undefined

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly play: (sound: string) => void,
  ) {}

  /** Whether a sign is hanging now (for the debug API). */
  get shown(): Biome | undefined {
    return this.current?.container.getData('biome') as Biome | undefined
  }

  show(biome: Biome, weather: WeatherLine | undefined): void {
    const container = this.build(biome, weather)
    const hidden = container.getBounds().height + BIOME_SIGN.shadowDrop
    const reduced = prefersReducedMotion()
    const restX = container.x
    const progress = { share: 0 }
    const place = () => {
      const pose = biomeSignPose(progress.share, reduced)
      container.setPosition(restX + Math.round(atDensity(pose.swing)), Math.round(pose.height * hidden))
      container.setAlpha(pose.alpha)
      if (this.current && !this.current.rising && progress.share >= BIOME_SIGN.risesAt) {
        this.current.rising = true
        this.play(BIOME_SIGN_SOUND.rises)
      }
    }
    place()
    const tween = this.scene.tweens.add({
      targets: progress,
      share: 1,
      duration: BIOME_SIGN.totalMs,
      onUpdate: place,
      onComplete: () => {
        container.destroy()
        if (this.current?.container === container) this.current = undefined
      },
    })
    this.current = { container, tween, rising: false }
    this.play(BIOME_SIGN_SOUND.drops)
  }

  destroy(): void {
    this.current?.tween.remove()
    this.current?.container.destroy()
    this.current = undefined
  }

  /** The sign still hanging goes straight up and away. */
  hurryAway(): void {
    const old = this.current
    if (!old) return
    this.current = undefined
    old.tween.remove()
    if (!old.rising) this.play(BIOME_SIGN_SOUND.rises)
    this.scene.tweens.add({
      targets: old.container,
      ...(prefersReducedMotion() ? { alpha: 0 } : { y: -old.container.getBounds().height }),
      duration: BIOME_SIGN.hurryMs,
      ease: Phaser.Math.Easing.Quadratic.In,
      onComplete: () => old.container.destroy(),
    })
  }

  /** The cords, plank, shadow, ornaments and text, hanging from the container's origin at the top of the screen. */
  private build(biome: Biome, weather: WeatherLine | undefined): Phaser.GameObjects.Container {
    const scene = this.scene
    const plankTop = HUD_BOTTOM + BIOME_SIGN.gapUnderHud
    const plank = scene.add.image(0, plankTop, TRAIL_SCENE.biomeSign).setOrigin(0.5, 0)
    const half = Math.round(plank.width / 2)
    const shadow = scene.add
      .image(0, plankTop + BIOME_SIGN.shadowDrop, TRAIL_SCENE.biomeSign)
      .setOrigin(0.5, 0)
      .setTintMode(Phaser.TintModes.FILL)
      .setTint(BUBBLE_PAPER_COLOURS.outline)
      .setAlpha(BIOME_SIGN.shadowAlpha)
    const cords = [-half + BIOME_SIGN.cordInset, half - BIOME_SIGN.cordInset - BIOME_SIGN.cordWidth].map((x) =>
      scene.add.rectangle(x, 0, BIOME_SIGN.cordWidth, plankTop, BUBBLE_PAPER_COLOURS.outline).setOrigin(0, 0),
    )
    const ornaments = BIOME_SIGN_ORNAMENTS[biome].flatMap(({ icon, in: inward, up }) => {
      const x = half - inward
      const y = plankTop - up
      return [addIcon(scene, -x, y, icon), addIcon(scene, x, y, icon).setFlipX(true)]
    })
    const name = scene.add
      .bitmapText(0, plankTop + BIOME_SIGN.nameY, BUTTON_FONT_KEY, BIOME_TEXT[biome].name)
      .setOrigin(0.5, 0.5)
    const parts: Phaser.GameObjects.GameObject[] = [...cords, shadow, plank, ...ornaments, name]
    if (weather) parts.push(...this.weatherParts(weather, plankTop + BIOME_SIGN.weatherY))
    return scene.add
      .container(Math.round(scene.scale.width / 2), 0, parts)
      .setScrollFactor(0)
      .setDepth(SIGN_DEPTH)
      .setData('biome', biome)
  }

  /** The sky's icon and its words, side by side and centred together on the plank. */
  private weatherParts(weather: WeatherLine, y: number): Phaser.GameObjects.GameObject[] {
    const text = this.scene.add.bitmapText(0, y, HUD_FONT_KEY, weather.text).setOrigin(0, 0.5)
    const icon = addIcon(this.scene, 0, y, weather.icon)
    const width = icon.width + BIOME_SIGN.weatherIconGap + text.width
    const left = -Math.round(width / 2)
    icon.setX(left + icon.width / 2)
    text.setX(left + icon.width + BIOME_SIGN.weatherIconGap)
    return [icon, text]
  }
}
