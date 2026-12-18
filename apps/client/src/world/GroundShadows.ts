import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { SHADOW_ALPHA, SUN_SHADOW_REGISTRY_KEY, SUN_SHADOW_STEP_MINUTES } from '../constants/shadow'
import { shadowSweep, sunShadowAt } from './sunShadow'
import type { WorldBounds } from './worldBounds'

/** One piece's ground shadow: its `_sombra` frame, where the piece's foot is (world px) and how tall it stands. */
export interface ShadowStamp {
  frame: string
  /** The map piece it belongs to, when its shadow may change (a tree cut down to its stump). */
  pieceId?: number
  x: number
  y: number
  pivotX: number
  pivotY: number
  /** Art px from the top of the piece's sprite down to the back of its footprint: what casts the shadow. */
  height: number
  /** A silhouette shadow (a lying piece's own frame): its tint, and how far it is dropped from the piece. */
  tint?: number
  drop?: { x: number; y: number }
}

/**
 * The pieces' ground shadows, baked into one render texture (one draw for all, overlaps never darken twice) and
 * baked again when the sun moved (Lucas, 2026-12-10): longer in the low sun, as drawn at noon, faint at night,
 * turning a little with the hour (SUN_SHADOW_KEYS). Each shadow keeps touching its piece (shadowSweep: the drawn mask
 * stays put and a longer shadow is swept out of it, never scaled about the foot, which opened a gap at the base).
 * A bake every SUN_SHADOW_STEP_MINUTES, never per frame.
 */
export class GroundShadows {
  private readonly texture: Phaser.GameObjects.RenderTexture
  private readonly stamps: ShadowStamp[] = []
  private bakedStep = Number.NaN

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly bounds: WorldBounds,
  ) {
    this.texture = scene.add
      .renderTexture(bounds.x, bounds.y, bounds.width, bounds.height)
      .setOrigin(0, 0)
      .setAlpha(SHADOW_ALPHA)
      .setDepth(DEPTH.shadows)
  }

  add(stamp: ShadowStamp): void {
    this.stamps.push(stamp)
  }

  /**
   * A piece now shows another frame (a tree's stump) or none: its shadow follows from the next frame on. Pass the
   * new shadow stamp, or null when nothing stands there any more (or the frame casts none).
   */
  replace(pieceId: number, stamp: ShadowStamp | null): void {
    const index = this.stamps.findIndex((s) => s.pieceId === pieceId)
    if (index >= 0) this.stamps.splice(index, 1)
    if (stamp) this.stamps.push({ ...stamp, pieceId })
    this.bakedStep = Number.NaN
  }

  /** Once a frame with the Brasília minute the world shows; bakes only when the sun moved a step. */
  update(minute: number): void {
    const step = Math.floor(minute / SUN_SHADOW_STEP_MINUTES)
    if (step === this.bakedStep) return
    this.bakedStep = step
    this.bake(step * SUN_SHADOW_STEP_MINUTES)
  }

  private bake(minute: number): void {
    const sun = sunShadowAt(minute)
    this.texture.clear().setAlpha(SHADOW_ALPHA * sun.strength)
    // Moving figures (FigureShadow) lay their own shadows under the same sun.
    this.scene.registry.set(SUN_SHADOW_REGISTRY_KEY, sun)
    for (const stamp of this.stamps) {
      const x = stamp.x - this.bounds.x + (stamp.drop?.x ?? 0)
      const y = stamp.y - this.bounds.y + (stamp.drop?.y ?? 0)
      const origin = {
        originX: stamp.pivotX,
        originY: stamp.pivotY,
        ...(stamp.tint !== undefined && { tint: stamp.tint }),
      }
      for (const offset of shadowSweep(stamp.height, sun))
        this.texture.stamp(PIECES_ATLAS_KEY, stamp.frame, x + offset.x, y + offset.y, origin)
    }
    this.texture.render()
  }
}
