import { showFarmSign } from '../ui/PlaceSign'
import { CheesePress } from './CheesePress'
import { machineActions } from '../edit/machineActions'
import type { Room } from '@colyseus/sdk'
import {
  ESTUFA_SIDES,
  parseRepairsView,
  houseTierOf,
  REPAIR_ID,
  repairWorkingOn,
  GREENHOUSE_UPGRADE_LINE,
  parseFarmLayout,
  roomCollision,
  COOP_FILES,
  BARN_FILES,
  livestockEntrance,
  isInteriorMap,
  isBarnFrame,
  type InteriorId,
  type BuiltCoop,
  roomPlaced,
  isMachineId,
  TOUCH_DECORATIONS,
  type DecorationId,
  type MapPiece,
  type Knocked,
  KNOCK_COOLDOWN_MS,
  pressesView,
  type PressView,
  atDensity,
  moveHouseDoor,
  doorCentre,
  doorAt,
  INTERIOR_MAP,
  MAP_ID,
  loadTiledMap,
  TILE_HALF_WIDTH,
  tileToWorld,
  TRAVEL_MSG,
  vec2,
  type GameMap,
  type TiledMap,
  type Vec2,
  type EnterReply,
  type UsePlace,
} from '@ff2/shared'
import type Phaser from 'phaser'
import type { GameAudio } from '../audio/GameAudio'
import { farmMapKey, PIECES_ATLAS_KEY, FOOT_SHADOW_KEY } from '../constants/assets'
import { BARN_SOUNDS } from '../constants/barn'
import { SOUND } from '../constants/audio'
import { CAMERA_RECENTRE_MS } from '../constants/camera'
import { DEPTH } from '../constants/depth'
import { EFFECT } from '../constants/effects'
import { ACTION, BUBBLE_ARC_RADIUS, BUBBLE_RADIUS } from '../constants/interaction'
import { CHARACTER_CYCLE } from '../constants/character'
import {
  DOOR_SHAKE_ART_PX,
  DOOR_SHAKE_MS,
  KNOCK_INSIDE_DB,
  KNOCK_STEP_MS,
  KNOCK_STEP_LEFT,
  KNOCK_STEP_UP,
  KNOCK_FIRST_MS,
  KNOCK_SECOND_MS,
  KNOCK_END_MS,
  DOOR_OPEN_MS,
  HOUSE_GROWN,
  INTERIOR_FADE_IN_MS,
  INTERIOR_FADE_OUT_MS,
  ROOM_LAYER,
} from '../constants/interiors'
import type { Player } from '../entities/Player'
import type { OwnFarmer } from '../interaction/Interactable'
import type { ActionBubbles } from '../interaction/ActionBubbles'
import { onRoomMessage } from '../net/onRoomMessage'
import { sendIfOpen } from '../net/sendIfOpen'
import type { DebugOverlay } from '../debug/DebugOverlay'
import type { GameFeedback } from '../state/GameFeedback'
import type { WorldLighting } from '../world/WorldLighting'
import { LIGHT_MAP_DEPTH, PIECE_LIGHTS, type PieceLight } from '../constants/lighting'
import { depthOfPiece } from '../world/depth'
import { pieceCoversPoint } from '../world/pieceOpacity'
import { EstufaRoom } from './EstufaRoom'
import { BarnRoom } from './BarnRoom'
import { CoopRoom } from './CoopRoom'
import { HeldViews } from './HeldViews'
import type { OthersDeeds } from './OthersDeeds'
import { CoopActions } from './CoopActions'
import type { FarmUi } from './FarmUi'
import { HouseRoom } from './HouseRoom'
import { repairDoneNote, type Repair } from './repairFinish'
import type { WorkEffects } from './WorkEffects'
import type { ScreenSpace } from './ScreenSpace'
import type { ViewStretch } from '../view/PixelCamera'
import { buildingDoor, addPieceImage } from '../world/PieceLayer'
import { pieceNameOf } from '../world/pieceName'
import { shelterFromWind } from '../world/windBend'
import type { WorldWalker } from '../world/WorldWalker'
import { FarmSleep } from './FarmSleep'
import { Stove } from './Stove'
import type { FarmSession } from './FarmSession'

const ROOM_DEPTH = LIGHT_MAP_DEPTH - 1000

