import { RING_TARGET, VANISH_FROM_RING, type Beat, type RhythmFight, type TapResult } from '@ff2/shared'
import type Phaser from 'phaser'
import { BOBBER, FIGHT_VIEW, FISHING_TEXT } from '../constants/fishing'
import { DEPTH } from '../constants/depth'
import { FEEL, LABEL_FONT_KEY, UI_DEPTH } from '../constants/ui'
import { addPaperSlice, addScreenText } from '../ui/paperSlice'

/** The words shown under the ring for each scored tap. */
const TAP_WORDS: Readonly<Partial<Record<TapResult, string>>> = {
  perfect: FISHING_TEXT.perfect,
  good: FISHING_TEXT.good,
  miss: FISHING_TEXT.miss,
  feint: FISHING_TEXT.feint,
}

/**
 * What fishing draws (PROVISIONAL, in code; see constants/fishing.ts): the line and the bobber in the world, and
 * during the fight the ring over the screen's middle with the hook bar above it. Two Graphics redrawn each frame
 * while shown; nothing is allocated per frame.
 */
export class FishingView {
  private readonly world: Phaser.GameObjects.Graphics
  private readonly screen: Phaser.GameObjects.Graphics
  private readonly wordPaper: Phaser.GameObjects.NineSlice
  private readonly word: Phaser.GameObjects.BitmapText
  private wordLeftMs = 0
  private readonly hand = { x: 0, y: 0 }
  private readonly bobber = { x: 0, y: 0 }

  constructor(private readonly scene: Phaser.Scene) {
    // The bobber lies on the water, under everyone standing.
    this.world = scene.add.graphics().setDepth(DEPTH.groundMarkers)
    this.screen = scene.add.graphics().setScrollFactor(0).setDepth(UI_DEPTH)
    this.wordPaper = addPaperSlice(scene, FEEL.toastHeight, FEEL.toastHeight, UI_DEPTH + 1)
    this.word = addScreenText(scene, LABEL_FONT_KEY).setDepth(UI_DEPTH + 2)
    this.hide()
  }

  /** Line from the farmer's hand (world px of their foot) to the bobber (world px). */
  placeLine(footX: number, footY: number, bobberX: number, bobberY: number): void {
    this.hand.x = footX
    this.hand.y = footY - BOBBER.handLiftPx
    this.bobber.x = bobberX
    this.bobber.y = bobberY
  }

  /** The line in the water: floating (`bite` = 0) or pulled under by a bite (0-1). */
  drawLine(timeMs: number, bite: number): void {
    const g = this.world.clear()
    const bob = Math.round(Math.sin((timeMs / BOBBER.bobMs) * Math.PI * 2) * BOBBER.bobPx)
    const twitch = bite > 0 && Math.floor(timeMs / BOBBER.twitchMs) % 2 === 0 ? 1 : 0
    const x = Math.round(this.bobber.x)
    const y = Math.round(this.bobber.y + bob + bite * BOBBER.dipPx + twitch)
    g.lineStyle(1, BOBBER.colours.line, BOBBER.lineAlpha)
    g.lineBetween(this.hand.x, this.hand.y, x, y - BOBBER.radius)
    const r = BOBBER.radius
    g.fillStyle(BOBBER.colours.outline).fillCircle(x, y, r + 1)
    g.fillStyle(BOBBER.colours.bottom).fillCircle(x, y, r)
    if (bite < 1) g.fillStyle(BOBBER.colours.top).fillRect(x - r, y - r, r * 2, r)
  }

  /** The fight at a time: the ring of the current beat, the target circle and the hook bar. */
  drawFight(fight: RhythmFight, timeMs: number, deltaMs: number): void {
    const g = this.screen.clear()
    const cx = Math.round(this.scene.scale.width / 2)
    const cy = Math.round(this.scene.scale.height / 2 - FIGHT_VIEW.liftPx)
    const { ringRadius, colours } = FIGHT_VIEW

    g.lineStyle(FIGHT_VIEW.targetWidth, colours.target, FIGHT_VIEW.targetAlpha)
    g.strokeCircle(cx, cy, Math.round(RING_TARGET * ringRadius))
    const ring = fight.ringAt(timeMs)
    if (ring !== null) {
      const alpha = fight.beat.vanish && ring < VANISH_FROM_RING ? FIGHT_VIEW.vanishAlpha : 1
      g.lineStyle(FIGHT_VIEW.ringWidth, this.ringColour(fight.beat), alpha)
      g.strokeCircle(cx, cy, Math.max(1, Math.round(ring * ringRadius)))
    }

    const { bar } = FIGHT_VIEW
    const left = cx - bar.width / 2
    const top = cy - ringRadius - bar.gap - bar.height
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
      if (this.wordLeftMs <= 0) this.setWordVisible(false)
    }
  }

  /** The word for a tap ("Perfeito!", "Errou"...) under the ring for a moment. */
  showTap(result: TapResult): void {
    const text = TAP_WORDS[result]
    if (!text) return
    const { toastPadding: padding, toastHeight: height } = FEEL
    this.word.setText(text)
    const width = padding * 2 + this.word.width
    const left = Math.round((this.scene.scale.width - width) / 2)
    const top = Math.round(this.scene.scale.height / 2 - FIGHT_VIEW.liftPx + FIGHT_VIEW.wordDrop)
    this.wordPaper.setSize(width, height).setPosition(left, top)
    this.word.setPosition(left + padding, Math.round(top + (height - this.word.height) / 2))
    this.setWordVisible(true)
    this.wordLeftMs = FIGHT_VIEW.wordMs
  }

  showLine(shown: boolean): void {
    this.world.setVisible(shown)
    if (!shown) this.world.clear()
  }

  showFight(shown: boolean): void {
    this.screen.setVisible(shown)
    if (!shown) {
      this.screen.clear()
      this.setWordVisible(false)
    }
  }

  hide(): void {
    this.showLine(false)
    this.showFight(false)
  }

  private setWordVisible(shown: boolean): void {
    this.wordPaper.setVisible(shown)
    this.word.setVisible(shown)
  }

  private ringColour(beat: Beat): number {
    if (beat.feint) return FIGHT_VIEW.colours.feint
    return FIGHT_VIEW.colours.ring
  }
}
