import type { TrailGate } from '@ff2/shared'
import type Phaser from 'phaser'
import { GATE_TAG } from '../constants/trail'
import { prefersReducedMotion } from '../ui/kit/feel'
import { onScreenPixel } from '../world/viewWindow'
import { gateHead } from './gateHead'
import { GatePlaque } from './GatePlaque'
import { gateInSight, type GateSight } from './gateSight'
import { GATE_BADGE, type GateBadge } from './TrailGateWatch'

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
  /** It fits under the HUD: what it keeps off may push it up there, and then it folds. */
  private fits = true
  /** The spring's scale and fade, on top of the size that undoes the camera's zoom. */
  private readonly pose = { scale: 1, alpha: 0 }
  private readonly reducedMotion = prefersReducedMotion()

  constructor(
    private readonly scene: Phaser.Scene,
    gate: TrailGate,
    anchorX: number,
    anchorY: number,
    depth: number,
    badge: GateBadge,
  ) {
    this.anchorX = Math.round(anchorX)
    this.anchorY = Math.round(anchorY)
    this.restY = this.anchorY
    this.look = badge === GATE_BADGE.closed ? undefined : gate.look
    this.plaque = new GatePlaque(scene, gate, badge)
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
   * Once a frame: springs up when the farmer comes near or the camera looks at its gate (`gateInSight`) and folds when
   * neither holds (or when it may not show: open bubbles take its place, or the view is too far out for more than the
   * nearest); bobs, and stands higher when its gate is the nearest. `place` then puts it on screen.
   */
  update(sight: GateSight, nearest: boolean, allowed: boolean, timeMs: number): void {
    const inSight = gateInSight(sight, this.shown)
    if (inSight || sight.lookTiles <= GATE_TAG.portraitTiles) this.askHead()
    const want = allowed && inSight && this.fits
    if (want !== this.shown) {
      if (want) this.springUp()
      else this.fold()
    }
    const bob = this.reducedMotion ? 0 : Math.round(Math.sin((timeMs / GATE_TAG.bobMs) * Math.PI * 2) * GATE_TAG.bobPx)
    this.restY = this.anchorY - bob - (nearest ? GATE_TAG.nearestLift : 0)
  }

  /**
   * Holds the tag whole inside the view (`margin` screen px from its edge and `top` from its top, under the HUD; the plate keeps pointing at the mailbox) and
   * lifts it clear of the tags already placed. It keeps its own size on the screen at any zoom, on whole screen pixels.
   * Answers its box while shown, so the next tags stack clear of it.
   */
  place(camera: Phaser.Cameras.Scene2D.Camera, margin: number, top: number, placed: readonly TagBox[]): TagBox | null {
    const { worldView: view, zoom } = camera
    const { left, right, up } = this.plaque.extent
    const minX = view.x + (margin + left) / zoom
    const maxX = view.right - (margin + right) / zoom
    const x = onScreenPixel(minX > maxX ? this.anchorX : Math.min(Math.max(this.anchorX, minX), maxX), view.x, zoom)
    const highest = view.y + (top + up) / zoom
    let y = Math.max(this.restY, highest)
    for (let tries = 0; tries <= placed.length; tries++) {
      const over = placed.find((other) => this.overlaps(x, y, zoom, other))
      if (!over) break
      y = over.top - GATE_TAG.stackGapPx / zoom
    }
    // Shown, it bears a little more than it takes to spring up, so it never flickers.
    this.fits = y >= highest - (this.shown ? GATE_TAG.hudSlackPx / zoom : 0)
    y = onScreenPixel(y, view.y, zoom)
    this.box
      .setPosition(x, y)
      .setScale(this.pose.scale / zoom)
      .setAlpha(this.pose.alpha)
    this.plaque.pointAt((this.anchorX - x) * zoom)
    if (!this.shown) return null
    return this.boxAt(x, y, zoom)
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this.pose)
    this.plaque.destroy()
  }

  private boxAt(x: number, y: number, zoom: number): TagBox {
    const { left, right, up } = this.plaque.extent
    return { left: x - left / zoom, right: x + right / zoom, top: y - up / zoom, bottom: y }
  }

  /** A friend's own head, painted once per look; the plaque keeps its stand-in when it cannot be. */
  private askHead(): void {
    if (this.headAsked || !this.look) return
    this.headAsked = true
    void gateHead(this.scene, this.look).then((key) => {
      if (key && this.box.active) this.plaque.wearHead(key)
    })
  }

  private overlaps(x: number, y: number, zoom: number, other: TagBox): boolean {
    // Kept `stackGapPx` apart on every side: two tags (or a tag and the home pin) never touch (critic r2).
    const box = this.boxAt(x, y, zoom)
    // A hair under the gap a stacked tag is lifted by, so rounding to a pixel never lifts it twice.
    const gap = (GATE_TAG.stackGapPx - 1) / zoom
    return (
      box.left < other.right + gap &&
      box.right > other.left - gap &&
      box.top < other.bottom + gap &&
      box.bottom > other.top - gap
    )
  }

  private springUp(): void {
    this.shown = true
    this.scene.tweens.killTweensOf(this.pose)
    // Folded all the way (or never up): it grows from small. Caught folding, it turns round from where it is.
    if (this.pose.alpha === 0) this.pose.scale = this.reducedMotion ? 1 : GATE_TAG.springFrom
    this.box.setVisible(true)
    this.scene.tweens.add({
      targets: this.pose,
      scale: 1,
      alpha: 1,
      duration: GATE_TAG.springMs,
      ease: GATE_TAG.springEase,
    })
  }

  private fold(): void {
    this.shown = false
    this.scene.tweens.killTweensOf(this.pose)
    this.scene.tweens.add({
      targets: this.pose,
      scale: this.reducedMotion ? 1 : GATE_TAG.foldScale,
      alpha: 0,
      duration: GATE_TAG.foldMs,
      ease: 'Quad.easeIn',
      onComplete: () => this.box.setVisible(false),
    })
  }
}
