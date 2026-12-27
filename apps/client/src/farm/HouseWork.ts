import {
  FARM_PIECE,
  houseWorkSite,
  REPAIR_ID,
  type GameMap,
  type HouseWorkSite,
  type MapPiece,
  type Vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { HOUSE_SCAFFOLD_ID, houseScaffoldFrame } from '../constants/carpentry'
import { REPAIR_TARGET_PREFIX } from '../constants/interaction'
import type { GroundShadows } from '../world/GroundShadows'
import { addPieceImage, shadowStampOf } from '../world/PieceLayer'

/** What the farmhouse's renovation needs from the farm (#201). */
export interface HouseWorkParts {
  scene: Phaser.Scene
  map: GameMap
  images: readonly Phaser.GameObjects.Image[]
  /** Where Tio comes in: he must be able to walk to his spot from here. */
  gate: Vec2
  shadows: GroundShadows
  /** A piece joins the things one taps, under its own target or this one... */
  tappable: (piece: MapPiece, image: Phaser.GameObjects.Image, target?: string) => void
  /** ...and leaves them. */
  untappable: (piece: MapPiece) => void
}

const TARGET = REPAIR_TARGET_PREFIX + REPAIR_ID.casa

/**
 * The farmhouse's renovation as the farm shows it (#201): the scaffold beside the house, wherever it stands today, and
 * the time left on a tap on either. The house itself keeps its looks and its door.
 */
export class HouseWork {
  private planned?: HouseWorkSite
  private scaffold?: { piece: MapPiece; image: Phaser.GameObjects.Image }
  private working = false

  constructor(private readonly parts: HouseWorkParts) {}

  /** Where Tio works. Kept for the whole job, so weeds growing meanwhile never move him. */
  get site(): HouseWorkSite {
    const { map, gate } = this.parts
    return (this.planned ??= houseWorkSite(map, this.house, gate))
  }

  /** What one looks at while he works: the scaffold, or the house itself where there is none. */
  get image(): Phaser.GameObjects.Image {
    const { map, images } = this.parts
    return this.scaffold?.image ?? images[map.pieces.indexOf(this.house)]!
  }

  /** Where dust hides the scaffold as it goes: a cloud a tile of it, or one where Tio hammers without it. */
  get dust(): Vec2[] {
    const { place, scaffold } = this.site
    const clouds = scaffold?.y ?? 1
    return Array.from({ length: clouds }, (_, i) => ({ x: place.x, y: place.y + i - (clouds - 1) / 2 }))
  }

  private get house(): MapPiece {
    return this.parts.map.pieces.find(({ piece }) => piece === FARM_PIECE.house)!
  }

  /** Raises the scaffold when Tio starts, takes it down when he is done. */
  sync(working: boolean): void {
    if (working === this.working) return
    this.working = working
    const { map, images, tappable, untappable } = this.parts
    const { house } = this
    const image = images[map.pieces.indexOf(house)]!
    if (working) {
      tappable(house, image, TARGET)
      this.raise()
      return
    }
    untappable(house)
    tappable(house, image)
    this.takeDown()
    this.planned = undefined
  }

  /** The owner moved things about: whether the work had to go elsewhere. */
  relocate(): boolean {
    const before = this.planned
    this.planned = undefined
    if (!this.working || !before || JSON.stringify(before) === JSON.stringify(this.site)) return false
    this.takeDown()
    this.raise()
    return true
  }

  private raise(): void {
    const { scene, shadows, tappable } = this.parts
    const frame = houseScaffoldFrame(this.site)
    if (!frame) return
    const piece: MapPiece = { id: HOUSE_SCAFFOLD_ID, piece: frame, position: this.site.place, footprint: [] }
    const image = addPieceImage(scene, piece, frame)
    this.scaffold = { piece, image }
    shadows.replace(piece.id, shadowStampOf(image.texture, frame, piece, image.x, image.y))
    tappable(piece, image, TARGET)
  }

  private takeDown(): void {
    if (!this.scaffold) return
    const { piece, image } = this.scaffold
    this.parts.shadows.replace(piece.id, null)
    this.parts.untappable(piece)
    image.destroy()
    this.scaffold = undefined
  }
}