/** The room covers the yard and its weather, below bubbles and HUD. Both use the same walking player. */
export class FarmInterior {
  private readonly hiddenYard: Phaser.GameObjects.GameObject[] = []
  /** The farmhouse's own room and the bed in it, while he is in there. */
  private house?: HouseRoom
  private bed?: FarmSleep
  estufa?: EstufaRoom
  private lastGlassSide?: number
  private glassDoor?: { panel: Phaser.GameObjects.Image; entry: ReturnType<typeof livestockEntrance> }
  private get estufaSide() {
    const levels = this.session.canWork
      ? this.session.store.doc.repairs
      : parseRepairsView(this.room.state.repairs).levels
    return ESTUFA_SIDES[(levels.estufa ?? 0) - 1]
  }
  /** The map of the room on show; none in the yard. */
  get roomMap(): GameMap | undefined {
    return this.estufa?.map ?? this.coop.room?.map ?? this.house?.map
  }
  private readonly yardIndices = new Map<number, number>()
  /** The farm's presses, a friend's as last read from the room. */
  private presses: readonly PressView[] = []
  private pressesRead = ''
  readonly press: CheesePress
  readonly coop: CoopActions
  /** The kitchen's stove (#803), wherever the farmer is: it stands in the farmhouse only while he is in there. */
  readonly stove: Stove
  get area() {
    if (this.estufa) return INTERIOR_MAP.estufa
    return this.inside
      ? this.coop.room instanceof BarnRoom
        ? INTERIOR_MAP.barn
        : this.coop.room
          ? INTERIOR_MAP.coop
          : INTERIOR_MAP.house
      : MAP_ID.farm
  }
  /** A friend's animals, as they were until the owner's hand gets there. */
  private readonly hensShown = new HeldViews<number, { fed: boolean; egg: number }>((i) => this.holds(i))
  private readonly animalsShown = new HeldViews<number, { kind: string; fed: boolean; milk: number }>((i) =>
    this.holds(i),
  )
  private exterior?: { panel: Phaser.GameObjects.Image; size: BuiltCoop; entry: ReturnType<typeof livestockEntrance> }
  private readonly placed = new Map<number, { piece: MapPiece; image: Phaser.GameObjects.Image }>()
  private readonly door: Phaser.GameObjects.Image
  private readonly dark: Phaser.GameObjects.Rectangle
  private readonly veil: Phaser.GameObjects.Rectangle
  private readonly foot: Phaser.GameObjects.Image
  private lights: object[] = []
  /** The fires lit on the room's pictures. */
  private readonly glows = new Map<Phaser.GameObjects.Image, readonly PieceLight[]>()
  /** The room's images were drawn again: whoever animates them takes the new ones. */
  onPlaced?: () => void
  private scale = 1
  private houseAt: Vec2
  /** The reply or a recovered seat resolves the request. Busy stays true until the second fade finishes. */
  private awaiting = false
  private nextKnock = 0
  private step?: { progress: number }
  inside = false
  busy = false
  private showsNewPart = false

  /** The view was sent to the house's new part and is not back yet: nobody is lost, so the farmer's pin stays away. */
  get guidesView(): boolean {
    return this.showsNewPart && this.walker.viewFollows
  }

  /** The player's own farmer where a world point is on them. */
  ownFarmer: ((x: number, y: number) => OwnFarmer | undefined) | undefined

  constructor(
    private scene: Phaser.Scene,
    private room: Room,
    private session: FarmSession,
    private yard: GameMap,
    private player: Player,
    private walker: WorldWalker,
    private bubbles: ActionBubbles,
    private audio: GameAudio,
    private lighting: WorldLighting,
    private overlay: DebugOverlay,
    private say: (message: string) => void,
    private walk: (x: number, y: number, arrive: () => void) => boolean,
    walkBeside: (place: UsePlace, use: () => void) => boolean,
    ui: FarmUi,
    space: ScreenSpace,
    feedback: GameFeedback,
    private yardImages: readonly Phaser.GameObjects.Image[],
    private effects: WorkEffects,
    /** What the others do in here. */
    private readonly deeds: OthersDeeds | undefined,
  ) {
    this.lastGlassSide = this.estufaSide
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
    const glow = (image: Phaser.GameObjects.Image, spots: readonly PieceLight[]) => this.glow(image, spots)
    this.stove = new Stove({ scene, session, ui, space, feedback, player, bubbles, walkBeside, glow })
    const house = yard.pieces.find((p) => p.piece === 'casa-pedra')!
    this.houseAt = vec2(house.position.x, house.position.y)
    const at = tileToWorld(house.position.x, house.position.y, vec2())
    this.door = scene.add
      .image(at.x, at.y, PIECES_ATLAS_KEY, 'casa-porta_closed')
      .setDepth(depthOfPiece(house) + 0.01)
      .setVisible(false)
    this.dark = scene.add.rectangle(0, 0, 1, 1, 0x302322).setScrollFactor(0).setDepth(ROOM_DEPTH).setVisible(false)
    this.veil = scene.add
      .rectangle(0, 0, 1, 1, 0)
      .setScrollFactor(0)
      .setDepth(DEPTH.debugOverlay + 1)
      .setAlpha(0)
    this.foot = scene.add
      .image(0, 0, FOOT_SHADOW_KEY)
      .setAlpha(0.4)
      .setDepth(ROOM_DEPTH + ROOM_LAYER.footShadow)
      .setVisible(false)
    // The room's own sounds too: they must be there before anyone goes in and lies down.
    audio.load([SOUND.doorOpen, SOUND.doorClose, SOUND.knock, SOUND.lieDown, SOUND.yawn])
    onRoomMessage<Knocked>(room, TRAVEL_MSG.knocked, (event) => this.knocked(event))
    onRoomMessage<EnterReply>(room, TRAVEL_MSG.entered, (r) => this.entered(r))
    const { location, steal } = session.store.doc
    if (session.canWork && isInteriorMap(location.mapId)) this.place(location.mapId, location)
    // A visitor who left the game in a friend's building comes back inside it.
    else if (!session.canWork && steal.visit?.area) this.place(steal.visit.area, steal.visit)
  }

