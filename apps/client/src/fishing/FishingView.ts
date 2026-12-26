import { RING_TARGET, VANISH_FROM_RING, type Beat, type RhythmFight, type TapResult, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import { ICONS_KEY } from '../constants/entry'
import { BITE_CUE, BOBBER, CATCH_POP, FIGHT_VIEW, FISHING_TEXT } from '../constants/fishing'
import { StarReveal } from '../ui/StarReveal'
import { FEEL, STAR_REVEAL, UI_DEPTH } from '../constants/ui'
import type { ScreenPoint } from '../ui/kit/FlyingIcons'
import { PaperLabel } from '../ui/kit/PaperLabel'
import { addIcon, iconFrame } from '../ui/icons'
import { FishingLine } from './FishingLine'
import type { WaterFloat } from '../world/water/waterRings'

/** The words shown under the bar for each scored tap. */
const TAP_WORDS: Readonly<Partial<Record<TapResult, string>>> = {
  perfect: FISHING_TEXT.perfect,
  good: FISHING_TEXT.good,
  miss: FISHING_TEXT.miss,
  feint: FISHING_TEXT.feint,
}

/** A world point on the screen (screen-fixed UI coordinates). */
export type ToScreen = (world: Vec2) => ScreenPoint

/**
 * What fishing draws (see constants/fishing.ts). In the world: the line, the bobber and the
 * bite's splash rings. On the screen, where the eye already is: the "!" over the farmer on a bite, the fight's ring on
 * the bobber with the hook bar and the tap's word under it, and the landed fish popping up over the farmer. The tap burst
 * has its own Graphics so the last hit can finish as the fish rises.
 */
export class FishingView {
  private readonly line: FishingLine
  private readonly screen: Phaser.GameObjects.Graphics
  private readonly burst: Phaser.GameObjects.Graphics
  private readonly burstProgress = { t: 0 }
  private tappedBeat?: Beat
  private readonly word: PaperLabel
  private readonly mark: Phaser.GameObjects.Image
  private readonly stars: StarReveal
  private readonly escapeLabel: PaperLabel
  private readonly catchLabel: PaperLabel
  private readonly catchIcon: Phaser.GameObjects.Image
  private wordLeftMs = 0
  private readonly foot = { x: 0, y: 0 }
  private readonly bobber = { x: 0, y: 0 }

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly toScreen: ToScreen,
  ) {
    this.line = new FishingLine(scene)
    this.screen = scene.add.graphics().setScrollFactor(0).setDepth(UI_DEPTH)
    this.burst = scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 1)
    this.word = new PaperLabel(scene)
    this.mark = addIcon(scene, 0, 0, BITE_CUE.mark)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 1)
    this.stars = new StarReveal(scene)
    this.escapeLabel = new PaperLabel(scene)
    this.catchLabel = new PaperLabel(scene)
    this.catchIcon = scene.add
      .image(0, 0, ICONS_KEY)
      .setScrollFactor(0)
      .setDepth(UI_DEPTH + 3)
      .setVisible(false)
    this.hide()
  }

  get feedback() {
    return {
      escapeText: this.escapeLabel.shownText,
      leaping: this.escapeLabel.shownText !== null && this.catchIcon.visible,
      stars: this.stars.shown,
    }
  }

  /** The text under the landed fish while it shows, or null (scripted checks). */
  get catchText(): string | null {
    return this.catchLabel.shownText
  }

  /** Line from the farmer's hand (world px of their foot) to the bobber (world px). */
  placeLine(footX: number, footY: number, bobberX: number, bobberY: number): void {
    this.foot.x = footX
    this.foot.y = footY
    this.bobber.x = bobberX
    this.bobber.y = bobberY
    this.line.place({ x: footX, y: footY - BOBBER.handLiftPx }, this.bobber)
  }

  /** The line now leaves this point (world px): the rod's tip as the farmer moves it. */
  moveHand(x: number, y: number): void {
    this.line.moveHand(x, y)
  }

  /** The float while it lies on the water (world px): the water rests and rings round it. */
  get float(): WaterFloat | undefined {
    return this.line.float
  }

  /** No line yet: the rod is still throwing it. */
  clearLine(): void {
    this.line.clear()
  }

  showBiteMark(shown: boolean): void {
    this.mark.setVisible(shown)
  }

  /**
   * The line in the water, as FishingLine draws it, with the "!" over the farmer once the fish has been biting for
   * `biteAgeMs`.
   */
  drawLine(timeMs: number, bite: number, biteAgeMs: number | null, strainAge?: number): void {
    this.line.draw(timeMs, bite, biteAgeMs, strainAge)
    if (biteAgeMs !== null) this.placeBiteMark(biteAgeMs)
  }

  /** Animate from the bite clock itself so a delayed frame never restarts the pop or outlives the cue. */
  private placeBiteMark(ageMs: number): void {
    const { markLiftPx, popMs, popScale, popLiftPx } = BITE_CUE
    const at = this.toScreen({ x: this.foot.x, y: this.foot.y - markLiftPx })
    const pop = Math.max(0, 1 - ageMs / popMs) ** 2
    this.mark.setPosition(Math.round(at.x), Math.round(at.y - pop * popLiftPx)).setScale(1 + pop * (popScale - 1))
  }

  /** The fight at a time: the ring of the current beat on the bobber, its target circle and the hook bar under it. */
  drawFight(fight: RhythmFight, timeMs: number, deltaMs: number): void {
    const g = this.screen.clear()
    const { cx, cy } = this.fightCentre()
    const { ringRadius, colours, bar } = FIGHT_VIEW

    g.lineStyle(FIGHT_VIEW.targetWidth, colours.target, FIGHT_VIEW.targetAlpha)
    g.strokeCircle(cx, cy, Math.round(RING_TARGET * ringRadius))
    const ring = fight.ringAt(timeMs)
    if (ring !== null && fight.beat !== this.tappedBeat) {
      const alpha = fight.beat.vanish && ring < VANISH_FROM_RING ? FIGHT_VIEW.vanishAlpha : 1
      const radius = Math.max(1, Math.round(ring * ringRadius))
      if (fight.beat.feint) this.drawFeint(cx, cy, radius)
      else g.lineStyle(FIGHT_VIEW.ringWidth, colours.ring, alpha).strokeCircle(cx, cy, radius)
    }

    const left = cx - bar.width / 2
    const top = this.barTop(cy)
    g.fillStyle(colours.barBack).fillRect(
      left - bar.border,
      top - bar.border,
      bar.width + bar.border * 2,
      bar.height + bar.border * 2,
    )
    g.fillStyle(fight.hook < FIGHT_VIEW.lowBar ? colours.barLow : colours.bar)
    g.fillRect(left, top, Math.round(bar.width * Math.max(0, fight.hook)), bar.height)

    if (this.wordLeftMs > 0) {
      this.wordLeftMs -= deltaMs
      if (this.wordLeftMs <= 0) this.word.hide()
    }
  }

  /** Retire the shrinking ring on contact, leaving the next beat free to start on time. */
  showTap(result: TapResult, beat: Beat): void {
    const text = TAP_WORDS[result]
    if (!text) return
    const { cx, cy } = this.fightCentre()
    this.tappedBeat = beat
    const { bar, burst } = FIGHT_VIEW
    const progress = this.burstProgress
    this.scene.tweens.killTweensOf(progress)
    progress.t = 0
    this.drawBurst(cx, cy, result, 0)
    this.scene.tweens.add({
      targets: progress,
      t: 1,
      duration: burst.ms,
      onUpdate: () => this.drawBurst(cx, cy, result, progress.t),
      onComplete: () => this.burst.clear(),
    })
    this.word.showAt(text, cx, this.barTop(cy) + bar.height + bar.border + FIGHT_VIEW.wordGap)
    this.wordLeftMs = FIGHT_VIEW.wordMs
  }

  private drawBurst(cx: number, cy: number, result: TapResult, t: number): void {
    const { burst, ringRadius } = FIGHT_VIEW
    const { pixel: p, green, glint, outline, miss } = burst
    const g = this.burst.clear()
    const radius = Math.round(RING_TARGET * ringRadius)
    const hit = result === 'perfect' || result === 'good'
    const alpha = Math.min(1, (1 - t) * 2.5)
    g.lineStyle(6 * p, hit ? outline : FIGHT_VIEW.colours.barBack, alpha).strokeCircle(cx, cy, radius)
    g.lineStyle(4 * p, hit ? green : miss, alpha).strokeCircle(cx, cy, radius)
    if (hit) g.lineStyle(p, burst.highlight, alpha).strokeCircle(cx, cy, radius - p)
    if (!hit) {
      g.fillStyle(miss, alpha)
      for (let i = -4; i <= 4; i++) {
        g.fillRect(cx + (i - 1) * p, cy + (i - 1) * p, 3 * p, 3 * p)
        g.fillRect(cx + (i - 1) * p, cy - (i + 1) * p, 3 * p, 3 * p)
      }
      return
    }

    const perfect = result === 'perfect'
    const count = perfect ? burst.perfectCount : burst.goodCount
    const travel = perfect ? burst.perfectTravel : burst.goodTravel
    const distance = burst.start + travel * (1 - (1 - t) ** 3)
    for (let i = 0; i < count; i++) {
      const angle = (i * 2 * Math.PI) / count
      const x = cx + Math.round(Math.cos(angle) * distance)
      const y = cy + Math.round(Math.sin(angle) * distance)
      g.fillStyle(outline, alpha).fillRect(x - 2 * p, y - p, 4 * p, 3 * p)
      g.fillStyle(green, alpha).fillRect(x - 2 * p, y - 2 * p, 4 * p, 3 * p)
      g.fillStyle(burst.highlight, alpha).fillRect(x - p, y - 2 * p, 2 * p, p)
      if (perfect && i % 3 === 0) {
        g.fillStyle(glint, alpha)
        g.fillRect(x - p, y - 3 * p, 2 * p, 6 * p)
        g.fillRect(x - 3 * p, y - p, 6 * p, 2 * p)
      }
    }
  }

  /** A fought escape stays at the float and never flies into the bag. */
  leap(iconId: string, label: string, splash: () => void, done: () => void): void {
    const { cx, cy } = this.fightCentre()
    const icon = this.catchIcon.setFrame(iconFrame(this.scene, iconId)).setPosition(cx, cy).setScale(1).setVisible(true)
    this.escapeLabel.showAt(label, cx, Math.max(0, cy - CATCH_POP.leapHeight - FEEL.toastHeight - CATCH_POP.starLift))
    const arc = { t: 0 }
    this.scene.tweens.add({
      targets: arc,
      t: 1,
      duration: CATCH_POP.leapMs,
      onUpdate: () => {
        const t = arc.t
        icon.setPosition(
          cx + Math.round(CATCH_POP.leapWidth * t),
          cy - Math.round(4 * t * (1 - t) * CATCH_POP.leapHeight),
        )
      },
      onComplete: () => {
        icon.setVisible(false)
        splash()
        this.scene.tweens.add({
          targets: { ms: 0 },
          ms: BITE_CUE.ringPeriodMs,
          duration: BITE_CUE.ringPeriodMs,
          onUpdate: (_tween, target) => this.line.drawSplashOnly(target.ms),
          onComplete: () => this.hideLine(),
        })
        this.scene.time.delayedCall(CATCH_POP.holdMs, () => {
          this.escapeLabel.hide()
          done()
        })
      },
    })
  }

  /**
   * The landed fish rises from the bobber to just over the farmer's hat, held up and bigger, with its name and size above it; after a moment
   * it hides and `done` gets where it was (screen px) so it can fly on to the bag from there.
   */
  popCatch(
    iconId: string,
    label: string,
    done: (from: ScreenPoint) => void,
    quality: number,
    onStar: (i: number) => void,
  ): void {
    const from = this.toScreen(this.bobber)
    const to = this.toScreen({ x: this.foot.x, y: this.foot.y - CATCH_POP.liftPx })
    const icon = this.catchIcon.setFrame(iconFrame(this.scene, iconId)).setPosition(from.x, from.y)
    icon.setScale(1).setVisible(true)
    this.scene.tweens.killTweensOf(icon)
    this.scene.tweens.add({
      targets: icon,
      x: Math.round(to.x),
      y: Math.round(to.y),
      scale: CATCH_POP.scale,
      duration: CATCH_POP.riseMs,
      ease: 'Back.easeOut',
      onComplete: () => {
        const starY = to.y - CATCH_POP.starLift
        const above = this.toScreen({ x: this.foot.x, y: this.foot.y - CATCH_POP.labelLiftPx })
        const top = quality ? starY - STAR_REVEAL.rise - CATCH_POP.captionGap - FEEL.toastHeight : above.y
        this.catchLabel.showAt(label, above.x, Math.max(0, top))
        if (quality) this.stars.reveal(quality, { x: to.x, y: starY }, onStar)
      },
    })
    const hold = quality
      ? (quality - 1) * STAR_REVEAL.everyMs + STAR_REVEAL.popMs + STAR_REVEAL.holdMs + STAR_REVEAL.leaveMs
      : CATCH_POP.holdMs
    this.scene.time.delayedCall(CATCH_POP.riseMs + hold, () => {
      icon.setVisible(false)
      this.catchLabel.hide()
      done(to)
    })
  }

  hideLine(): void {
    this.line.clear()
    this.showBiteMark(false)
  }

  showFight(shown: boolean): void {
    this.screen.setVisible(shown)
    if (!shown) {
      this.tappedBeat = undefined
      this.screen.clear()
      this.word.hide()
    }
  }

  hide(): void {
    this.hideLine()
    this.showFight(false)
  }

  private fightCentre(): { cx: number; cy: number } {
    const at = this.toScreen(this.bobber)
    return { cx: Math.round(at.x), cy: Math.round(at.y) }
  }

  private barTop(cy: number): number {
    return cy + FIGHT_VIEW.ringRadius + FIGHT_VIEW.bar.gap
  }

  /** A cream dash stays readable even when the red ring crosses dark water or grass. */
  private drawFeint(cx: number, cy: number, radius: number): void {
    const { colours, ringWidth, targetWidth } = FIGHT_VIEW
    const g = this.screen
    g.lineStyle(ringWidth + 2 * targetWidth, colours.barBack).strokeCircle(cx, cy, radius)
    g.lineStyle(ringWidth, colours.feint).strokeCircle(cx, cy, radius)
    g.fillStyle(colours.barBack).fillCircle(cx, cy, 4 * ringWidth)
    g.fillStyle(colours.feint).fillCircle(cx, cy, 4 * ringWidth - targetWidth)
    g.fillStyle(colours.ring).fillRect(cx - 2 * ringWidth, cy - targetWidth, 4 * ringWidth, ringWidth)
  }
}
