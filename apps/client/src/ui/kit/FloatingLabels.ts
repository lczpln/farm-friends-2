import Phaser from 'phaser'
import { BUTTON_FONT_KEY, HUD_FONT_KEY, ICONS_KEY } from '../../constants/entry'
import { FEEL, FLOAT_LABEL, UI_DEPTH } from '../../constants/ui'
import { iconFrame } from '../icons'
import { addScreenText } from '../paperSlice'
import type { ScreenPoint } from './FlyingIcons'

interface Label {
  text: Phaser.GameObjects.BitmapText
  icon: Phaser.GameObjects.Image
  hasIcon: boolean
  /** A short tag after the text in the bigger button face ("x2"), when given. */
  tag: Phaser.GameObjects.BitmapText
  hasTag: boolean
  /** The label's middle, where it is drawn from. */
  x: number
  y: number
}

/**
 * Small outlined numbers over the world that answer an action ("-2" beside the energy icon, "+12 XP"): they rise a
 * little and fade, or rise, hold and fly into the top bar. Drawn in the HUD font (light with a dark outline, readable
 * on any ground), from a pool, on whole pixels.
 */
export class FloatingLabels {
  private readonly pool: Label[] = []
  private readonly live = new Set<Label>()

  constructor(private readonly scene: Phaser.Scene) {}

  /** The texts on show now (scripted checks). */
  shownTexts(): string[] {
    return [...this.live].map((label) => label.text.text)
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
    const motion = { t: 0 }
    this.scene.tweens.add({
      targets: motion,
      t: 1,
      duration: durationMs,
      ease: 'Quad.easeOut',
      onUpdate: () => {
        this.place(label, at.x, at.y - FLOAT_LABEL.rise * motion.t)
        const fadeFrom = 1 - FLOAT_LABEL.cutMs / durationMs
        const fade = (motion.t - fadeFrom) / (1 - fadeFrom)
        this.setAlpha(label, 1 - Phaser.Math.Clamp(fade, 0, 1))
      },
      onComplete: () => this.release(label),
    })
  }

  /**
   * A label rises from `at`, holds for `holdMs`, then flies in an arc to `to` and runs `onLand` there; drawn in
   * `tint` and followed by a bigger `tag` when given (a rested harvest's lime "x2").
   */
  riseThenFly(
    message: string,
    at: ScreenPoint,
    to: () => ScreenPoint,
    timing: { holdMs: number; flyMs: number; tint?: number; tag?: { text: string; tint: number } },
    onLand: () => void = () => {},
  ): void {
    const label = this.show(message, at, undefined, timing.tag)
    if (timing.tint !== undefined) label.text.setTint(timing.tint)
    const top = { x: at.x, y: at.y - FLOAT_LABEL.rise }
    const motion = { rise: 0, fly: 0 }
    this.scene.tweens.chain({
      targets: motion,
      tweens: [
        {
          rise: 1,
          duration: FLOAT_LABEL.riseMs / 2,
          ease: 'Quad.easeOut',
          onUpdate: () => this.place(label, at.x, at.y - FLOAT_LABEL.rise * motion.rise),
        },
        {
          fly: 1,
          delay: timing.holdMs,
          duration: timing.flyMs,
          ease: 'Sine.easeIn',
          onUpdate: () => {
            const end = to()
            const lift = Math.sin(motion.fly * Math.PI) * FEEL.flyArc
            this.place(
              label,
              Phaser.Math.Linear(top.x, end.x, motion.fly),
              Phaser.Math.Linear(top.y, end.y, motion.fly) - lift,
            )
          },
          onComplete: () => {
            this.release(label)
            onLand()
          },
        },
      ],
    })
  }

  /** Labels on show now (scripted checks). */
  shown(): string[] {
    return [...this.live].map((label) => (label.hasTag ? `${label.text.text} ${label.tag.text}` : label.text.text))
  }

  private show(message: string, at: ScreenPoint, iconId?: string, tag?: { text: string; tint: number }): Label {
    const label = this.take()
    label.text.setText(message).clearTint().setVisible(true)
    label.hasTag = tag !== undefined
    if (tag) label.tag.setText(tag.text).setTint(tag.tint)
    label.tag.setVisible(label.hasTag)
    label.hasIcon = iconId !== undefined
    if (iconId) label.icon.setFrame(iconFrame(this.scene, iconId))
    label.icon.setVisible(label.hasIcon)
    this.setAlpha(label, 1)
    this.place(label, at.x, at.y)
    this.live.add(label)
    return label
  }

  /** Lays the label's icon, text and tag side by side, centred on (x, y), on whole pixels. */
  private place(label: Label, x: number, y: number): void {
    label.x = x
    label.y = y
    const iconWidth = label.hasIcon ? label.icon.width + FLOAT_LABEL.iconGap : 0
    const tagWidth = label.hasTag ? FLOAT_LABEL.tagGap + label.tag.width : 0
    const left = Math.round(x - (iconWidth + label.text.width + tagWidth) / 2)
    label.icon.setPosition(left, Math.round(y - label.icon.height / 2))
    label.text.setPosition(left + iconWidth, Math.round(y - label.text.height / 2))
    label.tag.setPosition(
      left + iconWidth + label.text.width + FLOAT_LABEL.tagGap,
      Math.round(y - label.tag.height / 2),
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
    return { text, icon, hasIcon: false, tag, hasTag: false, x: 0, y: 0 }
  }
}
