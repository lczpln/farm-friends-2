import {
  doorCentre,
  type EnterReply,
  type GameMap,
  GREENHOUSE_UPGRADE_LINE,
  houseTierOf,
  INTERIOR_MAP,
  type InteriorId,
  isInteriorMap,
  type Knocked,
  MAP_ID,
  parseFarmLayout,
  pressesView,
  type PressView,
  roomCollision,
  tileToWorld,
  TRAVEL_MSG,
  type Vec2,
  vec2,
} from '@ff2/shared'
import type Phaser from 'phaser'
import { SOUND } from '../../constants/audio'
import { DEPTH } from '../../constants/depth'
import { ACTION, BUBBLE_ARC_RADIUS, BUBBLE_RADIUS } from '../../constants/interaction'
import { DOOR_OPEN_MS, ROOM_LAYER } from '../../constants/interiors'
import type { OwnFarmer } from '../../interaction/Interactable'
import { onRoomMessage } from '../../net/onRoomMessage'
import { sendIfOpen } from '../../net/sendIfOpen'
import { showFarmSign } from '../../ui/PlaceSign'
import { CheesePress } from '../CheesePress'
import { CoopActions } from '../CoopActions'
import type { EstufaRoom } from '../rooms/EstufaRoom'
import type { RoomPiece } from '../rooms/FarmRoom'
import { Stove } from '../Stove'
import { BuildingDoors } from './BuildingDoors'
import { DoorKnock } from './DoorKnock'
import { HouseStay } from './HouseStay'
import { type InteriorParts, ROOM_DEPTH } from './InteriorParts'
import { InteriorTaps } from './InteriorTaps'
import { PlacedInRoom } from './PlacedInRoom'
import { RoomBackdrop } from './RoomBackdrop'
import { RoomLights } from './RoomLights'
import { RoomOnShow } from './RoomOnShow'
import { YardPictures } from './YardPictures'

/** This near the middle of a door he goes through it with no walk. */
const AT_DOOR_TILES = 0.35

/**
 * Going in and out of the farm's buildings, on the same map and with the same walking player: a room covers the yard and
 * its weather, below bubbles and HUD. What stands in a room, its lights, its doors and the knock are parts of their own.
 */
export class FarmInterior {
  readonly press: CheesePress
  readonly coop: CoopActions
  /** The kitchen's stove (#803), wherever the farmer is: it stands in the farmhouse only while he is in there. */
  readonly stove: Stove
  inside = false
  /** The room's images were drawn again: whoever animates them takes the new ones. */
  onPlaced?: () => void
  /** The player's own farmer where a world point is on them. */
  ownFarmer: ((x: number, y: number) => OwnFarmer | undefined) | undefined
  private readonly doors: BuildingDoors
  private readonly knock: DoorKnock
  private readonly placed: PlacedInRoom
  private readonly pictures: YardPictures
  private readonly backdrop: RoomBackdrop
  private readonly lights: RoomLights
  /** The room he is in, if any. */
  private readonly shown: RoomOnShow
  private readonly taps: InteriorTaps
  /** The farm's presses, a friend's as last read from the room. */
  private presses: readonly PressView[] = []
  private pressesRead = ''
  private lastGlassSide?: number
  private scale = 1
  /** The reply or a recovered seat resolves the request. He is passing until the second fade finishes. */
  private awaiting = false
  private passing = false

