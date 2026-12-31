import { doorAt, type GameMap, tileToWorld, type Vec2, vec2 } from '@ff2/shared'
import { ACTION } from '../../constants/interaction'
import type { OwnFarmer } from '../../interaction/Interactable'
import { pieceCoversPoint } from '../../world/pieceOpacity'
import type { CheesePress } from '../CheesePress'
import type { CoopActions } from '../CoopActions'
import type { Stove } from '../Stove'
import type { BuildingDoors } from './BuildingDoors'
import type { InteriorParts } from './InteriorParts'
import type { PlacedInRoom } from './PlacedInRoom'
import type { RoomOnShow } from './RoomOnShow'

export interface InteriorTapsParts {
  farm: InteriorParts
  shown: RoomOnShow
  doors: BuildingDoors
  placed: PlacedInRoom
  coop: CoopActions
  press: CheesePress
  stove: Stove
  showDoor: () => void
  scale: () => number
  /** The player's own farmer where a world point is on them. */
  ownFarmer: (x: number, y: number) => OwnFarmer | undefined
}

/** What a tap in a building is on, and on a building's door or a machine in the yard. */
export class InteriorTaps {
  constructor(private readonly parts: InteriorTapsParts) {}

  /** False leaves the tap to the yard or to the greenhouse's beds. */
  tap(at: Vec2, worldX: number, worldY: number): boolean {
    const { farm, shown, coop, doors, placed } = this.parts
    const scale = this.parts.scale()
    const tile = vec2(at.x / scale, at.y / scale)
    const isInside = !!shown.map
    const isOnDoor = !!doorAt(shown.map ?? farm.yard, tile)?.interior
    if (!isInside) {
      const taken = this.tapYard(worldX, worldY)
      if (taken !== undefined) return taken
    }
    if (!isOnDoor && shown.isOnBeds(tile)) return false
    const station = coop.room?.hit(worldX, worldY, scale)
    if (station) {
      coop.station(station)
      return true
    }
    if (coop.holding) {
      if (isInside && placed.select(worldX, worldY)) return true
      coop.clear()
      coop.putAway()
      return true
    }
    if (!isInside && !isOnDoor && !pieceCoversPoint(doors.house, worldX, worldY)) return false
    this.tapRoom(tile, isOnDoor, worldX, worldY)
    return true
  }

  /** The first building or machine of the yard under the finger; undefined when it is on none. */
  private tapYard(worldX: number, worldY: number): boolean | undefined {
    const { farm, doors, press, placed, coop, showDoor } = this.parts
    const { yard, yardImages, session } = farm
    doors.forget()
    for (const [i, piece] of yard.pieces.entries()) {
      const image = yardImages[i]
      if (!image?.visible) continue
      if (doors.pick(piece, image, worldX, worldY)) {
        showDoor()
        return true
      }
      const isMachine = piece.piece === 'prensa' || piece.piece === 'moedor' || piece.piece === 'silo'
      if (!isMachine || !session.canWork || !pieceCoversPoint(image, worldX, worldY)) continue
      if (piece.piece === 'prensa') return press.show(piece, image)
      if (piece.piece === 'moedor') return placed.showIdleMill({ piece, image })
      coop.showSilo(piece, image)
      return true
    }
    return undefined
  }

  private tapRoom(tile: Vec2, isOnDoor: boolean, worldX: number, worldY: number): void {
    const { farm, shown, stove, placed, showDoor } = this.parts
    const { bubbles } = farm
    const { map } = shown
    const { bed } = shown.house
    const isResting = !!bed?.resting
    if (bed?.skip()) return
    if (!isResting && stove.takeAt(worldX, worldY)) return
    if (map && !isResting && placed.select(worldX, worldY)) return
    if (bubbles.isOpen) bubbles.close()
    else if (bed && (isResting || bed.hit(worldX, worldY))) bed.show()
    else if (stove.select(worldX, worldY)) return
    else if (isOnDoor || !map) showDoor()
    else if (this.isOnFloor(tile, map)) this.showFloor(tile, worldX, worldY)
  }

  /** The room's last row is its door's. */
  private isOnFloor({ x, y }: Vec2, { widthTiles, heightTiles }: GameMap): boolean {
    return x >= 0 && y >= 0 && x < widthTiles && y < heightTiles - 1
  }

  private showFloor(tile: Vec2, worldX: number, worldY: number): void {
    const scale = this.parts.scale()
    this.parts.farm.bubbles.show({
      target: 'ground',
      anchor: tileToWorld(tile.x * scale, tile.y * scale, vec2()),
      tile,
      actions: [ACTION.walk],
      farmer: this.parts.ownFarmer(worldX, worldY),
    })
  }
}