  /** A piece's picture, in the yard or in the building on show. */
  imageOf(id: number): Phaser.GameObjects.Image | undefined {
    if (this.inside) return this.placed.get(id)?.image
    // A layout edit can reorder the layer. Only scan the yard when its cached index no longer points at this piece.
    let index = this.yardIndices.get(id)
    if (index === undefined || this.yard.pieces[index]?.id !== id) {
      index = this.yard.pieces.findIndex((p) => p.id === id)
      if (index < 0) return
      this.yardIndices.set(id, index)
    }
    return this.yardImages[index]
  }

  get visitorView() {
    return this.estufa || this.coop.room ? { scale: this.scale, depth: ROOM_DEPTH + ROOM_LAYER.people } : undefined
  }
  get roomScale() {
    return this.scale
  }
  machine(id: number) {
    return this.inside ? this.placed.get(id) : undefined
  }
  placedViews() {
    return this.placed.values()
  }
  private pressesHere(): readonly PressView[] {
    const { session, room, area } = this
    if (session.canWork) this.presses = pressesView(session.store.doc)
    else if (this.pressesRead !== room.state.presses) {
      this.pressesRead = room.state.presses
      this.presses = JSON.parse(this.pressesRead || '[]') as PressView[]
    }
    return this.presses.filter(({ map }) => map === area)
  }
  private holds(place: number): boolean {
    return this.deeds?.holds(place) ?? false
  }
  syncPlaced() {
    for (const { image } of this.placed.values()) image.destroy()
    this.placed.clear()
    const map = this.roomMap
    if (!map || this.estufa) return this.onPlaced?.()
    const layout = this.session.canWork ? this.session.store.doc.layout : parseFarmLayout(this.room.state.layout)
    map.collision = roomCollision(map, this.yard, layout)
    for (const piece of roomPlaced(this.yard, layout, this.area)) {
      const image = addPieceImage(this.scene, piece)
      shelterFromWind(image)
      image.setDepth(ROOM_DEPTH + ROOM_LAYER.people + image.y)
      this.placed.set(piece.id, { piece, image })
    }
    this.fitPlaced()
    this.light()
    this.walker.changeArea(map.collision, ROOM_DEPTH + ROOM_LAYER.walkTarget)
    this.onPlaced?.()
  }
  private fitPlaced() {
    for (const { image, piece } of this.placed.values()) {
      const pt = tileToWorld(piece.position.x, piece.position.y, vec2())
      image.setPosition(pt.x * this.scale, pt.y * this.scale).setScale(this.scale)
    }
  }
  private selectPlaced(x: number, y: number) {
    const hit = [...this.placed.values()]
      .filter((m) =>
        pieceCoversPoint(m.image, m.image.x + (x - m.image.x) / this.scale, m.image.y + (y - m.image.y) / this.scale),
      )
      .sort((a, b) => b.image.depth - a.image.depth)[0]
    if (!hit) return false
    const { piece, image } = hit
    const { store } = this.session
    if (!isMachineId(piece.piece)) return this.showDecoration(piece, image)
    if (!this.session.canWork) return true
    if (piece.piece === 'prensa') return this.press.show(piece, image)
    if (this.bubbles.isOpen) return false
    if (piece.piece === 'moedor' && !store.doc.layout.placed.find((p) => p.id === piece.id)?.grind) {
      this.coop.showMill(hit, {
        target: 'piece:moedor',
        anchor: vec2(image.x, image.y),
        tile: piece.position,
        pieceId: piece.id,
        actions: [],
        outline: { images: [image] },
      })
      return true
    }
    this.bubbles.show(
      {
        target: 'piece:' + piece.piece,
        anchor: vec2(image.x, image.y),
        tile: piece.position,
        pieceId: piece.id,
        actions: [ACTION.walk, ACTION.move, ACTION.storeDecoration],
        outline: { images: [image] },
      },
      {},
      machineActions(store.doc, piece.id, store.now()),
    )
    return true
  }

