import { fishItemId, fishOf, type LineEnd, type Vec2 } from '@ff2/shared'
import Phaser from 'phaser'
import { ICONS_KEY } from '../constants/entry'
import { BITE_CUE, CATCH_POP, FISHING_TEXT, OTHERS_FISHING } from '../constants/fishing'
import { FEEL, UI_DEPTH } from '../constants/ui'
import { touches, type Box } from '../names/nameBox'
import { iconFrame } from '../ui/icons'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import { PaperLabel } from '../ui/kit/PaperLabel'
import { FishingLine } from './FishingLine'

const rise = Phaser.Math.Easing.Back.Out

/**
 * How somebody else's line came in: the fish rises from the water to over their hat with its name and size, or leaps
 * and falls back in. It is placed every frame, as this player's view may move meanwhile.
 */
export class OthersCatch {
  private readonly icon: Phaser.GameObjects.Image
  private readonly label: PaperLabel
  private readonly rings: FishingLine
  private readonly startedAt: number
  /** Its name and size, once it is held up; undefined for a fish that got away. */
  private readonly words: string | undefined
  /** What the held fish and its words cover (screen px), apart from each other. */
  covers: readonly Box[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    { fishId, sizeCm }: LineEnd,
    /** Where the float lay (world px). */
    private readonly float: Vec2,
    private readonly toScreen: (world: ScreenPoint) => ScreenPoint,
  ) {
    const fish = fishOf(fishId)!
    this.startedAt = scene.time.now
    this.words = sizeCm === undefined ? undefined : FISHING_TEXT.caught(fish.name, sizeCm)
    this.icon = scene.add
      .image(0, 0, ICONS_KEY, iconFrame(scene, fishItemId(fish)))
      .setScrollFactor(0)
      .setDepth(UI_DEPTH)
      .setVisible(false)
    this.label = new PaperLabel(scene, UI_DEPTH)
    this.rings = new FishingLine(scene)
    this.rings.place(float, float)
  }

  /** The words over the catcher's head now. */
  get text(): string | null {
    return this.label.shownText
  }

  /**
   * Draws it for this frame, over an angler standing at `foot` (world px), its words clear of what other catches
   * already cover (`taken`, screen px); false once it is over.
   */
  update(foot: ScreenPoint, time: number, taken: readonly Box[]): boolean {
    const age = time - this.startedAt
    return this.words === undefined ? this.leap(age) : this.holdUp(this.words, foot, age, taken)
  }

  destroy(): void {
    this.icon.destroy()
    this.label.destroy()
    this.rings.destroy()
  }

  private holdUp(words: string, foot: ScreenPoint, age: number, taken: readonly Box[]): boolean {
    const { riseMs, liftPx, labelLiftPx, scale } = CATCH_POP
    const { showMs, shrinkMs, shrinkTo } = OTHERS_FISHING
    if (age >= showMs + shrinkMs) return false
    if (age < BITE_CUE.ringPeriodMs) this.rings.drawSplashOnly(age)
    else this.rings.clear()
    const from = this.toScreen(this.float)
    const over = this.toScreen({ x: foot.x, y: foot.y - liftPx })
    const risen = rise(Math.min(1, age / riseMs))
    const leaving = Phaser.Math.Clamp((age - showMs) / shrinkMs, 0, 1)
    const size = (1 + (scale - 1) * risen) * (1 - (1 - shrinkTo) * leaving)
    this.icon
      .setPosition(
        Math.round(Phaser.Math.Linear(from.x, over.x, risen)),
        Math.round(Phaser.Math.Linear(from.y, over.y, risen)),
      )
      .setScale(size)
      .setVisible(leaving < 1)
    if (age >= riseMs && leaving === 0) {
      const above = this.toScreen({ x: foot.x, y: foot.y - labelLiftPx })
      this.showClear(words, above, taken)
    } else if (leaving > 0) this.label.shrinkAway(shrinkMs, shrinkTo)
    const { x, y, displayWidth, displayHeight } = this.icon
    const fish = {
      left: x - displayWidth / 2,
      right: x + displayWidth / 2,
      top: y - displayHeight / 2,
      bottom: y + displayHeight / 2,
    }
    this.covers = this.label.box ? [fish, this.label.box] : [fish]
    return true
  }

  /** The words over the fish, higher where another catch is in the way. */
  private showClear(words: string, at: ScreenPoint, taken: readonly Box[]): void {
    this.label.showAt(words, at.x, at.y)
    for (const other of [...taken].sort((a, b) => b.top - a.top)) {
      if (!touches(this.label.box!, other)) continue
      this.label.showAt(words, at.x, other.top - FEEL.toastHeight - OTHERS_FISHING.labelGap)
    }
  }

  private leap(age: number): boolean {
    const { leapMs, leapWidth } = CATCH_POP
    const t = age / leapMs
    if (t >= 1) {
      this.icon.setVisible(false)
      this.rings.drawSplashOnly(age - leapMs)
      return age < leapMs + BITE_CUE.ringPeriodMs
    }
    const at = this.toScreen(this.float)
    this.icon
      .setPosition(at.x + Math.round(leapWidth * t), at.y - Math.round(4 * t * (1 - t) * OTHERS_FISHING.leapHeight))
      .setVisible(true)
    return true
  }
}
