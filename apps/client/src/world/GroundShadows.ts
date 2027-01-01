import type Phaser from 'phaser'
import { DEPTH } from '../constants/depth'
import {
  SHADOW_ALPHA,
  SHADOW_BLOCK,
  SUN_SHADOW_REGISTRY_KEY,
  SUN_SHADOW_STEP_MINUTES,
  type SunShadowKey,
} from '../constants/shadow'
import { FilledBlocks } from './filledBlocks'
import { drawFilled } from './filledPicture'
import { layShadow, type ShadowStamp } from './pieceShadow'
import { NO_SKY, skyShadowShare, sunShadowAt, type ShadowSky } from './sunShadow'
import { TippingShadow } from './TippingShadow'
import { holds, isLongMap, overlaps, VIEW_MARGIN_PX, viewOf } from './viewWindow'
import type { WorldBounds } from './worldBounds'

/** Room round a foot for the longest shadow swept from it (world px): a stamp this near a long map's window is baked. */
const SHADOW_REACH_PX = 512

/**
 * The pieces' ground shadows, baked into one render texture (one draw for all, overlaps never darken twice) and
 * baked again when the sun moved (Lucas, 2026-12-10): longer in the low sun, as drawn at noon, faint at night,
 * turning a little with the hour (SUN_SHADOW_KEYS). Each shadow keeps touching its piece (shadowSweep: the drawn mask
 * stays put and a longer shadow is swept out of it, never scaled about the foot, which opened a gap at the base).
 * A bake every SUN_SHADOW_STEP_MINUTES, never per frame. A long map's texture covers only the ground round the view
 * and is baked again when the view leaves it. Only its parts with a shadow in them are drawn: it is as wide as the
 * map, and mostly empty.
 */
export class GroundShadows {
  private readonly texture: Phaser.GameObjects.RenderTexture
  /** Where the texture has shadows (px of it). */
  private filled: FilledBlocks
  private readonly stamps: ShadowStamp[] = []
  private bakedStep = Number.NaN
  /** The sun the shadows were last baked under. */
  private sun: SunShadowKey = sunShadowAt(0)
  /** The share of their strength the sky left the shadows when last laid. */
  private skyShare = Number.NaN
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
    this.filled = this.emptyBlocks()
    drawFilled(this.texture, () => this.filledInView())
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

  /** The shadow a piece casts now, if any. */
  stampOf(pieceId: number): ShadowStamp | undefined {
    return this.stamps.find((stamp) => stamp.pieceId === pieceId)
  }

  /** A loose copy of a shadow as it lies now, to go down with a copy of the tree that casts it. */
  tipping(stamp: ShadowStamp): TippingShadow {
    return new TippingShadow(this.scene, stamp, this.sun, this.texture.alpha)
  }

  /**
   * Once a frame, after the camera moved, with the Brasília minute the world shows and what its sky does to the
   * shadows; bakes only when the sun moved a step.
   */
  update(minute: number, sky: ShadowSky = NO_SKY): void {
    if (this.long) this.followView()
    const step = Math.floor(minute / SUN_SHADOW_STEP_MINUTES)
    const baked = step === this.bakedStep
    const skyShare = skyShadowShare(sky)
    if (baked && skyShare === this.skyShare) return
    this.skyShare = skyShare
    const sun = this.sunAt(step * SUN_SHADOW_STEP_MINUTES)
    this.texture.setAlpha(SHADOW_ALPHA * sun.strength)
    // Moving figures (FigureShadow) lay their own shadows under the same sun.
    this.scene.registry.set(SUN_SHADOW_REGISTRY_KEY, sun)
    if (baked) return
    this.bakedStep = step
    this.sun = sun
    this.bake(sun)
  }

  private sunAt(minute: number): SunShadowKey {
    const sun = sunShadowAt(minute)
    return { ...sun, strength: sun.strength * this.skyShare }
  }

  /** Moves a long map's texture over the view once the view leaves it. */
  private followView(): void {
    const camera = this.scene.cameras.main
    if (holds(this.bounds, viewOf(camera))) return
    const { width, height } = this.bounds
    this.bounds = viewOf(camera, VIEW_MARGIN_PX)
    if (width !== this.bounds.width || height !== this.bounds.height)
      this.texture.resize(this.bounds.width, this.bounds.height)
    this.filled = this.emptyBlocks()
    this.texture.setPosition(this.bounds.x, this.bounds.y)
    this.bakedStep = Number.NaN
  }

  private emptyBlocks(): FilledBlocks {
    const { width, height } = this.bounds
    return new FilledBlocks({ x: 0, y: 0, width, height }, SHADOW_BLOCK)
  }

  /** The parts of the texture in view with shadows in them. */
  private filledInView(): WorldBounds[] {
    const view = viewOf(this.scene.cameras.main)
    return this.filled.within({ ...view, x: view.x - this.bounds.x, y: view.y - this.bounds.y })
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
    this.filled.clear()
    for (const stamp of this.stamps) {
      if (this.long && !this.isNear(stamp)) continue
      layShadow(this.texture, this.bounds.x, this.bounds.y, stamp, sun, this.filled)
    }
    this.texture.render()
  }
}