  private showDecoration(piece: MapPiece, image: Phaser.GameObjects.Image) {
    if (this.bubbles.isOpen) return false
    const touch = TOUCH_DECORATIONS.includes(piece.piece as DecorationId) ? [ACTION.decorate] : []
    const own = this.session.canWork ? [ACTION.move, ACTION.storeDecoration] : []
    // A visitor has nothing to do with a still piece: the tap ends here.
    if (!touch.length && !own.length) return true
    this.bubbles.show({
      target: 'piece:' + piece.piece,
      anchor: vec2(image.x, image.y),
      tile: piece.position,
      pieceId: piece.id,
      actions: [ACTION.walk, ...touch, ...own],
      outline: { images: [image] },
    })
    return true
  }

  private get passage() {
    if (!this.inside && this.glassDoor) return this.glassDoor.entry.door
    return !this.inside && this.exterior
      ? this.exterior.entry.door
      : (this.roomMap ?? this.yard).doors.find((d) => d.interior)!
  }

  moved(at: Vec2) {
    moveHouseDoor(this.yard, this.houseAt, at)
    this.houseAt = vec2(at.x, at.y)
    const pos = tileToWorld(at.x, at.y, vec2())
    const house = this.yard.pieces.find((p) => p.piece === 'casa-pedra')!
    this.door.setPosition(pos.x, pos.y).setDepth(depthOfPiece(house) + 0.01)
  }

  tap(tile: Vec2, worldX: number, worldY: number) {
    tile = vec2(tile.x / this.scale, tile.y / this.scale)
    const { roomMap } = this
    const door = doorAt(roomMap ?? this.yard, tile)
    if (!this.inside) {
      this.exterior = undefined
      this.glassDoor = undefined
      for (let i = 0; i < this.yard.pieces.length; i++) {
        const piece = this.yard.pieces[i]!,
          image = this.yardImages[i]
        if (!image?.visible) continue
        if (piece.piece === 'prensa' && this.session.canWork && pieceCoversPoint(image, worldX, worldY))
          return this.press.show(piece, image)
        if (piece.piece === 'estufa_quebrada' && this.estufaSide && pieceCoversPoint(image, worldX, worldY)) {
          this.glassDoor = { panel: image, entry: livestockEntrance(piece.position, INTERIOR_MAP.estufa) }
          this.showDoor()
          return true
        }
        const barn = isBarnFrame(piece.piece)
        if (barn || piece.piece.startsWith('galinheiro_')) {
          const panel = buildingDoor(image)
          if (panel?.visible && pieceCoversPoint(panel, worldX, worldY)) {
            const size = Number(piece.piece.split('_')[1]) as BuiltCoop
            this.exterior = {
              panel,
              size,
              entry: livestockEntrance(piece.position, barn ? INTERIOR_MAP.barn : INTERIOR_MAP.coop),
            }
            this.showDoor()
            return true
          }
        }
        if (
          this.session.canWork &&
          (piece.piece === 'moedor' || piece.piece === 'silo') &&
          pieceCoversPoint(image, worldX, worldY)
        ) {
          if (piece.piece === 'silo') this.coop.showSilo(piece, image)
          else if (!this.session.store.doc.layout.placed.find((p) => p.id === piece.id)?.grind)
            this.coop.showMill(
              { piece, image },
              {
                target: 'piece:moedor',
                anchor: vec2(image.x, image.y),
                tile: piece.position,
                pieceId: piece.id,
                actions: [],
                outline: { images: [image] },
              },
            )
          else return false
          return true
        }
      }
    }
    if (
      this.estufa &&
      !door?.interior &&
      tile.x >= 1 &&
      tile.y >= 1 &&
      tile.x < this.estufa.side + 1 &&
      tile.y < this.estufa.side + 1
    )
      return false
    const station = this.coop.room?.hit(worldX, worldY, this.scale)
    if (station) {
      this.coop.station(station)
      return true
    }
    if (this.inside && this.coop.holding && this.selectPlaced(worldX, worldY)) return true
    if (this.coop.holding) {
      this.coop.clear()
      this.coop.putAway()
      return true
    }
    if (!this.inside && !pieceCoversPoint(this.door, worldX, worldY) && !door?.interior) return false
    if (this.bed?.skip()) return true
    if (!this.resting && this.stove.takeAt(worldX, worldY)) return true
    if (this.inside && !this.resting && this.selectPlaced(worldX, worldY)) return true
    if (this.bubbles.isOpen) this.bubbles.close()
    else if (this.bed && (this.resting || this.bed.hit(worldX, worldY))) this.bed.show()
    else if (this.stove.select(worldX, worldY)) return true
    else if (door?.interior || !roomMap) this.showDoor()
    else if (tile.x >= 0 && tile.y >= 0 && tile.x < roomMap.widthTiles && tile.y < roomMap.heightTiles - 1)
      this.bubbles.show({
        target: 'ground',
        anchor: tileToWorld(tile.x * this.scale, tile.y * this.scale, vec2()),
        tile,
        actions: [ACTION.walk],
        farmer: this.ownFarmer?.(worldX, worldY),
      })
    return true
  }

