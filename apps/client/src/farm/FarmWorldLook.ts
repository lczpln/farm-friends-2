import { PLACED_PIECE_FIRST_ID, isBuildingFrame, isDecorationId, GROUND_TERRAIN, type GameMap } from '@ff2/shared'
import type Phaser from 'phaser'
import { DEBUG_HOUR } from '../debug/debugFlags'
import type { GroundLayer } from '../world/GroundLayer'
import type { GroundShadows } from '../world/GroundShadows'
import { FarmerGhost } from '../world/FarmerGhost'
import { GrassBends } from '../world/GrassBends'
import { AmbientLife } from '../world/AmbientLife'
import { OcclusionCutout } from '../world/OcclusionCutout'
import { OcclusionFade } from '../world/OcclusionFade'
import { pieceCoversPoint } from '../world/pieceOpacity'
import { PaintedWater } from '../world/water/PaintedWater'
import type { WaterFloat } from '../world/water/waterRings'
import { WaterLife } from '../world/WaterLife'
import { Weather } from '../world/Weather'
import type { SkyWatch } from '../world/SkyWatch'
import { WorldLighting } from '../world/WorldLighting'
import { litGroundOfMap } from '../world/worldBounds'
import { BuildingLights } from './BuildingLights'

type Foot = { x: number; y: number }

/**
 * What makes the farm look alive around the farmer and follow the hour: pieces fading when they hide the farmer, the
 * grass bending under feet, the light of the hour, ambient life and the ground shadows. One call a frame.
 */
export class FarmWorldLook {
  readonly lighting: WorldLighting
  readonly occlusion: OcclusionFade
  /** The coop's and the barn's windows, which come and go with the building. */
  readonly buildingLights: BuildingLights
  private readonly grass: GrassBends
  private readonly ambient: AmbientLife
  /** The server's sky over the farm (#304). */
  readonly weather: Weather
  private readonly water: PaintedWater | undefined
  private farmerGhost: FarmerGhost | undefined

  constructor(
    scene: Phaser.Scene,
    map: GameMap,
    groundLayer: GroundLayer,
    pieceImages: Phaser.GameObjects.Image[],
    private readonly shadows: GroundShadows,
    sky: SkyWatch,
    floatNow: () => WaterFloat | undefined,
  ) {
    const { ground } = groundLayer
    const waterLife = new WaterLife(scene, ground, GROUND_TERRAIN.water)
    this.occlusion = new OcclusionFade(pieceImages, pieceCoversPoint, new OcclusionCutout(scene))
    this.grass = new GrassBends(scene, pieceImages)
    this.lighting = new WorldLighting(scene, litGroundOfMap(map, ground), DEBUG_HOUR)
    this.lighting.coverWith(this.occlusion)
    // Placed lights move and disappear with their decoration.
    this.lighting.addPieceLights(
      pieceImages.filter(
        (image, index) =>
          !isBuildingFrame(image.name) &&
          (!isDecorationId(image.name) || map.pieces[index]!.id < PLACED_PIECE_FIRST_ID),
      ),
    )
    this.buildingLights = new BuildingLights(this.lighting)
    this.water = PaintedWater.over(scene, groundLayer, this.lighting, floatNow)
    this.ambient = new AmbientLife(scene, pieceImages, { bank: waterLife.bank })
    this.weather = new Weather({
      scene,
      sky,
      pieces: pieceImages,
      lighting: this.lighting,
      grass: this.grass,
      ambient: this.ambient,
      ground: groundLayer,
    })
  }

  /** The farmer joins the scene: they carry light and show through the pieces that hide them. */
  addFarmer(scene: Phaser.Scene, sprite: Phaser.GameObjects.Sprite): void {
    this.lighting.carry(sprite)
    this.farmerGhost = new FarmerGhost(scene, sprite)
  }

  /** Crops butterflies visit (AmbientLife.setBlooms). */
  setBlooms(blooms: () => readonly Phaser.GameObjects.Image[]): void {
    this.ambient.setBlooms(blooms)
  }

  shakeLoose(tree: Phaser.GameObjects.Image): void {
    this.ambient.shakeLoose(tree)
  }

  /** The hour's light, ambient life and shadows move on; the grass bends under every foot in `feet`. */
  update(deltaMs: number, farmer: Phaser.GameObjects.Sprite, feet: readonly Foot[], now: number): void {
    this.occlusion.update(deltaMs, farmer.x, farmer.y)
    this.farmerGhost?.update(this.occlusion.hidingFarmer)
    this.grass.update(feet)
    this.weather.update(deltaMs, now, this.lighting.hour.minute, feet)
    this.lighting.update(now)
    this.water?.update(deltaMs, { ...this.lighting.hour, ...this.weather.overWater })
    this.ambient.update(this.lighting.hour, deltaMs)
    this.shadows.update(this.lighting.hour.minute, this.lighting.hour)
  }
}
