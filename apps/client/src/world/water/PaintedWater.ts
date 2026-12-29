import type Phaser from 'phaser'
import { GROUND_TILESET_TEXTURE_KEY } from '../../constants/assets'
import { DEPTH } from '../../constants/depth'
import { WATER_KINDS, WATER_MIRROR, type WaterKind } from '../../constants/water'
import type { GroundLayer } from '../GroundLayer'
import type { WorldLighting } from '../WorldLighting'
import { isFigure } from './MirroredPeople'
import { isStandingPiece, StandingMirror } from './StandingMirror'
import { tileMasksOf } from './tilePixels'
import { mirroredLamps, WaterLamps } from './WaterLamps'
import type { WaterSky } from './waterLook'
import { hiddenCells, isWaterAt, mapWater, type WaterMap } from './waterMap'
import { WaterLitter } from './WaterLitter'
import { WaterPicture } from './WaterPicture'
import { floatRings, type WaterFloat, type WaterRing } from './waterRings'

/**
 * A map's streams, painted (Lucas 2026-12-24): bands of a few tones that slide past each other, with the banks, the
 * people on them and their lamps mirrored. Looks only: where one may fish or walk is the map's.
 */
export class PaintedWater {
  /** Water of the map, painted over its tiles (the ones it hides are no longer drawn); undefined on a map with none. */
  static over(
    scene: Phaser.Scene,
    groundLayer: GroundLayer,
    lighting: WorldLighting,
    floatNow: () => WaterFloat | undefined = () => undefined,
    kind: WaterKind = WATER_KINDS.stream,
    extend?: (map: WaterMap) => WaterMap,
  ): PaintedWater | undefined {
    const sheet = scene.textures.get(GROUND_TILESET_TEXTURE_KEY).getSourceImage() as HTMLImageElement
    const masks = tileMasksOf(sheet)
    const water = mapWater(groundLayer.ground, masks)
    if (!water) return undefined
    groundLayer.leaveOut(hiddenCells(groundLayer.ground, masks))
    return new PaintedWater(scene, extend?.(water) ?? water, lighting, floatNow, kind)
  }

  private readonly picture: WaterPicture
  private readonly standing: StandingMirror
  private readonly lamps: WaterLamps
  private readonly litter: WaterLitter
  private sinceScanMs: number = WATER_MIRROR.scanMs

  private constructor(
    private readonly scene: Phaser.Scene,
    private readonly water: WaterMap,
    lighting: WorldLighting,
    /** The player's own float while it lies on the water. */
    private readonly floatNow: () => WaterFloat | undefined,
    kind: WaterKind,
  ) {
    this.standing = new StandingMirror(water)
    this.lamps = new WaterLamps(lighting)
    this.picture = new WaterPicture(scene, water, DEPTH.water, kind)
    this.litter = new WaterLitter(scene, kind.litter)
  }

  /** The exact land/water boundary used by the shader, in world pixels. */
  isWaterAt(x: number, y: number): boolean {
    return isWaterAt(this.water, x, y)
  }

  /** Coalesce changes hidden by a moving wave before its next frame reveals the mirror. */
  recheckBanks(): void {
    this.sinceScanMs = WATER_MIRROR.scanMs
  }

  /** Once a frame, after the light. */
  update(deltaMs: number, sky: WaterSky, rings: readonly WaterRing[] = []): void {
    this.sinceScanMs += deltaMs
    if (this.sinceScanMs >= WATER_MIRROR.scanMs) this.scanBanks()
    this.litter.update(this.picture.clock)
    this.picture.update(deltaMs, () => {
      const float = this.floatNow()
      return {
        sky,
        litter: this.litter.afloat,
        lamps: this.lamps.lamps,
        rings: float ? floatRings(float, this.picture.clock) : rings,
        float,
      }
    })
  }

  /** Looks over what stands and who walks on the map now. */
  private scanBanks(): void {
    this.sinceScanMs = 0
    const { list } = this.scene.children
    const pieces = list.filter(isStandingPiece)
    if (this.standing.update(pieces)) this.picture.mapChanged()
    this.lamps.update(mirroredLamps(pieces, this.water))
    this.picture.people.watch(list.filter(isFigure))
  }
}