  constructor(private readonly parts: InteriorParts) {
    const { scene, room, session, ui, effects, space, feedback, bubbles, player, audio, walk, walkBeside } = parts
    this.pictures = new YardPictures(scene, parts.yard, parts.yardImages)
    this.coop = new CoopActions(scene, session, ui, effects, space, bubbles, player, walk, walkBeside)
    this.press = new CheesePress(
      scene,
      session,
      ui,
      space,
      bubbles,
      (tile, run) => this.coop.approach(tile, run),
      (id) => this.imageOf(id),
      () => this.pressesHere(),
    )
    this.placed = new PlacedInRoom(parts, this.press, this.coop)
    this.lights = new RoomLights(parts.lighting, () => ({
      pictures: [...(this.shown.house.room?.images ?? []), ...this.placed.images],
      scale: this.scale,
      isInside: this.inside,
    }))
    this.stove = new Stove({
      scene,
      session,
      ui,
      space,
      feedback,
      player,
      bubbles,
      walkBeside,
      glow: (image, spots) => this.lights.glow(image, spots),
    })
    this.doors = new BuildingDoors(parts)
    this.shown = new RoomOnShow(parts, new HouseStay(parts, this.stove), this.coop, this.doors)
    this.taps = this.makeTaps()
    this.knock = new DoorKnock(
      parts,
      this.doors,
      () => this.inside,
      () => this.passing,
    )
    this.lastGlassSide = this.doors.greenhouseSide
    this.backdrop = new RoomBackdrop(scene)
    // The room's own sounds too: they must be there before anyone goes in and lies down.
    audio.load([SOUND.doorOpen, SOUND.doorClose, SOUND.knock, SOUND.lieDown, SOUND.yawn])
    onRoomMessage<Knocked>(room, TRAVEL_MSG.knocked, (event) => this.knock.knocked(event))
    onRoomMessage<EnterReply>(room, TRAVEL_MSG.entered, (r) => this.entered(r))
    const { location, steal } = session.store.doc
    if (session.canWork && isInteriorMap(location.mapId)) this.place(location.mapId, location)
    // A visitor who left the game in a friend's building comes back inside it.
    else if (!session.canWork && steal.visit?.area) this.place(steal.visit.area, steal.visit)
  }

  // --- Where he is --------------------------------------------------------------------------------------------------------

  get area() {
    return this.shown.area ?? MAP_ID.farm
  }

  get estufa(): EstufaRoom | undefined {
    return this.shown.greenhouse
  }

  /** The map of the room on show; none in the yard. */
  get roomMap(): GameMap | undefined {
    return this.shown.map
  }

  get roomScale(): number {
    return this.scale
  }

  get visitorView() {
    return this.estufa || this.coop.room ? { scale: this.scale, depth: ROOM_DEPTH + ROOM_LAYER.people } : undefined
  }

  /** He is at a door, on his way through it or knocking. */
  get busy(): boolean {
    return this.passing || this.knock.isPlaying
  }

  get guidesView(): boolean {
    return this.shown.house.guidesView
  }

  get changingPose(): boolean {
    return this.shown.house.bed?.animating ?? false
  }

  get resting(): boolean {
    return this.shown.house.bed?.resting ?? false
  }

  rest(sleep: boolean): void {
    this.shown.house.rest(sleep)
  }

  // --- What stands in it ----------------------------------------------------------------------------------------------------

  /** A piece's picture, in the yard or in the building on show. */
  imageOf(id: number): Phaser.GameObjects.Image | undefined {
    return this.inside ? this.placed.get(id)?.image : this.pictures.imageOf(id)
  }

  machine(id: number): RoomPiece | undefined {
    return this.inside ? this.placed.get(id) : undefined
  }

  placedViews(): IterableIterator<RoomPiece> {
    return this.placed.views()
  }

  private pressesHere(): readonly PressView[] {
    const { session, room } = this.parts
    if (session.canWork) this.presses = pressesView(session.store.doc)
    else if (this.pressesRead !== room.state.presses) {
      this.pressesRead = room.state.presses
      this.presses = JSON.parse(this.pressesRead || '[]') as PressView[]
    }
    const { area } = this
    return this.presses.filter(({ map }) => map === area)
  }

  /** The room shows what the owner's layout has in it now. */
  syncPlaced(): void {
    this.placed.clear()
    const { session, room, yard, walker } = this.parts
    const map = this.roomMap
    if (map && !this.estufa) {
      const layout = session.canWork ? session.store.doc.layout : parseFarmLayout(room.state.layout)
      map.collision = roomCollision(map, yard, layout)
      this.placed.lay(layout, this.area)
      this.lights.refresh()
      walker.changeArea(map.collision, ROOM_DEPTH + ROOM_LAYER.walkTarget)
    }
    this.onPlaced?.()
  }