  get changingPose() {
    return this.bed?.animating ?? false
  }

  get resting() {
    return this.bed?.resting ?? false
  }

  rest(sleep: boolean) {
    const { bed } = this
    if (!bed) return
    if (!sleep) return bed.change(false)
    const { x, y } = bed.side
    if (Math.hypot(x - this.player.position.x, y - this.player.position.y) < 0.1) bed.change(true)
    else this.walk(x, y, () => bed.change(true))
  }

  showDoor() {
    if (this.bed?.resting) return this.bed.show()
    const door = this.passage
    const tile = doorCentre(door)
    const anchor = tileToWorld(tile.x * this.scale, tile.y * this.scale, vec2())
    const image = this.inside
      ? (this.coop.room?.sill ?? this.house?.sill ?? this.door)
      : (this.glassDoor?.panel ?? this.exterior?.panel ?? this.door)
    if (!this.inside) {
      const top = image.getTopCenter()
      // The frame also covers the right jamb. Centre the bubble on the wooden panel.
      anchor.x = top.x - 10
      anchor.y = top.y + BUBBLE_ARC_RADIUS - BUBBLE_RADIUS - 4
    }
    this.bubbles.show({
      target: 'door:' + door.name,
      anchor,
      tile,
      actions: [door.private && !this.session.canWork ? ACTION.knock : ACTION.enter],
      outline: this.estufa ? { cell: vec2(Math.floor(tile.x), Math.floor(tile.y)) } : { images: [image] },
      // The facade already includes the closed door. Overlay it only while its own rim is needed.
      onSelection: !this.estufa && image === this.door ? (selected) => image.setVisible(selected) : undefined,
    })
  }

  walkThrough() {
    const door = this.passage
    const at = doorCentre(door)
    const knock = door.private && !this.session.canWork
    if (knock && Date.now() < this.nextKnock) return
    const request = () => {
      if (knock) {
        if (Date.now() < this.nextKnock) return
        this.player.face(this.player.position.x, this.player.position.y - 1)
        this.session.reportPosition(this.player.position, this.player.facing, false)
        if (sendIfOpen(this.room, TRAVEL_MSG.knock, { door: door.name }))
          this.nextKnock = Date.now() + KNOCK_COOLDOWN_MS
        return
      }
      this.awaiting = this.busy = true
      this.session.reportPosition(this.player.position, this.player.facing, false)
      if (!sendIfOpen(this.room, TRAVEL_MSG.enter, { door: door.name })) this.awaiting = this.busy = false
    }
    if (Math.hypot(at.x - this.player.position.x, at.y - this.player.position.y) < 0.35) request()
    else this.walk(at.x, at.y, request)
  }

  private knocked(event: Knocked) {
    const self = event.sessionId === this.room.sessionId
    if (self) {
      this.busy = true
      this.step = { progress: 0 }
      this.player.loopWork(CHARACTER_CYCLE.walk)
      this.scene.tweens.add({ targets: this.step, progress: 1, duration: KNOCK_STEP_MS })
      this.scene.time.delayedCall(KNOCK_STEP_MS, () => this.player.startWork(CHARACTER_CYCLE.knock))
    }
    this.scene.time.delayedCall(KNOCK_FIRST_MS, () => {
      this.audio.play(SOUND.knock, undefined, this.inside ? 10 ** (KNOCK_INSIDE_DB / 20) : 1)
      this.shakeDoor()
    })
    this.scene.time.delayedCall(KNOCK_SECOND_MS, () => this.shakeDoor())
    this.scene.time.delayedCall(KNOCK_END_MS, () => {
      if (self) {
        this.player.face(this.player.position.x, this.player.position.y + 1)
        this.player.loopWork(CHARACTER_CYCLE.walk)
        this.scene.tweens.add({
          targets: this.step,
          progress: 0,
          duration: KNOCK_STEP_MS,
          onComplete: () => {
            this.step = undefined
            this.busy = false
            this.player.endWork()
          },
        })
        this.say('A casa de ' + event.owner + ' é só dele(a)')
      } else if (this.session.canWork) this.say(event.visitor + ' bateu na sua porta')
    })
  }

