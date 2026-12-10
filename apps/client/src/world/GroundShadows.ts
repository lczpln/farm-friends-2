import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { SHADOW_ALPHA, SUN_SHADOW_STEP_MINUTES } from '../constants/shadow'
import { sunShadowAt } from './sunShadow'
import type { WorldBounds } from './worldBounds'

/** One piece's ground shadow: its `_sombra` frame and where the piece's foot is (world px). */
export interface ShadowStamp {
  frame: string
  /** The map piece it belongs to, when its shadow may change (a tree cut down to its stump). */
  pieceId?: number
  x: number
  y: number
  pivotX: number
  pivotY: number
}

/** A stretched shadow lies on the iso ground: it grows half as much down the screen as across it. */
const GROUND_SQUASH = 0.5

/**
 * The pieces' ground shadows, baked into one render texture (one draw for all, overlaps never darken twice) and
 * baked again when the sun moved (Lucas, 2026-12-10): long and soft in the low sun, short and crisp at noon, faint
 * at night, turning a little with the hour (SUN_SHADOW_KEYS). A bake every SUN_SHADOW_STEP_MINUTES, never per frame.
 */
export class GroundShadows {
  private readonly texture: Phaser.GameObjects.RenderTexture
  private readonly stamps: ShadowStamp[] = []
  private bakedStep = Number.NaN

  constructor(
    scene: Phaser.Scene,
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
    const { length, turn, strength } = sunShadowAt(minute)
    this.texture.clear().setAlpha(SHADOW_ALPHA * strength)
    for (const stamp of this.stamps) {
      this.texture.stamp(PIECES_ATLAS_KEY, stamp.frame, stamp.x - this.bounds.x, stamp.y - this.bounds.y, {
        originX: stamp.pivotX,
        originY: stamp.pivotY,
        scaleX: length,
        scaleY: 1 + (length - 1) * GROUND_SQUASH,
        angle: turn,
      })
    }
    this.texture.render()
  }
}
