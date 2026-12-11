import Phaser from 'phaser'
import { HUD_FONT_KEY, ICONS_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { ENERGY_BAR, ENERGY_COLOURS, HUD_ICON, HUD_LAYER, LOW_ENERGY_SHARE } from '../../constants/hud'
import { UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { pulseFeel } from '../kit/feel'
import { addScreenText } from '../paperSlice'
import { DropShadow } from './DropShadow'
import { energySegments, segmentSpans } from './hudMath'
import { SOUND } from '../../constants/audio'
import { askButtonSound } from '../kit/buttonSounds'

type Tones = (typeof ENERGY_COLOURS)[keyof typeof ENERGY_COLOURS]

/**
 * The energy bar: a dark wood slot with a gold fill in segments (one per ENERGY_PER_SEGMENT), the lightning at its
 * start. No number, unless the bar is tapped (for a moment) or energy is low (then the fill also blinks amber). Redrawn
 * only when the energy, the blink or the place changes.
 */
export class EnergyBar {
  private readonly track: Phaser.GameObjects.Image
  private readonly shadow: DropShadow
  private readonly fill: Phaser.GameObjects.Graphics
  private readonly icon: Phaser.GameObjects.Image
  private readonly number: Phaser.GameObjects.BitmapText
  private energy = 0
  private max = 1
  private left = 0
  private top = 0
  private blinkOn = false
  private numberUntil = 0
  private readonly blink: Phaser.Time.TimerEvent

  constructor(private readonly scene: Phaser.Scene) {
    this.track = scene.add
      .image(0, 0, HUD_SCENE.energyTrack)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.base)
    this.shadow = new DropShadow(scene, this.track, HUD_LAYER.shadow)
    this.fill = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.base)
    this.icon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, HUD_ICON.energy))
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.icon)
    this.number = addScreenText(scene, HUD_FONT_KEY).setDepth(UI_DEPTH + HUD_LAYER.number)
    this.track.setInteractive().on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      askButtonSound(scene, SOUND.tap)
      this.showNumber()
    })
    this.blink = scene.time.addEvent({
      delay: ENERGY_BAR.blinkMs,
      loop: true,
      callback: () => {
        this.blinkOn = !this.blinkOn
        if (this.isLow) this.draw()
        else if (this.numberUntil > 0 && this.scene.time.now >= this.numberUntil) this.hideNumber()
      },
    })
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.blink.remove())
  }

  get width(): number {
    return this.track.width
  }

  get height(): number {
    return this.track.height
  }

  owns(gameObject: Phaser.GameObjects.GameObject): boolean {
    return gameObject === this.track
  }

  /** Places the slot by its top left. */
  setTopLeft(left: number, top: number): void {
    this.left = Math.round(left)
    this.top = Math.round(top)
    this.track.setPosition(this.left, this.top)
    this.shadow.follow()
    this.icon.setPosition(this.left + ENERGY_BAR.iconX, this.top + Math.round(this.track.height / 2))
    this.draw()
  }

  /** The energy now (whole units) and its max; redraws only on a change. */
  set(energy: number, max: number): void {
    if (energy === this.energy && max === this.max) return
    this.energy = energy
    this.max = max
    this.draw()
  }

  /** Energy was spent: the lightning swells. */
  pulse(): void {
    pulseFeel(this.scene, [this.icon])
  }

  /** The lightning's middle on the screen. */
  iconCentre(): { x: number; y: number } {
    return { x: this.icon.x, y: this.icon.y }
  }

  private get isLow(): boolean {
    return this.energy < this.max * LOW_ENERGY_SHARE
  }

  private showNumber(): void {
    this.numberUntil = this.scene.time.now + ENERGY_BAR.numberMs
    this.draw()
  }

  private hideNumber(): void {
    this.numberUntil = 0
    this.draw()
  }

  private draw(): void {
    const tones: Tones = this.isLow && this.blinkOn ? ENERGY_COLOURS.low : ENERGY_COLOURS.normal
    const innerLeft = this.left + ENERGY_BAR.insetLeft
    const innerTop = this.top + ENERGY_BAR.insetY
    const innerWidth = this.track.width - ENERGY_BAR.insetLeft - ENERGY_BAR.insetRight
    const innerHeight = this.track.height - ENERGY_BAR.insetY * 2
    const { count, full, partial } = energySegments(this.energy, this.max)
    const spans = segmentSpans(innerWidth, count, ENERGY_BAR.gap)
    this.fill.clear()
    spans.forEach((span, i) => {
      const width = i < full ? span.width : i === full ? Math.round(span.width * partial) : 0
      if (width > 0) this.segment(innerLeft + span.x, innerTop, width, innerHeight, tones)
    })
    this.number.setVisible(this.isLow || this.numberUntil > 0)
    if (this.number.visible) {
      this.number.setText(String(this.energy))
      const middle = innerLeft + innerWidth / 2
      this.number.setPosition(
        Math.round(middle - this.number.width / 2),
        Math.round(innerTop + innerHeight / 2 - this.number.height / 2),
      )
    }
  }

  /** One segment: a lit top row, the body, a shaded bottom row (light from above). */
  private segment(x: number, y: number, width: number, height: number, tones: Tones): void {
    this.fill.fillStyle(tones.body).fillRect(x, y, width, height)
    this.fill.fillStyle(tones.light).fillRect(x, y, width, 1)
    this.fill.fillStyle(tones.shade).fillRect(x, y + height - 1, width, 1)
  }
}