  private shakeDoor() {
    if (this.inside || (this.busy && !this.step)) return
    const x = this.door.x
    const offset = atDensity(DOOR_SHAKE_ART_PX)
    // An independent overlay keeps simultaneous knocks from moving the selection or an opening door.
    const panel = this.scene.add
      .image(x - offset, this.door.y, PIECES_ATLAS_KEY, this.door.frame.name)
      .setDepth(this.door.depth + 0.01)
    this.scene.time.delayedCall(DOOR_SHAKE_MS / 2, () => panel.setX(x + offset))
    this.scene.time.delayedCall(DOOR_SHAKE_MS, () => panel.destroy())
  }

  private entered(reply: EnterReply) {
    if (!this.awaiting) return
    this.awaiting = false
    if (reply.refused || this.inside === isInteriorMap(reply.area)) {
      this.busy = false
      this.audio.play(SOUND.denied)
      return
    }
    this.audio.play(SOUND.doorOpen)
    const panel = this.exterior?.panel ?? this.door
    const prefix =
      this.exterior?.entry.door.targetMap === INTERIOR_MAP.barn
        ? 'celeiro-porta_'
        : this.exterior
          ? 'galinheiro-porta_'
          : 'casa-porta_'
    const glass = this.estufa || reply.area === INTERIOR_MAP.estufa
    if (!glass) panel.setFrame(prefix + 'open').setVisible(true)
    this.throughDark(
      DOOR_OPEN_MS,
      () => {
        this.place(isInteriorMap(reply.area) ? reply.area : undefined, reply, reply.arrivals)
        this.audio.play(SOUND.doorClose)
      },
      () => {
        if (!glass) panel.setFrame(prefix + 'closed').setVisible(panel !== this.door)
        if (!this.inside) {
          this.exterior = undefined
          this.glassDoor = undefined
        }
        this.busy = false
        showFarmSign(this.scene, this.session, reply.area)
      },
    )
  }

  /** The view goes dark, `change` puts another place on show, and it opens again on it. */
  private throughDark(delay: number, change: () => void, opened: () => void) {
    const veil = (alpha: number, duration: number, delay: number, onComplete: () => void) =>
      this.scene.tweens.add({ targets: this.veil, alpha, duration, delay, onComplete })
    veil(1, INTERIOR_FADE_OUT_MS, delay, () => {
      change()
      veil(0, INTERIOR_FADE_IN_MS, 0, opened)
    })
  }

  private openHouse() {
    this.house = new HouseRoom(this.scene, houseTierOf(this.session.store.doc), ROOM_DEPTH)
    const { scene, player, session, bubbles, audio, house } = this
    this.bed = new FarmSleep(scene, player, session, bubbles, audio, house.images)
    this.stove.show(house.stove)
  }

  private closeHouse() {
    this.stove.show(undefined)
    this.bed?.destroy()
    this.house?.destroy()
    this.bed = this.house = undefined
  }

  /**
   * Tio Cedinho finished while the owner was in here, awake or asleep (#201): a moment of dark, and the room has its new
   * part, still in the dust of the work. His show outside waits until the owner goes out.
   */
  private growHouse(done: Repair) {
    this.busy = true
    this.bubbles.close()
    this.throughDark(
      0,
      () => {
        this.place(INTERIOR_MAP.house, this.player.position)
        this.audio.play(SOUND.buildDone)
        for (const { x, y } of HOUSE_GROWN.dust) {
          const at = tileToWorld(x, y, vec2())
          const depth = ROOM_DEPTH + ROOM_LAYER.people + at.y
          this.effects.burst(EFFECT.constructionDust, at, { depth, fromFrame: 0, flipX: false })
        }
        const { x, y } = tileToWorld(HOUSE_GROWN.middle.x, HOUSE_GROWN.middle.y, vec2())
        this.walker.cutTo(x, y)
        this.showsNewPart = true
      },
      () => {
        this.busy = false
        this.say(repairDoneNote(done))
        const { house, walker } = this
        this.scene.time.delayedCall(HOUSE_GROWN.lookMs, () => {
          // A player who dragged the view keeps it where they put it.
          if (this.house === house && walker.viewFollows) walker.recentre()
          this.scene.time.delayedCall(CAMERA_RECENTRE_MS, () => (this.showsNewPart = false))
        })
      },
    )
  }