  /** The owner moved the farmhouse. */
  moved(at: Vec2): void {
    this.doors.moved(at)
  }

  // --- A tap --------------------------------------------------------------------------------------------------------------

  private makeTaps(): InteriorTaps {
    const { parts, shown, doors, placed, coop, press, stove } = this
    return new InteriorTaps({
      farm: parts,
      shown,
      doors,
      placed,
      coop,
      press,
      stove,
      showDoor: () => this.showDoor(),
      scale: () => this.scale,
      ownFarmer: (x, y) => this.ownFarmer?.(x, y),
    })
  }

  /** A tap on a building's door or on what is in the room; false leaves it to the yard or the greenhouse's beds. */
  tap(tile: Vec2, worldX: number, worldY: number): boolean {
    return this.taps.tap(tile, worldX, worldY)
  }

  // --- Its door -----------------------------------------------------------------------------------------------------------

  private get passage() {
    const picked = this.inside ? undefined : this.doors.door
    return picked ?? (this.roomMap ?? this.parts.yard).doors.find((d) => d.interior)!
  }

  /** On a friend's farm a private door is knocked on, not opened. */
  private get isShut(): boolean {
    return !!this.passage.private && !this.parts.session.canWork
  }

  showDoor(): void {
    const { bed } = this.shown.house
    if (bed?.resting) return bed.show()
    const door = this.passage
    const tile = doorCentre(door)
    const anchor = tileToWorld(tile.x * this.scale, tile.y * this.scale, vec2())
    const image = this.inside ? (this.shown.sill ?? this.doors.house) : this.doors.panel
    if (!this.inside) {
      const top = image.getTopCenter()
      // The frame also covers the right jamb. Centre the bubble on the wooden panel.
      anchor.x = top.x - 10
      anchor.y = top.y + BUBBLE_ARC_RADIUS - BUBBLE_RADIUS - 4
    }
    this.parts.bubbles.show({
      target: 'door:' + door.name,
      anchor,
      tile,
      actions: [this.isShut ? ACTION.knock : ACTION.enter],
      outline: this.estufa ? { cell: vec2(Math.floor(tile.x), Math.floor(tile.y)) } : { images: [image] },
      // The facade already includes the closed door. Overlay it only while its own rim is needed.
      onSelection: !this.estufa && image === this.doors.house ? (selected) => image.setVisible(selected) : undefined,
    })
  }

  walkThrough(): void {
    const { player, walk } = this.parts
    const door = this.passage
    const at = doorCentre(door)
    const { isShut } = this
    if (isShut && this.knock.isTooSoon) return
    const request = () => (isShut ? this.knock.ask(door.name) : this.askToEnter(door.name))
    if (Math.hypot(at.x - player.position.x, at.y - player.position.y) < AT_DOOR_TILES) request()
    else walk(at.x, at.y, request)
  }

  private askToEnter(door: string): void {
    const { session, player, room } = this.parts
    session.reportPosition(player.position, player.facing, false)
    this.awaiting = this.passing = sendIfOpen(room, TRAVEL_MSG.enter, { door })
  }

  private entered(reply: EnterReply): void {
    if (!this.awaiting) return
    this.awaiting = false
    const { audio, scene, session } = this.parts
    const area = isInteriorMap(reply.area) ? reply.area : undefined
    if (reply.refused || this.inside === !!area) {
      this.passing = false
      audio.play(SOUND.denied)
      return
    }
    audio.play(SOUND.doorOpen)
    const isGlass = !!this.estufa || area === INTERIOR_MAP.estufa
    const shut = isGlass ? undefined : this.doors.open()
    this.backdrop.throughDark(
      DOOR_OPEN_MS,
      () => {
        this.place(area, reply, reply.arrivals)
        audio.play(SOUND.doorClose)
      },
      () => {
        shut?.()
        if (!this.inside) this.doors.forget()
        this.passing = false
        showFarmSign(scene, session, reply.area)
      },
    )
  }

  // --- The room on show -----------------------------------------------------------------------------------------------------

