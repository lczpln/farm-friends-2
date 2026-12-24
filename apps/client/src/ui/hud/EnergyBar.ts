import Phaser from 'phaser'
import { LOW_ENERGY_SHARE } from '@ff2/shared'
import { HUD_FONT_KEY, ICONS_KEY } from '../../constants/entry'
import { HUD_SCENE } from '../../constants/entryArt'
import { ENERGY_BAR, ENERGY_COLOURS, ENERGY_REFUSED, HUD_ICON, HUD_LAYER } from '../../constants/hud'
import { UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { pulseFeel, shakeFeel } from '../kit/feel'
import { fillSegment } from '../kit/segments'
import { addScreenText } from '../paperSlice'
import { DropShadow } from './DropShadow'
import { energySegments, segmentSpans } from './hudMath'
import { NoEnergyNote } from './NoEnergyNote'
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
  private readonly flash: Phaser.GameObjects.Rectangle
  private readonly icon: Phaser.GameObjects.Image
  private readonly number: Phaser.GameObjects.BitmapText
  private readonly note: NoEnergyNote
  private energy = 0
  private max = 1
  private left = 0
  private top = 0
  private blinkOn = false
  private numberUntil = 0
  private readonly blink: Phaser.Time.TimerEvent
  private shakeTween?: Phaser.Tweens.Tween
  private greyTimer?: Phaser.Time.TimerEvent
  private greyTween?: Phaser.Tweens.Tween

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
    this.flash = scene.add
      .rectangle(0, 0, 1, 1, ENERGY_REFUSED.flashColour, 0)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.base)
    this.icon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, HUD_ICON.energy))
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + HUD_LAYER.icon)
    this.number = addScreenText(scene, HUD_FONT_KEY).setDepth(UI_DEPTH + HUD_LAYER.number)
    this.note = new NoEnergyNote(scene)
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
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.blink.remove()
      this.greyTimer?.remove()
    })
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
    this.placeAtRest()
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

  /** An action was refused for lack of energy: shake the bar, flash red, pop/grey the lightning, show the note (#293). */
  refused(): void {
    this.shakeTween?.stop()
    this.placeAtRest()
    const targets = [this.track, this.fill, this.flash, this.icon, this.number]
    this.shakeTween = shakeFeel(this.scene, targets, ENERGY_REFUSED.shake, () => {
      this.placeAtRest()
      this.shakeTween = undefined
    })
    this.shakeTween.on(Phaser.Tweens.Events.TWEEN_UPDATE, () => this.shadow.follow())

    // Slot red flash fading back out.
    this.scene.tweens.killTweensOf(this.flash)
    this.flash.setAlpha(ENERGY_REFUSED.flashAlpha)
    this.scene.tweens.add({
      targets: this.flash,
      alpha: 0,
      duration: ENERGY_REFUSED.flashMs,
      ease: 'Quad.easeOut',
    })

    // Lightning scale pop and temporary grey tint.
    this.scene.tweens.killTweensOf(this.icon)
    this.icon.setScale(1)
    this.scene.tweens.add({
      targets: this.icon,
      scale: ENERGY_REFUSED.iconPopScale,
      duration: ENERGY_REFUSED.iconPopMs / 2,
      yoyo: true,
      ease: 'Quad.easeOut',
    })
    this.greyTimer?.remove()
    this.greyTween?.stop()
    this.icon.setTint(ENERGY_REFUSED.iconGreyColour)
    const fromColour = Phaser.Display.Color.IntegerToColor(ENERGY_REFUSED.iconGreyColour)
    const toColour = Phaser.Display.Color.IntegerToColor(0xffffff)
    this.greyTimer = this.scene.time.delayedCall(ENERGY_REFUSED.iconGreyHoldMs, () => {
      this.greyTimer = undefined
      const blend = { t: 0 }
      this.greyTween = this.scene.tweens.add({
        targets: blend,
        t: 100,
        duration: ENERGY_REFUSED.iconGreyFadeMs,
        ease: 'Quad.easeOut',
        onUpdate: () => {
          const c = Phaser.Display.Color.Interpolate.ColorWithColor(fromColour, toColour, 100, blend.t)
          this.icon.setTint(Phaser.Display.Color.GetColor(c.r, c.g, c.b))
        },
        onComplete: () => {
          this.icon.clearTint()
          this.greyTween = undefined
        },
      })
    })

    this.note.show(this.left + ENERGY_BAR.iconX, this.top + this.track.height + ENERGY_REFUSED.note.gapBelowBar)
  }

  /** The lightning's middle on the screen. */
  iconCentre(): { x: number; y: number } {
    return { x: this.icon.x, y: this.icon.y }
  }

  private placeAtRest(): void {
    this.track.setPosition(this.left, this.top)
    this.shadow.follow()
    this.fill.setPosition(0, 0)
    const innerWidth = this.track.width - ENERGY_BAR.insetLeft - ENERGY_BAR.insetRight
    const innerHeight = this.track.height - ENERGY_BAR.insetY * 2
    this.flash
      .setPosition(this.left + ENERGY_BAR.insetLeft, this.top + ENERGY_BAR.insetY)
      .setSize(innerWidth, innerHeight)
    this.icon.setPosition(this.left + ENERGY_BAR.iconX, this.top + Math.round(this.track.height / 2))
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
    const { count, full, partial, lastShare } = energySegments(this.energy, this.max)
    const spans = segmentSpans(innerWidth, count, ENERGY_BAR.gap, lastShare)
    this.fill.clear()
    spans.forEach((span, i) => {
      const width = i < full ? span.width : i === full ? Math.round(span.width * partial) : 0
      if (width > 0) fillSegment(this.fill, innerLeft + span.x, innerTop, width, innerHeight, tones)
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
}
