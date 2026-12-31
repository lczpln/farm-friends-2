import Phaser from 'phaser'
import { GameAudio } from '../audio/GameAudio'
import { TRAVEL_FADE_MS } from '../constants/camera'
import { SCENE_KEY } from '../constants/scenes'
import { DEBUG_HOUR } from '../debug/debugFlags'
import { WorkEffects } from '../farm/WorkEffects'
import { CameraPan } from '../input/CameraPan'
import { tapsOnly } from '../input/tapsOnly'
import { standMap } from '../scenes/base/standMap'
import { Toast } from '../ui/kit/Toast'
import { keepScreensFixed } from '../view/keepScreensFixed'
import { MapCamera } from '../view/MapCamera'
import { PaintedWater } from '../world/water/PaintedWater'
import { CLEAR_WATER_SKY } from '../world/water/waterLook'
import { litGroundOfMap } from '../world/worldBounds'
import { WorldLighting } from '../world/WorldLighting'
import type { MapChoice, MapStage, MapView } from './viewedPlace'

/**
 * A map on the whole screen with nobody walking on it, to choose something there (Lucas 2026-12-31: one module for it,
 * whatever the map and the choice). It lies over the map the player is on, which goes on under it; open it with
 * `openMapViewer`. It is only a picture: no room, no seat, nothing asked of the server here.
 */
export class MapViewerScene extends Phaser.Scene {
  private view!: MapView
  private stage!: MapStage
  private choice!: MapChoice
  private lighting!: WorldLighting
  private water: PaintedWater | undefined

  constructor() {
    super(SCENE_KEY.mapViewer)
  }

  create(view: MapView): void {
    this.view = view
    this.scene.bringToTop()
    keepScreensFixed(this)
    tapsOnly(this)
    this.standThePlace()
    this.choice = view.choose(this.stage)
    this.cameras.main.fadeIn(TRAVEL_FADE_MS, 0, 0, 0)
    const onResize = ({ width, height }: Phaser.Structs.Size) => this.cameras.main.setSize(width, height)
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize)
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize)
      this.stage.audio.stopAll()
    })
  }

  private standThePlace(): void {
    const { place, sounds } = this.view
    const laid = place.lay(this)
    const { map, ground } = laid
    const stood = standMap(this, laid, place.artFrame)
    const audio = new GameAudio(this)
    audio.load(sounds)
    const stage = { ...stood, scene: this, map, ground, audio, effects: new WorkEffects(this), toast: new Toast(this) }
    place.furnish?.(stage)
    this.lighting = new WorldLighting(this, litGroundOfMap(map, ground), DEBUG_HOUR)
    this.lighting.addPieceLights(stood.images)
    this.water = PaintedWater.over(this, stood.groundLayer, this.lighting)
    const camera = new MapCamera(this, { grid: () => map.collision, scale: () => 1 })
    const pan = new CameraPan(
      this,
      () => this.choice.pansWithOneFinger,
      () => camera.stopFollow(),
      camera,
      () => true,
    )
    this.stage = { ...stage, camera, pan }
  }

  override update(_time: number, deltaMs: number): void {
    const { lighting } = this
    this.choice.update(deltaMs)
    this.stage.camera.update(deltaMs)
    lighting.update(this.view.place.now())
    this.water?.update(deltaMs, { ...lighting.hour, ...CLEAR_WATER_SKY })
    this.stage.shadows.update(lighting.hour.minute, lighting.hour)
  }
}
