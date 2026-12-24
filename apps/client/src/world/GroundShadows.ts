import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../constants/assets'
import { DEPTH } from '../constants/depth'
import { SHADOW_ALPHA, SUN_SHADOW_REGISTRY_KEY, SUN_SHADOW_STEP_MINUTES, type SunShadowKey } from '../constants/shadow'
import { STORM_LIGHT } from '../constants/weather'
import { shadowSweep, sunShadowAt } from './sunShadow'
import { holds, isLongMap, overlaps, VIEW_MARGIN_PX, viewOf } from './viewWindow'
import type { WorldBounds } from './worldBounds'

/** Room round a foot for the longest shadow swept from it (world px): a stamp this near a long map's window is baked. */
const SHADOW_REACH_PX = 512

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
 * A bake every SUN_SHADOW_STEP_MINUTES, never per frame. A long map's texture covers only the ground round the view
 * and is baked again when the view leaves it.
 */
export class GroundShadows {
  private readonly texture: Phaser.GameObjects.RenderTexture
  private readonly stamps: ShadowStamp[] = []
  private bakedStep = Number.NaN
  /** The storm the shadows were last laid under (0..1). */
  private storm = 0
  private readonly long: boolean

  constructor(
    private readonly scene: Phaser.Scene,
    /** The ground the texture covers. */
    private bounds: WorldBounds,
  ) {
    this.long = isLongMap(bounds)
    if (this.long) this.bounds = viewOf(scene.cameras.main, VIEW_MARGIN_PX)
    this.texture = scene.add
      .renderTexture(this.bounds.x, this.bounds.y, this.bounds.width, this.bounds.height)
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

  /**
   * Once a frame, after the camera moved, with the Brasília minute the world shows and how far a storm hides its sun
   * (0..1); bakes only when the sun moved a step.
   */
  update(minute: number, storm = 0): void {
    if (this.long) this.followView()
    const step = Math.floor(minute / SUN_SHADOW_STEP_MINUTES)
    const baked = step === this.bakedStep
    if (baked && storm === this.storm) return
    this.storm = storm
    const sun = this.sunAt(step * SUN_SHADOW_STEP_MINUTES)
    this.texture.setAlpha(SHADOW_ALPHA * sun.strength)
    // Moving figures (FigureShadow) lay their own shadows under the same sun.
    this.scene.registry.set(SUN_SHADOW_REGISTRY_KEY, sun)
    if (baked) return
    this.bakedStep = step
    this.bake(sun)
  }

  private sunAt(minute: number): SunShadowKey {
    const sun = sunShadowAt(minute)
    return { ...sun, strength: sun.strength * (1 - (1 - STORM_LIGHT.sunShadow) * this.storm) }
  }

  /** Moves a long map's texture over the view once the view leaves it. */
  private followView(): void {
    const camera = this.scene.cameras.main
    if (holds(this.bounds, viewOf(camera))) return
    const { width, height } = this.bounds
    this.bounds = viewOf(camera, VIEW_MARGIN_PX)
    if (width !== this.bounds.width || height !== this.bounds.height)
      this.texture.resize(this.bounds.width, this.bounds.height)
    this.texture.setPosition(this.bounds.x, this.bounds.y)
    this.bakedStep = Number.NaN
  }

  private isNear(stamp: ShadowStamp): boolean {
    const side = SHADOW_REACH_PX * 2
    return overlaps(this.bounds, {
      x: stamp.x - SHADOW_REACH_PX,
      y: stamp.y - SHADOW_REACH_PX,
      width: side,
      height: side,
    })
  }

  private bake(sun: SunShadowKey): void {
    this.texture.clear()
    for (const stamp of this.stamps) {
      if (this.long && !this.isNear(stamp)) continue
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
