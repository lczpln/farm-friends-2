import type { TrailGate } from '@ff2/shared'
import type Phaser from 'phaser'
import { GATE_TAG } from '../constants/trail'
import { prefersReducedMotion } from '../ui/kit/feel'
import { gateHead } from './gateHead'
import { GatePlaque } from './GatePlaque'

/** A shown tag's box in the world (px), so its neighbours stack clear of it. */
export interface TagBox {
  left: number
  right: number
  top: number
  bottom: number
}

/**
 * One neighbour's living name tag over their gate on the trail (#337): the wooden plaque (`GatePlaque`, #639) with its
 * tail pointing down at the gate's mailbox. It springs up from its tail, bobs by whole pixels while shown, folds away,
 * stays whole on screen and never overlaps another tag (`place`). With reduced motion it only fades.
 */
export class GateTag {
  private readonly plaque: GatePlaque
  private readonly box: Phaser.GameObjects.Container
  private readonly anchorX: number
  private readonly anchorY: number
  private readonly look: TrailGate['look']
  private headAsked = false
  private restY: number
  private shown = false
  private readonly reducedMotion = prefersReducedMotion()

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
    this.look = closed ? undefined : gate.look
    this.plaque = new GatePlaque(scene, gate, closed)
    this.box = this.plaque.body.setPosition(this.anchorX, this.anchorY).setDepth(depth).setAlpha(0).setVisible(false)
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
    if (distanceTiles <= GATE_TAG.portraitTiles) this.askHead()
    const reach = this.shown ? GATE_TAG.hideTiles : GATE_TAG.showTiles
    const want = !bubblesOpen && distanceTiles <= reach
    if (want !== this.shown) {
      if (want) this.springUp()
      else this.fold()
    }
    const bob = this.reducedMotion ? 0 : Math.round(Math.sin((timeMs / GATE_TAG.bobMs) * Math.PI * 2) * GATE_TAG.bobPx)
    this.restY = this.anchorY - bob - (nearest ? GATE_TAG.nearestLift : 0)
  }

  /**
   * Holds the tag whole inside the view (`margin` world px from its edge; the plate keeps pointing at the mailbox) and
   * lifts it clear of the tags already placed. Answers its box while shown, so the next tags stack clear of it.
   */
  place(view: Phaser.Geom.Rectangle, margin: number, placed: readonly TagBox[]): TagBox | null {
    const { left, right, up } = this.plaque.extent
    const minX = view.x + margin + left
    const maxX = view.right - margin - right
    const x = minX > maxX ? this.anchorX : Math.round(Math.min(Math.max(this.anchorX, minX), maxX))
    let y = Math.max(this.restY, Math.ceil(view.y + margin + up))
    for (let tries = 0; tries <= placed.length; tries++) {
      const over = placed.find((other) => this.overlaps(x, y, other))
      if (!over) break
      y = Math.round(over.top - GATE_TAG.stackGapPx)
    }
    this.box.setPosition(x, y)
    this.plaque.pointAt(this.anchorX - x)
    if (!this.shown) return null
    return this.boxAt(x, y)
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this.box)
    this.plaque.destroy()
  }

  private boxAt(x: number, y: number): TagBox {
    const { left, right, up } = this.plaque.extent
    return { left: x - left, right: x + right, top: y - up, bottom: y }
  }

  /** A friend's own head, painted once per look; the plaque keeps its stand-in when it cannot be. */
  private askHead(): void {
    if (this.headAsked || !this.look) return
    this.headAsked = true
    void gateHead(this.scene, this.look).then((key) => {
      if (key && this.box.active) this.plaque.wearHead(key)
    })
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
    this.box
      .setVisible(true)
      .setScale(this.reducedMotion ? 1 : GATE_TAG.springFrom)
      .setAlpha(0)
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
      scale: this.reducedMotion ? 1 : GATE_TAG.foldScale,
      alpha: 0,
      duration: GATE_TAG.foldMs,
      ease: 'Quad.easeIn',
      onComplete: () => this.box.setVisible(false),
    })
  }
}
