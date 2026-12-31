import { type EnterReply, type GameMap, INTERIOR_MAP, type InteriorId, TILE_HALF_WIDTH, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import type { ViewStretch } from '../../view/PixelCamera'
import { BarnRoom } from '../BarnRoom'
import type { CoopActions } from '../CoopActions'
import type { EstufaRoom } from '../EstufaRoom'
import type { BuildingDoors } from './BuildingDoors'
import type { HouseStay } from './HouseStay'
import type { InteriorParts } from './InteriorParts'
import { RoomMaker } from './RoomMaker'

/** Room left at the sides of an animals' room in a narrow view. */
const SIDE_MARGIN_PX = 30
/** The middle of an animals' room, where the view rests: art px across for each tile, and down from its top corner. */
const MIDDLE_X_PER_TILE = 16
const MIDDLE_Y = 60

/** The room he is in: the farmhouse's, the greenhouse's or the animals', none in the yard. Which it is, and its size on the screen. */
export class RoomOnShow {
  greenhouse?: EstufaRoom
  private readonly maker: RoomMaker

  constructor(
    private readonly parts: InteriorParts,
    readonly house: HouseStay,
    /** Whoever works in an animals' room holds it. */
    private readonly coop: CoopActions,
    private readonly doors: BuildingDoors,
  ) {
    this.maker = new RoomMaker(parts)
  }

  /** Which room it is; undefined in the yard. */
  get area(): InteriorId | undefined {
    if (this.greenhouse) return INTERIOR_MAP.estufa
    if (this.coop.room) return this.coop.room instanceof BarnRoom ? INTERIOR_MAP.barn : INTERIOR_MAP.coop
    return this.house.room && INTERIOR_MAP.house
  }

  get map(): GameMap | undefined {
    return this.greenhouse?.map ?? this.coop.room?.map ?? this.house.room?.map
  }

  /** The picture of its own door's sill; the greenhouse has none. */
  get sill(): Phaser.GameObjects.Image | undefined {
    return this.coop.room?.sill ?? this.house.room?.sill
  }

  open(area: InteriorId | undefined, arrivals: EnterReply['arrivals']): void {
    if (area === INTERIOR_MAP.house) this.house.open()
    else if (area === INTERIOR_MAP.estufa) this.greenhouse = this.maker.greenhouse(this.doors.greenhouseSide)
    else if (area === INTERIOR_MAP.barn) this.coop.room = this.maker.barn(this.doors.size, arrivals)
    else if (area === INTERIOR_MAP.coop) this.coop.room = this.maker.coop(this.doors.size)
  }

  close(): void {
    this.greenhouse?.destroy()
    this.greenhouse = undefined
    this.coop.clear()
    this.coop.room?.destroy()
    this.coop.room = undefined
    this.house.close()
  }

  /** Whether a room's tile point is on the greenhouse's beds, which are worked as the garden's are. */
  isOnBeds({ x, y }: Vec2): boolean {
    const { greenhouse } = this
    return !!greenhouse && x >= 1 && y >= 1 && x < greenhouse.side + 1 && y < greenhouse.side + 1
  }

  /** The size it is drawn at: an animals' room shrinks to fit a narrow phone. */
  scaleFor(viewWidth: number): number {
    const { map } = this
    if (!map) return 1
    if (this.house.room) return this.house.room.scaleFor(viewWidth)
    return Math.min(1, viewWidth / ((map.widthTiles + map.heightTiles) * TILE_HALF_WIDTH + SIDE_MARGIN_PX))
  }

  /** The house's room is followed across; an animals' room is seen whole, so the view rests on its middle. */
  viewStretch(scale: number): ViewStretch | undefined {
    const { map } = this
    if (!map) return undefined
    const { width, zoom } = this.parts.scene.cameras.main
    if (this.house.room) return this.house.room.viewStretch(width / zoom, scale)
    const middle = (map.widthTiles - map.heightTiles + 1) * MIDDLE_X_PER_TILE * scale
    return { left: middle, right: middle, y: MIDDLE_Y * scale }
  }

  fit(scale: number): void {
    this.house.room?.fit(scale)
    this.coop.room?.fit(scale)
    this.greenhouse?.fit(scale)
  }

  update(scale: number): void {
    this.greenhouse?.update()
    this.coop.room?.update(this.parts.lighting.hour.minute, scale)
    this.house.bed?.update()
  }
}
