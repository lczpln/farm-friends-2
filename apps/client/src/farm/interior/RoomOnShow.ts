import { type EnterReply, type GameMap, INTERIOR_MAP, type InteriorId, type Vec2 } from '@ff2/shared'
import type Phaser from 'phaser'
import type { ViewStretch } from '../../view/PixelCamera'
import { BarnRoom } from '../rooms/BarnRoom'
import type { CoopActions } from '../CoopActions'
import type { EstufaRoom } from '../rooms/EstufaRoom'
import type { FarmRoom } from '../rooms/FarmRoom'
import type { BuildingDoors } from './BuildingDoors'
import type { HouseStay } from './HouseStay'
import type { InteriorParts } from './InteriorParts'
import { RoomMaker } from './RoomMaker'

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

  private get room(): FarmRoom | undefined {
    return this.greenhouse ?? this.coop.room ?? this.house.room
  }

  /** Which room it is; undefined in the yard. */
  get area(): InteriorId | undefined {
    if (this.greenhouse) return INTERIOR_MAP.estufa
    if (this.coop.room) return this.coop.room instanceof BarnRoom ? INTERIOR_MAP.barn : INTERIOR_MAP.coop
    return this.house.room && INTERIOR_MAP.house
  }

  get map(): GameMap | undefined {
    return this.room?.map
  }

  /** The picture of its own door's sill; the greenhouse has none. */
  get sill(): Phaser.GameObjects.Image | undefined {
    return this.room?.sill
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

  /** The size it is drawn at in a view this wide; the yard's is 1. */
  scaleFor(viewWidth: number): number {
    return this.room?.scaleFor(viewWidth) ?? 1
  }

  /** Where the view rests in it; undefined in the yard. */
  viewStretch(): ViewStretch | undefined {
    const { width, zoom } = this.parts.scene.cameras.main
    return this.room?.viewStretch(width / zoom)
  }

  fit(scale: number): void {
    this.room?.fit(scale)
  }

  update(): void {
    this.room?.update(this.parts.lighting.hour.minute)
    this.house.bed?.update()
  }
}