  private place(area: InteriorId | undefined, at: Vec2, arrivals?: EnterReply['arrivals']) {
    this.estufa?.destroy()
    this.estufa = undefined
    const inside = !!area
    // Skip the opaque yard behind the coop. Preserve per-camera exclusions and restore them on exit.
    const { main } = this.scene.cameras
    for (const object of this.hiddenYard) object.cameraFilter &= ~main.id
    this.hiddenYard.length = 0
    if (area === INTERIOR_MAP.estufa || area === INTERIOR_MAP.barn || area === INTERIOR_MAP.coop) {
      for (const image of this.yardImages) {
        if (image.cameraFilter & main.id) continue
        this.hiddenYard.push(image)
        image.cameraFilter |= main.id
      }
      for (const obj of this.scene.children.list) {
        if (
          !('depth' in obj) ||
          typeof obj.depth !== 'number' ||
          obj.depth >= DEPTH.groundMarkers ||
          obj.cameraFilter & main.id
        )
          continue
        this.hiddenYard.push(obj)
        obj.cameraFilter |= main.id
      }
      if (area !== INTERIOR_MAP.estufa && !this.exterior) {
        // The size is the building's on this farm: a visitor's own doc speaks of their own.
        const index = this.yard.pieces.findIndex(({ piece }) =>
          area === INTERIOR_MAP.barn ? isBarnFrame(piece) : piece.startsWith('galinheiro_'),
        )
        const building = this.yard.pieces[index],
          size = Number(building?.piece.split('_')[1]) as BuiltCoop,
          panel = building && buildingDoor(this.yardImages[index]!)
        if (building && panel) this.exterior = { panel, size, entry: livestockEntrance(building.position, area) }
      }
    }
    this.coop.clear()
    this.coop.room?.destroy()
    this.coop.room = undefined
    this.closeHouse()
    if (area === INTERIOR_MAP.house) this.openHouse()
    else if (area === INTERIOR_MAP.estufa) {
      this.estufa = new EstufaRoom(
        this.scene,
        this.estufaSide ?? 3,
        ROOM_DEPTH,
        this.session.ground.tileset,
        () => (this.session.canWork ? this.session.store.doc.estufa : undefined),
        this.session.canWork ? undefined : this.room.state.estufaPlots,
        () => this.session.store.now(),
        this.effects,
        () =>
          (this.session.canWork
            ? repairWorkingOn(this.session.store.doc, this.session.store.now())
            : parseRepairsView(this.room.state.repairs).working) === 'estufa',
        (cell) => this.deeds?.holdsCell(cell) ?? false,
      )
    } else if (area === INTERIOR_MAP.barn) {
      this.audio.load(BARN_SOUNDS)
      const size = this.exterior?.size || this.session.store.doc.barn.size || 4
      const map = loadTiledMap(this.scene.cache.tilemap.get(farmMapKey(BARN_FILES[size])).data as TiledMap)
      this.coop.room = new BarnRoom(
        this.scene,
        map,
        size,
        ROOM_DEPTH,
        (index) => {
          if (!this.session.canWork) {
            const seen = this.room.state.barnAnimals.find((a: { stall: number }) => a.stall === index)
            return this.animalsShown.latest(index, seen && { kind: seen.kind, fed: seen.fed, milk: seen.milk })
          }
          const animal = this.session.store.doc.barn.animals.find((a) => a.stall === index)
          return animal ? { kind: animal.kind, fed: !!animal.slot, milk: animal.milk ?? -1 } : undefined
        },
        (id) => this.audio.play(id),
        arrivals,
      )
    } else if (area === INTERIOR_MAP.coop) {
      const size = this.exterior?.size || this.session.store.doc.coop.size || 4
      const map = loadTiledMap(this.scene.cache.tilemap.get(farmMapKey(COOP_FILES[size])).data as TiledMap)
      this.coop.room = new CoopRoom(
        this.scene,
        map,
        size,
        ROOM_DEPTH,
        (index) => {
          if (!this.session.canWork) {
            const seen = this.room.state.hens.at(index)
            return this.hensShown.latest(index, seen && { fed: seen.fed, egg: seen.egg })
          }
          const hen = this.session.store.doc.coop.hens[index]
          return hen ? { fed: !!hen.slot, egg: hen.nest ?? -1 } : undefined
        },
        (id) => this.audio.play(id),
      )
    }
    this.inside = inside
    if (this.session.canWork) this.session.enterArea?.({ mapId: area ?? MAP_ID.farm, x: at.x, y: at.y }, this.roomMap)
    this.syncPlaced()
    this.fit()
    if (this.estufa) {
      if (this.lastGlassSide && this.estufa.side > this.lastGlassSide) {
        this.estufa.reveal()
        if (this.session.canWork) this.say(GREENHOUSE_UPGRADE_LINE)
      }
      this.lastGlassSide = this.estufa.side
    }
    const map = this.roomMap ?? this.yard
    this.overlay.draw(map, this.scale)
    this.dark.setVisible(inside)
    this.foot.setVisible(inside)
    this.walker.changeArea(map.collision, inside ? ROOM_DEPTH + ROOM_LAYER.walkTarget : DEPTH.groundMarkers)
    this.player.placeAt(at.x, at.y)
    this.player.face(at.x, at.y + (inside ? -1 : 1))
    if (!inside) this.player.setRaised(undefined)
    this.walker.snapCamera()
  }