  /** Puts a room on show with him in it, or the yard again. */
  private place(area: InteriorId | undefined, at: Vec2, arrivals?: EnterReply['arrivals']): void {
    const { session, player, walker, overlay, yard } = this.parts
    const isInside = !!area
    this.shown.close()
    this.pictures.show()
    // The farmhouse's room leaves the yard drawn behind its dark.
    if (area && area !== INTERIOR_MAP.house) this.pictures.hide()
    if (area === INTERIOR_MAP.barn || area === INTERIOR_MAP.coop) this.doors.pickFor(area)
    this.shown.open(area, arrivals)
    this.inside = isInside
    if (session.canWork) session.enterArea?.({ mapId: area ?? MAP_ID.farm, x: at.x, y: at.y }, this.roomMap)
    this.syncPlaced()
    this.fit()
    this.greetGreenhouse()
    const map = this.roomMap ?? yard
    overlay.draw(map, this.scale)
    this.backdrop.show(isInside)
    walker.changeArea(map.collision, isInside ? ROOM_DEPTH + ROOM_LAYER.walkTarget : DEPTH.groundMarkers)
    player.floorDepth = isInside ? ROOM_DEPTH + ROOM_LAYER.footShadow : undefined
    player.placeAt(at.x, at.y)
    player.face(at.x, at.y + (isInside ? -1 : 1))
    if (!isInside) player.setRaised(undefined)
    walker.snapCamera()
  }

  /** A greenhouse that grew since he was last in it shows its new beds. */
  private greetGreenhouse(): void {
    const { estufa, lastGlassSide } = this
    if (!estufa) return
    if (lastGlassSide && estufa.side > lastGlassSide) {
      estufa.reveal()
      if (this.parts.session.canWork) this.parts.say(GREENHOUSE_UPGRADE_LINE)
    }
    this.lastGlassSide = estufa.side
  }

  /** A moment of dark, and the farmhouse has the part Tio Cedinho finished. His show outside waits until the owner goes out. */
  private growHouse(): void {
    const { bubbles, player, session } = this.parts
    const level = houseTierOf(session.store.doc)
    this.passing = true
    bubbles.close()
    this.backdrop.throughDark(
      0,
      () => {
        this.place(INTERIOR_MAP.house, player.position)
        this.shown.house.revealNewPart()
      },
      () => {
        this.passing = false
        this.shown.house.sayNewPart(level)
      },
    )
  }

  /** Shrink only the room on narrow phones. The HUD stays at the same scale, and walking still uses local tiles. */
  private fit(): void {
    const { scene, walker } = this.parts
    this.scale = this.shown.scaleFor(scene.cameras.main.width)
    this.shown.fit(this.scale)
    this.placed.fit(this.scale)
    walker.setAreaScale(this.scale)
    walker.frameRoom(this.shown.viewStretch())
    this.lights.refresh()
  }

  // --- Each frame -----------------------------------------------------------------------------------------------------------

  update(): void {
    this.press.update()
    this.showNewWork()
    if (this.knock.isPlaying) return this.knock.update()
    if (!this.busy && !this.inside) return
    const camera = this.parts.scene.cameras.main
    this.backdrop.cover(camera)
    if (!this.inside) return
    if (this.scale !== this.shown.scaleFor(camera.width)) {
      this.fit()
      this.parts.overlay.draw(this.roomMap ?? this.parts.yard, this.scale)
    }
    this.updateRoom()
  }

  /** What Tio Cedinho finished on the building he is in shows at once. */
  private showNewWork(): void {
    if (this.busy) return
    if (this.estufa && (this.doors.greenhouseSide ?? 0) > this.estufa.side)
      this.place(INTERIOR_MAP.estufa, this.parts.player.position)
    if (this.shown.house.hasGrown) this.growHouse()
  }

  private updateRoom(): void {
    const { player, walker } = this.parts
    player.setRaised(ROOM_DEPTH + ROOM_LAYER.people + player.sprite.y / this.scale)
    walker.frameRoom(this.shown.viewStretch())
    this.shown.update()
    this.stove.update()
    // The bed moves his picture after he stood in his place, and its blanket covers his shadow with him.
    player.layShadow(!this.shown.house.bed?.covered)
  }
}
