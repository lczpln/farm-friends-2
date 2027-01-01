import {
  atDensity,
  type BuiltCoop,
  ESTUFA_SIDES,
  INTERIOR_MAP,
  isBarnFrame,
  livestockEntrance,
  type MapPiece,
  moveHouseDoor,
  parseRepairsView,
  tileToWorld,
  type Vec2,
  vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { PIECES_ATLAS_KEY } from '../../constants/assets'
import { DOOR_SHAKE_ART_PX, DOOR_SHAKE_MS } from '../../constants/interiors'
import { buildingDoor } from '../../world/PieceLayer'
import { keepOver } from '../../world/hangOnPiece'
import { pieceCoversPoint } from '../../world/pieceOpacity'
import type { InteriorParts } from './InteriorParts'
import type { GreenhouseSide } from './RoomMaker'

type Image = Phaser.GameObjects.Image
type LivestockId = typeof INTERIOR_MAP.barn | typeof INTERIOR_MAP.coop
type Entrance = ReturnType<typeof livestockEntrance>

const HOUSE_FRAME = 'casa-pedra'
const COOP_FRAME_PREFIX = 'galinheiro_'

/** The farmhouse's door draws this far over its front. */
const DOOR_OVER_HOUSE = 0.01

/** The doors in the yard, the farmhouse's and those of the buildings the owner put up: which one was tapped, and how it moves. */
export class BuildingDoors {
  /** The farmhouse's door, shut: its front already has it painted, so it is only seen while it moves or is picked out. */
  readonly house: Image
  /** The coop or the barn he goes into. */
  private building?: { panel: Image; size: BuiltCoop; entry: Entrance }
  private greenhouse?: { panel: Image; entry: Entrance }
  private houseAt: Vec2

  constructor(private readonly parts: InteriorParts) {
    const { scene } = parts
    const house = this.housePiece()
    this.houseAt = vec2(house.position.x, house.position.y)
    const at = tileToWorld(house.position.x, house.position.y, vec2())
    this.house = scene.add.image(at.x, at.y, PIECES_ATLAS_KEY, 'casa-porta_closed').setVisible(false)
    keepOver(parts.yardImages[parts.yard.pieces.indexOf(house)]!, this.house, DOOR_OVER_HOUSE)
  }

  /** The way into the building that was picked out; none for the farmhouse, whose door is the map's. */
  get door(): Entrance['door'] | undefined {
    return (this.greenhouse ?? this.building)?.entry.door
  }

  /** The picture of the door that was picked out. */
  get panel(): Image {
    return this.greenhouse?.panel ?? this.building?.panel ?? this.house
  }

  /** The size of the coop or the barn he goes into. */
  get size(): BuiltCoop | undefined {
    return this.building?.size
  }

  /** The side of the greenhouse's garden as its renovations left it; none while it is a ruin. */
  get greenhouseSide(): GreenhouseSide | undefined {
    const { session, room } = this.parts
    const levels = session.canWork ? session.store.doc.repairs : parseRepairsView(room.state.repairs).levels
    return ESTUFA_SIDES[(levels.estufa ?? 0) - 1]
  }

  private housePiece(): MapPiece {
    return this.parts.yard.pieces.find((p) => p.piece === HOUSE_FRAME)!
  }

  /** The owner moved the farmhouse. */
  moved(at: Vec2): void {
    moveHouseDoor(this.parts.yard, this.houseAt, at)
    this.houseAt = vec2(at.x, at.y)
    const pos = tileToWorld(at.x, at.y, vec2())
    this.house.setPosition(pos.x, pos.y)
  }

  /** No building is picked out any more. */
  forget(): void {
    this.building = undefined
    this.greenhouse = undefined
  }

  /** Picks out the building of a piece when the world point is on its door. */
  pick(piece: MapPiece, image: Image, worldX: number, worldY: number): boolean {
    if (piece.piece === 'estufa_quebrada' && this.greenhouseSide && pieceCoversPoint(image, worldX, worldY)) {
      this.greenhouse = { panel: image, entry: livestockEntrance(piece.position, INTERIOR_MAP.estufa) }
      return true
    }
    const isBarn = isBarnFrame(piece.piece)
    if (!isBarn && !piece.piece.startsWith(COOP_FRAME_PREFIX)) return false
    const panel = buildingDoor(image)
    if (!panel?.visible || !pieceCoversPoint(panel, worldX, worldY)) return false
    this.enterBy(piece, panel, isBarn ? INTERIOR_MAP.barn : INTERIOR_MAP.coop)
    return true
  }

  /** He is in the coop or the barn with no door tapped, as when he comes back to the game in there. */
  pickFor(area: LivestockId): void {
    if (this.building) return
    const { yard, yardImages } = this.parts
    // The size is the building's on this farm: a visitor's own doc speaks of their own.
    const index = yard.pieces.findIndex(({ piece }) =>
      area === INTERIOR_MAP.barn ? isBarnFrame(piece) : piece.startsWith(COOP_FRAME_PREFIX),
    )
    const piece = yard.pieces[index]
    const panel = piece && buildingDoor(yardImages[index]!)
    if (piece && panel) this.enterBy(piece, panel, area)
  }

  private enterBy(piece: MapPiece, panel: Image, area: LivestockId): void {
    const size = Number(piece.piece.split('_')[1]) as BuiltCoop
    this.building = { panel, size, entry: livestockEntrance(piece.position, area) }
  }

  /** Swings the door open; the returned call shuts it. The greenhouse's glass door has no drawing of its own. */
  open(): () => void {
    const panel = this.building?.panel ?? this.house
    const prefix = this.framePrefix()
    panel.setFrame(prefix + 'open').setVisible(true)
    return () => panel.setFrame(prefix + 'closed').setVisible(panel !== this.house)
  }

  private framePrefix(): string {
    if (!this.building) return 'casa-porta_'
    return this.building.entry.door.targetMap === INTERIOR_MAP.barn ? 'celeiro-porta_' : 'galinheiro-porta_'
  }

  /** The farmhouse's door shakes under a knock. */
  shake(): void {
    const { scene } = this.parts
    const { x, y, depth, frame } = this.house
    const offset = atDensity(DOOR_SHAKE_ART_PX)
    // An independent overlay keeps simultaneous knocks from moving the selection or an opening door.
    const panel = scene.add.image(x - offset, y, PIECES_ATLAS_KEY, frame.name).setDepth(depth + 0.01)
    scene.time.delayedCall(DOOR_SHAKE_MS / 2, () => panel.setX(x + offset))
    scene.time.delayedCall(DOOR_SHAKE_MS, () => panel.destroy())
  }
}
