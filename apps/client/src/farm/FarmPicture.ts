import {
  applyTilesToGround,
  farmGrowth,
  farmMapFileOf,
  fieldZoneOrigin,
  gardenSizeFor,
  removeStarterSoil,
  repairOfFrame,
  repairLevelOf,
  SECOND_BICA_ID,
  wildSpotsOf,
  withLayout,
  type FieldOrigin,
  type Ground,
  type PlacementFarm,
  type WildSpots,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { farmMapKey } from '../constants/assets'
import { FENCE_PIECE_FIRST_ID } from '../constants/fence'
import { stand } from '../edit/MoveView'
import type { ViewedPlace } from '../mapViewer/viewedPlace'
import { layTiledMap, type LaidMap } from '../scenes/base/layTiledMap'
import type { PlayerStore } from '../state/PlayerStore'
import { addPieceImage } from '../world/PieceLayer'
import { farmPieceArtFrame, pieceNameOf } from '../world/pieceName'
import { CropLayer } from './CropLayer'
import { dressFarm } from './farmBiome'
import { FarmWilds } from './FarmWilds'
import { fencePieceOf } from './fence/FenceLayer'
import { GardenFence, type FenceHooks } from './GardenFence'
import { repairLook, wearRepair } from './repairLook'

type Furnished = Parameters<NonNullable<ViewedPlace['furnish']>>[0]

/** The fences of a picture never grow. */
const STILL_FENCE: FenceHooks = { landed: () => {}, grew: () => {}, moved: () => {} }

/** One's own farm as its doc says it is now, to look at from anywhere (`mapViewer`): nobody on it, nothing to work. */
export class FarmPicture implements ViewedPlace {
  readonly artFrame = farmPieceArtFrame
  private ground!: Ground
  private wilds!: WildSpots
  private fieldOrigin: FieldOrigin | undefined

  constructor(private readonly store: PlayerStore) {}

  readonly now = (): number => this.store.now()

  /** The farm as the rules read it, over the untouched map. */
  get farm(): PlacementFarm {
    const { ground, wilds, fieldOrigin, store } = this
    return { doc: store.doc, now: store.now(), ground, wilds, ...(fieldOrigin && { fieldOrigin }) }
  }

  lay(scene: Phaser.Scene): LaidMap {
    const { doc } = this.store
    const { key, map, ground } = layTiledMap(scene, farmMapKey(farmMapFileOf(doc.farm.biome)))
    this.ground = ground
    this.wilds = wildSpotsOf(map)
    this.fieldOrigin = fieldZoneOrigin(map)
    removeStarterSoil(ground, doc.layout)
    applyTilesToGround(ground, doc, this.now())
    const laid = withLayout(map, doc.layout)
    // The wild things change their pieces as they stand: the rules keep the map as drawn.
    return { key, ground, map: { ...laid, pieces: laid.pieces.map((piece) => ({ ...piece })) } }
  }

  furnish(stage: Furnished): void {
    const { store, ground, wilds } = this
    const { doc } = store
    const { scene, map, images, shadows, groundLayer } = stage
    dressFarm(scene, doc.farm.biome, ground, groundLayer, images)
    new CropLayer(scene).sync(doc.tiles, store.now(), farmGrowth(doc))
    const session = { store, ground, wilds }
    new FarmWilds(map, session, images, shadows, FarmWilds.fromDoc(session), scene)
    this.standRepairs(stage)
    this.standFences(stage)
  }

  private standRepairs({ map, images, shadows }: Furnished): void {
    const { doc } = this.store
    const planted = Object.values(doc.estufa ?? {}).filter(({ crop }) => crop).length
    map.pieces.forEach((piece, index) => {
      const image = images[index]
      const repair = image && repairOfFrame(pieceNameOf(image))
      if (!repair) return
      const level = piece.id === SECOND_BICA_ID ? (doc.layout.secondGarden?.bica ?? 0) : repairLevelOf(doc, repair)
      wearRepair(image, piece, repairLook(repair, level, planted), shadows)
    })
  }

  private standFences({ scene, map, shadows }: Furnished): void {
    const { doc } = this.store
    const { secondGarden, fence = [] } = doc.layout
    const first = fieldZoneOrigin(map)
    if (first) new GardenFence(scene, first, shadows, gardenSizeFor(doc), STILL_FENCE)
    if (secondGarden) new GardenFence(scene, secondGarden, shadows, gardenSizeFor(doc, 'second'), STILL_FENCE, 'second')
    fence.forEach((run, index) => {
      const piece = fencePieceOf(run, FENCE_PIECE_FIRST_ID + index)
      stand(addPieceImage(scene, piece), piece, shadows)
    })
  }
}
