import { TRAIL_GATE_KIND, type TrailGate } from '@ff2/shared'
import type Phaser from 'phaser'
import { NAME_FONT_KEY } from '../constants/entry'
import { BUBBLE_PAPER_COLOURS } from '../constants/interaction'
import { GATE_CLOSED, GATE_TAG } from '../constants/trail'
import { PAPER_PANEL_CORNER, PAPER_PANEL_KEY } from '../constants/ui'
import { addIcon } from '../ui/icons'
import { shortName } from './gateTagName'

const WHITE = 0xffffff

/** A colour with white laid over it at this strength (the wash on a suggested tag's paper). */
function washed(colour: number, strength: number): number {
  const channel = (shift: number) => {
    const value = (colour >> shift) & 0xff
    return Math.round(value + (0xff - value) * strength) << shift
  }
  return channel(16) | channel(8) | channel(0)
}

/** A shown tag's box in the world (px), so its neighbours stack clear of it. */
export interface TagBox {
  left: number
  right: number
  top: number
  bottom: number
}

/**
 * One neighbour's living name tag over their gate on the trail (#337, Lucas 2026-12-18): the farm's name on the game's
 * paper with a tail pointing down at the gate's mailbox, a heart for a friend (and a green dot while they play), paler
 * paper with a "+" for a suggested neighbour. It springs up from its tail, bobs by whole pixels while shown, folds
 * away, stays whole on screen and never overlaps another tag (`place`).
 */
export class GateTag {
  private readonly box: Phaser.GameObjects.Container
  private readonly tail: Phaser.GameObjects.Graphics
  private readonly anchorX: number
  private readonly anchorY: number
  /** The tag's reach left and right of its tail and above it (local px), heart and badges included. */
  private readonly extentLeft: number
  private readonly extentRight: number
  private readonly extentUp: number
  /** Where the tail may slide under the paper while the tag is held inside the screen. */
  private readonly tailMin: number
  private readonly tailMax: number
  private restY: number
  private shown = false
  private readonly pulses: Phaser.GameObjects.GameObject[] = []

  constructor(
    private readonly scene: Phaser.Scene,
    gate: TrailGate,
    anchorX: number,
    anchorY: number,
    depth: number,
    closed = false,
  ) {
    this.anchorX = Math.round(anchorX)
    this.anchorY = Math.round(anchorY)
    this.restY = this.anchorY
    const { padX, padY, rimPx, tailHeight, tailHalf } = GATE_TAG
    const text = scene.add.bitmapText(0, 0, NAME_FONT_KEY, shortName(gate.farm).toLocaleUpperCase('pt-BR'))
    // The owner's name under the farm's, past a fibre rule (Lucas 2026-12-18: show the player and the farm).
    const label = closed ? GATE_CLOSED.tag(shortName(gate.owner)) : shortName(gate.owner)
    const owner = scene.add.bitmapText(0, 0, NAME_FONT_KEY, label.toLocaleUpperCase('pt-BR'))
    const { lineGap, ruleHeight } = GATE_TAG
    const c = PAPER_PANEL_CORNER
    const width = Math.max(c * 2, Math.max(text.width, owner.width) + padX * 2)
    const linesHeight = text.height + lineGap + ruleHeight + lineGap + owner.height
    const height = Math.max(c * 2, linesHeight + padY * 2)
    const left = -Math.round(width / 2)
    const top = -tailHeight - height
    const rim = scene.add.graphics()
    rim
      .fillStyle(BUBBLE_PAPER_COLOURS.outline)
      .fillRoundedRect(left - rimPx, top - rimPx, width + rimPx * 2, height + rimPx * 2, c + rimPx)
    const paper = scene.add.nineslice(left, top, PAPER_PANEL_KEY, undefined, width, height, c, c, c, c).setOrigin(0, 0)
    text.setPosition(left + Math.round((width - text.width) / 2), top + padY)
    const ruleY = top + padY + text.height + lineGap
    const rule = scene.add.graphics()
    rule.fillStyle(BUBBLE_PAPER_COLOURS.fibre).fillRect(left + padX, ruleY, width - padX * 2, ruleHeight)
    owner.setPosition(left + Math.round((width - owner.width) / 2), ruleY + ruleHeight + lineGap)
    this.tail = this.drawTail()
    this.drawTailPaper(BUBBLE_PAPER_COLOURS.paper)
    this.tailMin = left + c + tailHalf
    this.tailMax = left + width - c - tailHalf
    const parts: Phaser.GameObjects.GameObject[] = [rim, this.tail, paper, rule, text, owner]
    const badgeY = top + Math.round(height / 2) - GATE_TAG.heartLift
    let extentLeft = -left + rimPx
    let extentRight = left + width + rimPx
    let extentUp = -top + rimPx
    if (closed) {
      paper.setTint(GATE_CLOSED.paper)
      this.drawTailPaper(GATE_CLOSED.tail)
    } else if (gate.kind === TRAIL_GATE_KIND.friend) {
      const heart = addIcon(scene, left - GATE_TAG.heartOut, badgeY, GATE_TAG.heartIcon)
      parts.push(heart)
      extentLeft = Math.max(extentLeft, -(heart.x - heart.displayWidth * heart.originX))
      if (gate.online) {
        parts.push(...this.onlineDot(left + width, top))
        extentRight = Math.max(extentRight, left + width + GATE_TAG.onlineRadius)
        extentUp = Math.max(extentUp, -top + GATE_TAG.onlineRadius)
      }
    } else {
      // Pale paper, full ink: the letters must read on grass (critic r1).
      const wash = scene.add.graphics()
      wash.fillStyle(WHITE, GATE_TAG.suggestedWash).fillRoundedRect(left + 1, top + 1, width - 2, height - 2, c - 1)
      parts.splice(parts.indexOf(rule), 0, wash)
      this.drawTailPaper(washed(BUBBLE_PAPER_COLOURS.paper, GATE_TAG.suggestedWash))
      // Where a friend's heart sits: the tag's left end always says friend or not (Lucas 2026-12-18).
      const badgeX = left - GATE_TAG.heartOut
      parts.push(this.plusBadge(badgeX, badgeY))
      extentLeft = Math.max(extentLeft, -(badgeX - GATE_TAG.plusRadius))
    }
    this.extentLeft = extentLeft
    this.extentRight = extentRight
    this.extentUp = extentUp
    this.box = scene.add.container(this.anchorX, this.anchorY, parts).setDepth(depth).setAlpha(0).setVisible(false)
  }

