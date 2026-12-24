import Phaser from 'phaser'
import { DEBUG_LIGHT_MINUTE } from '../../debug/debugFlags'
import { AmbientLife } from '../../world/AmbientLife'
import { WorldLighting } from '../../world/WorldLighting'
import { litGroundOfScreen } from '../../world/worldBounds'
import { SCREEN_GLOW_SHARE } from '../../constants/lighting'
import { addBackdrop } from './entryScreen'
import { addLiveBackdrop, liveSceneInfo } from './LiveBackdrop'

/** Where a backdrop lies on screen. */
export interface StageBounds {
  x: number
  y: number
  width: number
  height: number
}

/**
 * A screen scene that lives like the farm (Lucas 2026-12-10, the farm-creation talk): the live backdrop (clouds
 * drifting, grass and trees in the wind, birds), lit by the Brasília hour like the farm (WorldLighting: the hour's
 * colour, cloud shadows over the ground, the house's windows and lantern at night) and with the air's small life
 * (AmbientLife: leaves, golden dust, fireflies). Without the live info it keeps the flat picture, unlit.
 * `topFor` places the picture: given its height, the screen y of its top.
 */
export class LivingStage {
  readonly bounds: StageBounds
  private readonly lighting: WorldLighting | undefined
  private readonly ambient: AmbientLife | undefined

  constructor(scene: Phaser.Scene, sceneId: string, topFor: (height: number) => number) {
    const info = liveSceneInfo(scene, sceneId)
    const live = info ? addLiveBackdrop(scene, sceneId, topFor(info.art[1])) : undefined
    if (!live) {
      const flat = addBackdrop(scene, sceneId)
      flat.setY(topFor(flat.height))
      const left = flat.x - Math.floor(flat.width / 2)
      this.bounds = { x: left, y: flat.y, width: flat.width, height: flat.height }
      return
    }
    this.bounds = live.bounds
    const ground = litGroundOfScreen(live.bounds, live.skyBottom, SCREEN_GLOW_SHARE)
    this.lighting = new WorldLighting(scene, ground, DEBUG_LIGHT_MINUTE)
    this.lighting.addPieceLights(live.pieces)
    this.ambient = new AmbientLife(scene, live.pieces, { livedIn: false })
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this)
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this),
    )
  }

  /**
   * A small warm light on people standing on the stage (the farm's carried light), so they don't sink into the night
   * (critic r1). `foot` is a screen point.
   */
  lightUp(foot: { x: number; y: number }): void {
    this.lighting?.carry(foot)
  }

  private update(_time: number, deltaMs: number): void {
    if (!this.lighting || !this.ambient) return
    // The entry screens come before the farm's server clock: the device's clock is close enough for light.
    this.lighting.update(Date.now())
    this.ambient.update(this.lighting.hour, deltaMs)
  }
}