  /** The size the room on show is drawn at: an animals' room shrinks to fit a narrow phone. */
  private scaleFor(viewWidth: number): number {
    const map = this.roomMap
    if (!map) return 1
    if (this.house) return this.house.scaleFor(viewWidth)
    return Math.min(1, viewWidth / ((map.widthTiles + map.heightTiles) * TILE_HALF_WIDTH + 30))
  }

  /** The house's room is followed across; an animals' room is seen whole, so the view rests on its middle. */
  private viewStretch(): ViewStretch | undefined {
    if (!this.inside) return undefined
    const { width, zoom } = this.scene.cameras.main
    const viewWidth = width / zoom
    if (this.house) return this.house.viewStretch(viewWidth, this.scale)
    const { widthTiles = 0, heightTiles = 0 } = this.roomMap ?? {}
    const middle = (widthTiles - heightTiles + 1) * 16 * this.scale
    return { left: middle, right: middle, y: 60 * this.scale }
  }

  /** Shrink only the room on narrow phones. The HUD stays at the same scale, and walking still uses local tiles. */
  private fit() {
    this.scale = this.scaleFor(this.scene.cameras.main.width)
    this.house?.fit(this.scale)
    this.fitPlaced()
    this.coop.room?.fit(this.scale)
    this.estufa?.fit(this.scale)
    this.walker.setAreaScale(this.scale)
    this.walker.frameRoom(this.viewStretch())
    this.foot.setScale(this.scale)
    this.light()
  }

  /** The room's own lights: the farmhouse's windows, every lamp the owner stood inside and the fires that burn. */
  private light() {
    for (const light of this.lights) this.lighting.removeLight(light)
    const pictures = [...(this.house?.images ?? []), ...[...this.placed.values()].map(({ image }) => image)]
    this.lights = pictures.flatMap((image) =>
      [...(PIECE_LIGHTS[pieceNameOf(image)] ?? []), ...(this.glows.get(image) ?? [])].map(({ x, y, kind }) =>
        this.lighting.addLight(image.x + x * this.scale, image.y + y * this.scale, kind),
      ),
    )
    this.lighting.setInterior(this.inside ? this.lights : undefined)
  }

  /** A fire on one of the room's pictures lights it until the returned call. */
  private glow(image: Phaser.GameObjects.Image, spots: readonly PieceLight[]): () => void {
    this.glows.set(image, spots)
    this.light()
    return () => {
      this.glows.delete(image)
      this.light()
    }
  }

  update() {
    this.press.update()
    if (this.estufa && !this.busy && (this.estufaSide ?? 0) > this.estufa.side)
      this.place(INTERIOR_MAP.estufa, this.player.position)
    if (this.house && !this.busy && !this.changingPose) {
      const level = houseTierOf(this.session.store.doc)
      if (level > this.house.tier) this.growHouse({ repair: REPAIR_ID.casa, level })
    }
    if (this.step) {
      const foot = this.door.getBottomCenter()
      this.player.stepOnto(foot.x - KNOCK_STEP_LEFT, foot.y - KNOCK_STEP_UP, this.step.progress)
      return
    }
    if (!this.busy && !this.inside) return
    const camera = this.scene.cameras.main
    for (const panel of [this.dark, this.veil])
      if (panel.width !== camera.width + 2 || panel.height !== camera.height + 2)
        panel.setPosition(camera.width / 2, camera.height / 2).setSize(camera.width + 2, camera.height + 2)
    if (!this.inside) return
    if (this.scale !== this.scaleFor(camera.width)) {
      this.fit()
      this.overlay.draw(this.roomMap ?? this.yard, this.scale)
    }
    const { x, y } = this.player.sprite
    this.player.setRaised(ROOM_DEPTH + ROOM_LAYER.people + y / this.scale)
    this.walker.frameRoom(this.viewStretch())
    this.estufa?.update()
    this.coop.room?.update(this.lighting.hour.minute, this.scale)
    this.bed?.update()
    this.stove.update()
    this.foot.setPosition(x, y).setVisible(!this.bed?.covered)
  }
}
