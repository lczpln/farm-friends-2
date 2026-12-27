import Phaser from 'phaser'
import { BUTTON_FONT_KEY, HUD_FONT_KEY, ICONS_KEY } from '../../constants/entry'
import { FLOAT_LABEL, LABEL_FLIGHT, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { addScreenText } from '../paperSlice'
import type { ScreenPoint } from './FlyingIcons'
import { LabelFlight, type FlightTiming } from './LabelFlight'

interface Label {
  text: Phaser.GameObjects.BitmapText
  icon: Phaser.GameObjects.Image
  hasIcon: boolean
  /** A short tag after the text in the bigger button face ("x2"), when given. */
  tag: Phaser.GameObjects.BitmapText
  hasTag: boolean
  /** The tag's size at rest (it pops in from bigger). */
  tagSize: { width: number; height: number }
  /** The label's middle, where it is drawn from. */
  x: number
  y: number
}

/** How a label that flies into the HUD looks and when it leaves. */
export interface LabelLook extends FlightTiming {
  icon?: string
  /** A bigger word after the text, in its own colour (what the rested bonus adds: "x2"). */
  tag?: { text: string; tint: number }
}

/** A label with its text in place and its tag at its size. */
const STILL = { tagScale: 1, recoil: 0 }

/**
 * Small outlined numbers over the world that answer an action ("-2" beside the energy icon, "+12 XP"): they rise a
 * little and fade, or rise, hold and fly into the top bar. Drawn in the HUD font (light with a dark outline, readable
 * on any ground), from a pool, on whole pixels.
 */
export class FloatingLabels {
  private readonly pool: Label[] = []
  private readonly live = new Set<Label>()
  /** Labels on their way into the HUD: a newer one asks those still in its place for room. */
  private readonly flights = new Set<LabelFlight>()

  constructor(private readonly scene: Phaser.Scene) {}

  /** The texts on show now, each with its tag once that is there ("+73 XP x2"; scripted checks). */
  shownTexts(): string[] {
    return [...this.live].map(({ text, tag }) => (tag.visible ? `${text.text} ${tag.text}` : text.text))
  }

  /** A label rises from `at` (its middle) and is cut at the end; a notice may stay up longer. */
  rise(
    message: string,
    at: ScreenPoint,
    iconId?: string,
    durationMs: number = FLOAT_LABEL.riseMs,
    tint?: number,
  ): void {
    const label = this.show(message, at, iconId)
    if (tint !== undefined) label.text.setTint(tint)
    // Whole inside the screen, wherever the farmer it speaks of stands.
    const reach = this.widthOf(label) / 2 + FLOAT_LABEL.edge
    const x = Math.max(reach, Math.min(this.scene.scale.width - reach, at.x))
    this.place(label, x, at.y)
    const motion = { t: 0 }
    this.scene.tweens.add({
      targets: motion,
      t: 1,
      duration: durationMs,
      ease: 'Quad.easeOut',
      onUpdate: () => {
        this.place(label, x, at.y - FLOAT_LABEL.rise * motion.t)
        const fadeFrom = 1 - FLOAT_LABEL.cutMs / durationMs
        const fade = (motion.t - fadeFrom) / (1 - fadeFrom)
        this.setAlpha(label, 1 - Phaser.Math.Clamp(fade, 0, 1))
      },
      onComplete: () => this.release(label),
    })
  }

  /**
   * A label rises from `at`, rests, then flies in an arc to `to` and runs `on.land` there. Labels still resting where
   * it rises are pushed up a row and leave.
   */
  riseThenFly(
    message: string,
    at: ScreenPoint,
    to: () => ScreenPoint,
    look: LabelLook,
    on: { land: () => void; tag?: () => void },
  ): LabelFlight {
    const label = this.show(message, at, look.icon, look.tag)
    const width = this.widthOf(label)
    this.makeRoom(at, width)
    const flight: LabelFlight = new LabelFlight(
      this.scene,
      {
        width,
        place: (x, y, motion) => this.place(label, x, y, motion),
        release: () => {
          this.release(label)
          this.flights.delete(flight)
        },
      },
      at,
      to,
      look,
      on,
    )
    this.flights.add(flight)
    return flight
  }

  /** A new label rises at `at`: those still there go up, each to a row of its own over the one below it. */
  private makeRoom(at: ScreenPoint, width: number): void {
    let floor = at.y - FLOAT_LABEL.rise
    const lowestFirst = [...this.flights].sort((a, b) => b.y - a.y)
    for (const flight of lowestFirst) {
      const beside = Math.abs(flight.x - at.x) >= (flight.width + width) / 2
      if (beside || Math.abs(flight.y - floor) >= LABEL_FLIGHT.row) continue
      floor -= LABEL_FLIGHT.row
      flight.makeRoom(flight.y - floor)
    }
  }

  /** A label is still on its way into the HUD (the next one comes in a row with it). */
  get busy(): boolean {
    return this.flights.size > 0
  }

  private show(message: string, at: ScreenPoint, iconId?: string, tag?: { text: string; tint: number }): Label {
    const label = this.take()
    label.text.setText(message).clearTint().setVisible(true)
    label.hasTag = tag !== undefined
    if (tag) {
      label.tag.setText(tag.text).setTint(tag.tint).setScale(1)
      label.tagSize = { width: label.tag.width, height: label.tag.height }
    }
    label.tag.setVisible(label.hasTag)
    label.hasIcon = iconId !== undefined
    if (iconId) label.icon.setFrame(iconFrame(this.scene, iconId))
    label.icon.setVisible(label.hasIcon)
    this.setAlpha(label, 1)
    this.place(label, at.x, at.y)
    this.live.add(label)
    return label
  }

  private widthOf(label: Label): number {
    const iconWidth = label.hasIcon ? label.icon.width + FLOAT_LABEL.iconGap : 0
    const tagWidth = label.hasTag ? FLOAT_LABEL.tagGap + label.tagSize.width : 0
    return iconWidth + label.text.width + tagWidth
  }

  /** Lays the label's icon, text and tag side by side, centred on (x, y), on whole pixels. */
  private place(label: Label, x: number, y: number, look = STILL): void {
    label.x = x
    label.y = y
    const iconWidth = label.hasIcon ? label.icon.width + FLOAT_LABEL.iconGap : 0
    const left = Math.round(x - this.widthOf(label) / 2)
    label.icon.setPosition(left, Math.round(y - label.icon.height / 2))
    label.text.setPosition(left + iconWidth - look.recoil, Math.round(y - label.text.height / 2))
    if (!label.hasTag) return
    // The tag pops away from the text, never over it.
    label.tag
      .setVisible(look.tagScale > 0)
      .setScale(look.tagScale)
      .setPosition(
        left + iconWidth + label.text.width + FLOAT_LABEL.tagGap,
        Math.round(y - (label.tagSize.height * look.tagScale) / 2),
      )
  }

  private setAlpha(label: Label, alpha: number): void {
    label.text.setAlpha(alpha)
    label.icon.setAlpha(alpha)
    label.tag.setAlpha(alpha)
  }

  private release(label: Label): void {
    label.text.setVisible(false)
    label.icon.setVisible(false)
    label.tag.setVisible(false)
    this.live.delete(label)
    this.pool.push(label)
  }

  private take(): Label {
    const free = this.pool.pop()
    if (free) return free
    const text = addScreenText(this.scene, HUD_FONT_KEY).setDepth(UI_DEPTH + FLOAT_LABEL.layer)
    const icon = this.scene.add
      .image(0, 0, ICONS_KEY)
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + FLOAT_LABEL.layer)
    const tag = addScreenText(this.scene, BUTTON_FONT_KEY).setDepth(UI_DEPTH + FLOAT_LABEL.layer)
    return { text, icon, hasIcon: false, tag, hasTag: false, tagSize: { width: 0, height: 0 }, x: 0, y: 0 }
  }
}