  /** Whether the tag is up (scripted checks). */
  get isShown(): boolean {
    return this.shown
  }

  /** The tag's anchor (its tail's tip at rest) in the world, for the nearest-first stacking order. */
  get anchor(): { x: number; y: number } {
    return { x: this.anchorX, y: this.anchorY }
  }

  /**
   * Once a frame: springs up within `showTiles` of the farmer and folds beyond `hideTiles` (or while bubbles are open,
   * which open there); bobs, and stands higher when its gate is the nearest. `place` then puts it on screen.
   */
  update(distanceTiles: number, nearest: boolean, bubblesOpen: boolean, timeMs: number): void {
    const reach = this.shown ? GATE_TAG.hideTiles : GATE_TAG.showTiles
    const want = !bubblesOpen && distanceTiles <= reach
    if (want !== this.shown) {
      if (want) this.springUp()
      else this.fold()
    }
    const bob = Math.round(Math.sin((timeMs / GATE_TAG.bobMs) * Math.PI * 2) * GATE_TAG.bobPx)
    this.restY = this.anchorY - bob - (nearest ? GATE_TAG.nearestLift : 0)
  }

  /**
   * Holds the tag whole inside the view (`margin` world px from its edge; the tail keeps pointing at the mailbox) and
   * lifts it clear of the tags already placed. Answers its box while shown, so the next tags stack clear of it.
   */
  place(view: Phaser.Geom.Rectangle, margin: number, placed: readonly TagBox[]): TagBox | null {
    const minX = view.x + margin + this.extentLeft
    const maxX = view.right - margin - this.extentRight
    const x = minX > maxX ? this.anchorX : Math.round(Math.min(Math.max(this.anchorX, minX), maxX))
    let y = Math.max(this.restY, Math.ceil(view.y + margin + this.extentUp))
    for (let tries = 0; tries <= placed.length; tries++) {
      const over = placed.find((other) => this.overlaps(x, y, other))
      if (!over) break
      y = Math.round(over.top - GATE_TAG.stackGapPx)
    }
    this.box.setPosition(x, y)
    this.tail.x = Math.min(Math.max(this.anchorX - x, this.tailMin), this.tailMax)
    if (!this.shown) return null
    return this.boxAt(x, y)
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this.box)
    for (const pulse of this.pulses) this.scene.tweens.killTweensOf(pulse)
    this.box.destroy()
  }

  private boxAt(x: number, y: number): TagBox {
    return { left: x - this.extentLeft, right: x + this.extentRight, top: y - this.extentUp, bottom: y }
  }

  private overlaps(x: number, y: number, other: TagBox): boolean {
    // Kept `stackGapPx` apart on every side: two tags (or a tag and the home pin) never touch (critic r2).
    const box = this.boxAt(x, y)
    const gap = GATE_TAG.stackGapPx
    return (
      box.left < other.right + gap &&
      box.right > other.left - gap &&
      box.top < other.bottom + gap &&
      box.bottom > other.top - gap
    )
  }

  private springUp(): void {
    this.shown = true
    this.scene.tweens.killTweensOf(this.box)
    this.box.setVisible(true).setScale(GATE_TAG.springFrom).setAlpha(0)
    this.scene.tweens.add({
      targets: this.box,
      scale: 1,
      alpha: 1,
      duration: GATE_TAG.springMs,
      ease: GATE_TAG.springEase,
    })
  }

  private fold(): void {
    this.shown = false
    this.scene.tweens.killTweensOf(this.box)
    this.scene.tweens.add({
      targets: this.box,
      scale: GATE_TAG.foldScale,
      alpha: 0,
      duration: GATE_TAG.foldMs,
      ease: 'Quad.easeIn',
      onComplete: () => this.box.setVisible(false),
    })
  }

  /** The paper's tail: a small downward point in the paper's outline, its tip at the tag's anchor. */
  private drawTail(): Phaser.GameObjects.Graphics {
    const { tailHalf: half, tailHeight: h, rimPx: rim } = GATE_TAG
    const tail = this.scene.add.graphics()
    tail.fillStyle(BUBBLE_PAPER_COLOURS.outline).fillTriangle(-half - rim, -h - rim, half + rim, -h - rim, 0, rim)
    return tail
  }

  /** The tail's paper inside its outline, in the tag's paper colour. */
  private drawTailPaper(colour: number): void {
    const { tailHalf: half, tailHeight: h, rimPx: rim } = GATE_TAG
    this.tail.fillStyle(colour).fillTriangle(-half, -h - rim, half, -h - rim, 0, -rim)
  }

  /** A friend playing now: a green dot ringed dark and cream; only a thin green ring breathes out of it. */
  private onlineDot(x: number, y: number): Phaser.GameObjects.Graphics[] {
    const r = GATE_TAG.onlineRadius
    const rim = GATE_TAG.rimPx
    const ring = this.scene.add.graphics({ x, y })
    ring.lineStyle(rim, GATE_TAG.onlineColour).strokeCircle(0, 0, r - rim / 2)
    const dot = this.scene.add.graphics({ x, y })
    dot.fillStyle(BUBBLE_PAPER_COLOURS.outline).fillCircle(0, 0, r)
    dot.fillStyle(BUBBLE_PAPER_COLOURS.light).fillCircle(0, 0, r - rim)
    dot.fillStyle(GATE_TAG.onlineColour).fillCircle(0, 0, r - rim * 2)
    this.scene.tweens.add({
      targets: ring,
      scale: { from: 1, to: GATE_TAG.onlinePulseTo },
      alpha: { from: 1, to: 0 },
      duration: GATE_TAG.onlinePulseMs,
      ease: 'Sine.easeOut',
      repeat: -1,
    })
    this.pulses.push(ring)
    return [ring, dot]
  }

  /** "Not a friend yet": a paper disc with a cross, on the tag's left end (where a friend's heart is). */
  private plusBadge(x: number, y: number): Phaser.GameObjects.Graphics {
    const r = GATE_TAG.plusRadius
    const arm = GATE_TAG.plusArm
    const stroke = GATE_TAG.plusStroke
    const badge = this.scene.add.graphics({ x, y })
    badge.fillStyle(BUBBLE_PAPER_COLOURS.outline).fillCircle(0, 0, r)
    badge.fillStyle(BUBBLE_PAPER_COLOURS.light).fillCircle(0, 0, r - stroke)
    badge.fillStyle(BUBBLE_PAPER_COLOURS.outline)
    badge.fillRect(-arm, -stroke, arm * 2, stroke * 2)
    badge.fillRect(-stroke, -arm, stroke * 2, arm * 2)
    return badge
  }
}
