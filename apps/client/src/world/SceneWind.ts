import Phaser from 'phaser'
import { LOOP_SPEED_SPREAD, WIND_LOOP_PREFIX } from '../constants/motion'
import { loopSpreadAt } from './loopSpread'
import { blowOnPlants, plantLean, type PlantWind } from './plantWind'

type Sprite = Phaser.GameObjects.Sprite

const winds = new WeakMap<Phaser.Scene, SceneWind>()

/** The wind over a scene, still until its weather blows (a room and the mine never have any). */
export function windOver(scene: Phaser.Scene): SceneWind {
  let wind = winds.get(scene)
  if (!wind) {
    wind = new SceneWind()
    winds.set(scene, wind)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => winds.delete(scene))
  }
  return wind
}

/**
 * The one wind that moves the plants of a scene (#304): crowns, bushes and grass with a drawn sway play it faster the
 * harder it blows, and what has none bends in its waves (world/windBend, the crops too). A plant that grows, is planted
 * or moved later joins by itself.
 */
export class SceneWind {
  /** The drawn sways playing now, each with its own calm speed: a little off the others, so a grove is never in step. */
  private readonly swaying = new Map<Sprite, number>()
  private readonly waves: PlantWind = { strength: 0, waves: 0 }
  private blowing = false
  private speed = 1

  /** How much faster than drawn everything sways now: 1 in calm air. */
  get swaySpeed(): number {
    return this.speed
  }

  /** Once a frame: a wind of `kmh` (negative: to the left of the screen), with the drawn sways at `swaySpeed`. */
  blow(deltaMs: number, kmh: number, swaySpeed: number): void {
    this.blowing = true
    blowOnPlants(this.waves, deltaMs, kmh)
    if (swaySpeed === this.speed) return
    this.speed = swaySpeed
    for (const [sprite, calm] of this.swaying) {
      // A tuft bent under a foot or a felled tree plays something else now: it comes back through `sway`.
      if (sprite.anims.currentAnim?.key.startsWith(WIND_LOOP_PREFIX)) sprite.anims.timeScale = calm * swaySpeed
    }
  }

  /** How far the top of the plant at (x, y) (world px) leans to the right now, as a share of its height (plantLean). */
  leanAt(x: number, y: number, pace?: number): number {
    return this.blowing ? plantLean(this.waves, x, y, pace) : 0
  }

  /**
   * Plays a drawn sway on a plant, in this wind from now on: at the pace of its place and from a frame of its own, or
   * `fromRest` when the plant was standing still until now.
   */
  sway(sprite: Sprite, loop: string, { fromRest = false } = {}): void {
    const spread = loopSpreadAt(sprite.x, sprite.y)
    const calm = 1 + (spread * 2 - 1) * LOOP_SPEED_SPREAD
    if (!this.swaying.has(sprite)) sprite.once(Phaser.GameObjects.Events.DESTROY, () => this.swaying.delete(sprite))
    this.swaying.set(sprite, calm)
    const frames = sprite.scene.anims.get(loop)!.frames.length
    const startFrame = fromRest ? 0 : Math.floor(spread * frames)
    sprite.play({ key: loop, startFrame, timeScale: calm * this.speed })
  }
}
