import {
  BUILD_ID,
  SECOND_BICA_ID,
  BARN_FRAME,
  COOP_FRAME,
  type InteriorId,
  type Vec2,
  roomCollision,
  CollisionGrid,
  checkTravel,
  withinDoorReach,
  KNOCK_COOLDOWN_MS,
  type Knocked,
  knockWords,
  luckWords,
  PUSH_SHEETS,
  SOCIAL_MSG,
  type FriendNotice,
  INTERIOR_MAP,
  estufaSideOf,
  estufaContext,
  isInteriorMap,
  livestockEntrance,
  coopStations,
  barnStations,
  type TheftSource,
  takeBarnArrivalCalls,
  roomPlaced,
  type EnterReply,
  FARM_COMMAND,
  type SkyMessage,
  type TrailSkiesMessage,
  isFenceCommand,
  isLayoutCommand,
  MALFORMED_COMMAND_REFUSAL,
  FARM_MSG,
  digForPlaque,
  dogStoryStage,
  guardDogBy,
  uncoverPlaque,
  readInvitation,
  rememberWolf,
  CAUSO_MEMORY,
  advanceCauso,
  VANE_FRAME,
  werewolfDraw,
  werewolfNight,
  USE_DECORATION,
  TOUCH_DELAY_MS,
  STOP_DECORATION,
  canTouchDecoration,
  type DecorationNotice,
  FARM_PIECE,
  DANILO_LINES,
  MAP_SPAWN,
  brazilDay,
  isShippingDue,
  areLettersDue,
  unreadLetters,
  DANILO_BOX_PAUSE_MS,
  DANILO_MAILBOX_PAUSE_MS,
  MAP_ID,
  TRAVEL_MSG,
  checkPlace,
  executeFarmCommand,
  isCellCommand,
  isOwnThingsCommand,
  isVisitorCommand,
  parsePlayerCommand,
  plotViewOf,
  processorViews,
  POSITION_SLACK_TILES,
  farmGrowth,
  StepBudget,
  tileKey,
  applyTilesToGround,
  attachGardenBica,
  protectFarmScenery,
  placeOfWild,
  wildIdsTimeChanges,
  wildNow,
  isGrownWildId,
  wildSpotOf,
  wildWorkFootOf,
  clearFenceLanding,
  fenceHop,
  checkBuyGardenStep,
  farmContext,
  bicaDue,
  BICA_LIVE_MS,
  gardenSign,
  gardenOrigin,
  gardenFences,
  gardenSizeFor,
  HORSE_REFUSAL,
  isDoneOnFoot,
  type GardenId,
  type GrowGardenCommand,
  nextGardenStep,
  FARM_REFUSAL,
  buildHelpWords,
  helpBuild,
  houseFileOf,
  houseTierOf,
  isByHouseWork,
  repairOfFrame,
  REPAIR_ID,
  type Build,
  PLACE_REFUSAL,
  PIECE_REACH_TILES,
  type BuildHelp,
  FOOTPRINT_HALF_SIZE_TILES,
  type GardenSize,
  type TickCommand,
  type AppliedCommand,
  type CorrectMessage,
  VISITOR_EVENT,
  type VisitorEvent,
  type VisitorNotice,
  type DaniloSaidMessage,
  type DocMessage,
  type GaugesMessage,
  type FarmCommand,
  type FarmState,
  type HorseGround,
  type PlayerCommand,
  type PlayerDoc,
  type VisitorCommand,
  type WildPlace,
  type PlayerId,
  type RefusedMessage,
  blockLaidOutGround,
  withLayout,
  type GameMap,
  visitorEntry,
  checkTheft,
  recoverStolen,
  theftMsOf,
  addReputation,
  REPUTATION_POINTS,
  blockThefts,
  theftWait,
  wasCaught,
  THEFT,
  LUCK_REFUSAL,
  checkLuck,
  creditLuck,
  cellDeed,
  CELL_DEED,
  type LuckRequest,
  type LuckRefused,
  isLineClear,
  type TheftNotice,
  receiveStolen,
  victimRefusal,
  victimDayLimit,
  countToday,
  type EpochMs,
  hasGuardDog,
  PUSH_EVENT,
  THEFT_EVENT,
  THEFT_REFUSAL,
  type CommandOutcome,
  type StealRequest,
  type CatchThiefRequest,
  type StolenUnit,
  repairsView,
} from '@ff2/shared'
import type { FarmerState } from './FarmRoomState'
import { BarnAnimalViewState, FarmRoomState, HenViewState, PlotState, WildViewState } from './FarmRoomState'
import { farmStateOf, type FarmWorld, type FarmWorlds } from './farmWorld'
import type { FarmNews } from './FarmNews'
import { SkyFeed, type SkySource } from './skyFeed'
import { SoilFeed, type SoilSource } from './soilFeed'
import { FarmThefts } from './farmThefts'
import { DaniloVisit, standBeside, type DaniloStop } from './daniloVisit'
import { MapRoom, type MapRoomDeps, type Place, type SeatClient } from './MapRoom'
import { seatHeld } from './presence'
import { CastLines } from './castLines'
import { isRecord, isSeq } from './walking'
import type { PlayerPush } from '../push/PushService'
import type { WorldMaps } from './worldMaps'
import { beginningOf, deedOf, mealDeed, type DeedScene } from './farmDeeds'
import { NPC_TICK_MS, OWNER_TICK_MS, PLOT_VIEW_REFRESH_MS } from './constants'

/** How far from the shipping box or the mailbox Danilo looks for a free cell to stand on (tiles). */
const DANILO_STAND_REACH = 2

export interface FarmRoomDeps extends MapRoomDeps {
  friends: { nameOf(id: string): Promise<string | null>; areFriends(one: string, other: string): Promise<boolean> }
  /** The farm maps, one per biome kind: a room plays its owner's. */
  worlds: FarmWorlds
  /** Every map, for doors (the farm gate leads to the village). */
  maps: WorldMaps
  /** Dice for the rules (tests pass fixed ones). */
  random: () => number
  /** The world sky (#300); rooms tell their players the sky at their point. */
  weather?: SkySource & SoilSource
  /** Notifications for players who are away; none on a server without the VAPID keys. */
  push?: PlayerPush
  /** Tells the open trails what the farm's gate wears now. */
  gateNews: FarmNews
  /** A work was ordered for the farm from the village. */
  layoutNews: FarmNews
}

/** What the room is created for: one farm, by its owner's id. */
export interface FarmRoomOptions {
  ownerId: PlayerId
}

/**
 * One farm's room: the owner and visitors walk together; the owner works the farm. A view, not an owner of data
 * (rewrite plan): the farm's truth is its owner's doc in the GameStore, changed only through shared commands, and
 * the schema state is what players draw. The server decides everything: the client sends what it wants, the room
 * checks where the farmer stands, the rules check energy, tools and items, and the owner gets back exactly what was
 * applied (or the whole doc after a refusal).
 */
export abstract class FarmRoom extends MapRoom<FarmRoomState> {
  protected abstract override readonly deps: FarmRoomDeps
  protected override readonly area = MAP_ID.farm
  override state = new FarmRoomState()

  private ownerId = ''
  private readonly lastDecoration = new Map<string, number>()
  private readonly lastKnock = new Map<string, number>()
  /** When an owner on another map last heard of each visitor's knock. */
  private readonly knockTold = new Map<string, number>()
  private farm!: FarmState
  private world!: FarmWorld
  /** The farm's own ground blockers: the map's, minus the wild pieces its owner cleared away. */
  private collision!: CollisionGrid
  /** Never mutate the global rooms shared by all farms. */
  private houseCollision!: CollisionGrid
  private get house() {
    return this.deps.maps.houses[houseFileOf(houseTierOf(this.farm.doc))]
  }
  private barnCollision!: CollisionGrid
  private get barn() {
    return this.deps.maps.barns[this.farm.doc.barn.size || 4]
  }
  private coopCollision!: CollisionGrid
  private get coop() {
    return this.deps.maps.coops[this.farm.doc.coop.size || 4]
  }
  private get estufa() {
    return this.deps.maps.estufas[estufaSideOf(this.farm.doc) || 3]
  }
  private estufaDoor() {
    const building = this.map.pieces.find((piece) => piece.piece === 'estufa_quebrada')
    return building && estufaSideOf(this.farm.doc)
      ? livestockEntrance(building.position, INTERIOR_MAP.estufa)
      : undefined
  }
  private roomMap(area: string) {
    if (area === INTERIOR_MAP.estufa) return this.estufa
    return area === INTERIOR_MAP.barn ? this.barn : area === INTERIOR_MAP.coop ? this.coop : this.house
  }
  /** What blocks a step in a building, or on the farm's ground. */
  protected override collisionOf(area: string): CollisionGrid {
    if (area === INTERIOR_MAP.estufa) return this.estufa.collision
    if (area === INTERIOR_MAP.barn) return this.barnCollision
    if (area === INTERIOR_MAP.coop) return this.coopCollision
    return area === INTERIOR_MAP.house ? this.houseCollision : this.collision
  }
  /** The farm map as its owner laid it out (#257): every check of where a piece stands reads this one. */
  protected override map!: GameMap
  /** Danilo's midnight round; none on a map without a gate. */
  private danilo: DaniloVisit | undefined
  /** The sky at this farm's point, told to everyone on it. */
  declare protected sky: SkyFeed
  /** The weather this farm's soil has not felt yet (#302). */
  private soil!: SoilFeed
  /** The lines in the water, as the others in the yard see them. */
  private readonly lines = new CastLines(
    this,
    () => this.map,
    () => this.deps.now(),
    (client, caught) => this.countCatch(client, caught),
  )
  /** Visiting friends taking from ripe plots (#191). */
  private readonly thefts = new FarmThefts({
    later: (run, ms) => this.clock.setTimeout(run, ms),
    takeMs: (sessionId) => {
      const thief = this.visitorDoc(sessionId)
      return thief ? theftMsOf(thief, this.deps.now()) : THEFT.takeMs
    },
    refusal: (sessionId, u, v, target) => this.theftRefusal(sessionId, u, v, target),
    take: (sessionId, u, v, target) => this.takeUnit(sessionId, u, v, target),
    broadcast: (notice) => {
      this.markTheft(notice)
      if (notice.event === THEFT_EVENT.started) this.barkToOwner(notice.sessionId)
      this.broadcast(
        FARM_MSG.theft,
        notice.event === THEFT_EVENT.caught ? { ...notice, waitMs: theftWait(this.deps.now()) } : notice,
      )
    },
    tell: (sessionId, notice) =>
      this.clientOf(sessionId)?.send(FARM_MSG.theft, { ...notice, waitMs: theftWait(this.deps.now()) }),
  })
  /** Where his round can stop on this map: the shipping box and the mailbox (#289), when the map has them. */
  private daniloStops: Partial<Record<DaniloStop['kind'], DaniloStop>> = {}
  /** He carries letters this round: they go in the mailbox when he gets there, not with the box. */
  private daniloBringsLetters = false
  /** The repair levels last shown (JSON), to know when a finished repair must open or change the ground. */
  private repairLevels: string | undefined
  private stopNews: (() => void) | undefined

  protected override skyFeed(): SkyFeed {
    return new SkyFeed(this.deps.weather, this.farm.doc.farm.world)
  }

  /** Only the owner's horse waits here. */
  protected override horsesOwner(): PlayerId {
    return this.ownerId
  }

  protected override async prepare(options: FarmRoomOptions): Promise<void> {
    const doc = this.deps.store.getPlayer(options.ownerId)
    if (!doc) throw new Error(`no farm for player ${options.ownerId}`)
    this.ownerId = options.ownerId
    this.world = this.deps.worlds.of(doc.farm.biome)

    this.farm = farmStateOf(this.world, doc, this.deps.now())
    this.refreshRooms()
    this.soil = new SoilFeed(this.deps.weather, doc.farm.world, doc.farm.biome)
    // A farm nobody opened for days reads the weather it missed before its first seat, so rain it got is settled first.
    await this.soil.load(doc)
    this.settleSoil()
    this.state.biome = doc.farm.biome
    this.state.farmName = doc.farm.name
    this.setGardenView()
    this.setLivestockView()
    this.setRepairsView()
    applyTilesToGround(this.farm.ground, doc, this.deps.now())
    attachGardenBica({ ...this.farm, wilds: this.world.wilds, now: this.deps.now() })
    protectFarmScenery({ ...this.farm, wilds: this.world.wilds, now: this.deps.now() })
    this.collision = new CollisionGrid(this.world.map.widthTiles, this.world.map.heightTiles)
    this.map = withLayout(this.world.map, doc.layout, this.collision)
    this.state.layout = JSON.stringify(doc.layout)
    this.state.rockMarks = JSON.stringify(doc.rockMarks)
    this.refreshCollision()
    this.refreshPlots()
    this.stopNews = this.deps.layoutNews.listen((ownerId) => {
      if (ownerId === this.ownerId) this.workChanged()
    })

    this.onMessage(FARM_MSG.petDog, (client) => {
      if (!this.isCurrentOwner(client) || this.state.arrumando) return
      const farmer = this.state.farmers.get(client.sessionId)
      if (!farmer || farmer.area !== MAP_ID.farm) return
      const doc = this.farm.doc
      const house = this.map.pieces.find((piece) => piece.piece === FARM_PIECE.doghouse)
      const dog = house && guardDogBy(doc, house)
      if (
        !dog ||
        Math.hypot(farmer.x - dog.position.x, farmer.y - dog.position.y) > PIECE_REACH_TILES + POSITION_SLACK_TILES ||
        !digForPlaque(doc)
      )
        return
      this.deps.store.markPlayerDirty(this.ownerId)
      this.sendDoc(client, doc)
    })
    // The hidden board is only available during the owner's current lift of this specific piece.
    let liftedDoghouse: number | undefined
    this.onMessage(FARM_MSG.beginEdit, (client, id: unknown) => {
      if (!this.isCurrentOwner(client) || this.state.arrumando) return
      if (this.hasVisitor()) client.send(FARM_MSG.editDenied, {})
      else {
        this.state.arrumando = true
        liftedDoghouse =
          dogStoryStage(this.farm.doc) === 'lift'
            ? this.map.pieces.find((piece) => piece.id === id && piece.piece === FARM_PIECE.doghouse)?.id
            : undefined
      }
    })
    this.onMessage(FARM_MSG.uncoverPlaque, (client, id: unknown) => {
      if (
        !this.isCurrentOwner(client) ||
        !this.state.arrumando ||
        liftedDoghouse === undefined ||
        liftedDoghouse !== id
      )
        return
      const farmer = this.state.farmers.get(client.sessionId)
      const { doc } = this.farm
      if (!farmer || farmer.area !== MAP_ID.farm || !uncoverPlaque(doc, farmer.name)) return
      liftedDoghouse = undefined
      this.setRepairsView()
      this.deps.store.markPlayerDirty(this.ownerId)
      this.sendDoc(client, doc)
    })
    this.onMessage(FARM_MSG.readInvitation, (client) => {
      if (!this.isCurrentOwner(client) || this.state.arrumando) return
      const farmer = this.state.farmers.get(client.sessionId)
      const entrance = this.map.spawns.get(MAP_SPAWN.farmFromVillage)
      if (
        !farmer ||
        farmer.area !== MAP_ID.farm ||
        !entrance ||
        !readInvitation(this.farm.doc, farmer, entrance, this.deps.now())
      )
        return
      this.deps.store.markPlayerDirty(this.ownerId)
      this.sendDoc(client, this.farm.doc)
    })
    // The grant prevents re-rolls. Only its recipient can confirm that a frame actually reached the screen.
    const grantedRuns = new WeakMap<SeatClient, number>()
    this.onMessage(FARM_MSG.werewolf, (client, night: unknown) => {
      if (!this.isCurrentOwner(client) || this.state.arrumando) return
      if (this.state.farmers.get(client.sessionId)?.area !== MAP_ID.farm) return
      const { doc } = this.farm
      if (typeof night !== 'number' || doc.werewolfSeen === night || doc.energy.sleep) return
      if (night !== werewolfNight(this.deps.now()) || !werewolfDraw(this.ownerId, night).appears) return
      doc.werewolfSeen = night
      grantedRuns.set(client, night)
      this.deps.store.markPlayerDirty(this.ownerId)
      client.send(FARM_MSG.werewolf, night)
    })
    this.onMessage(FARM_MSG.sawWerewolf, (client, night: unknown) => {
      if (typeof night !== 'number' || grantedRuns.get(client) !== night) return
      if (
        !this.isCurrentOwner(client) ||
        this.state.arrumando ||
        this.state.farmers.get(client.sessionId)?.area !== MAP_ID.farm
      )
        return
      const { doc } = this.farm
      if (doc.energy.sleep || doc.werewolfSeen !== night || werewolfNight(this.deps.now()) !== night) return
      grantedRuns.delete(client)
      if (!rememberWolf(doc, night)) return
      this.deps.store.markPlayerDirty(this.ownerId)
      this.sendDoc(client, doc)
    })
    this.onMessage(FARM_MSG.cancelEdit, (client) => this.endEdit(client))
    this.onMessage(FARM_MSG.hooked, (client) => this.lines.hooked(client))
    this.onMessage(FARM_MSG.command, (client, message) => this.onCommand(client, message))
    this.onMessage(FARM_MSG.setsAbout, (client, message) => this.onSetsAbout(client, message))
    this.onMessage(FARM_MSG.sawCap, (client, id: unknown) => {
      const seat = client.userData
      const farmer = this.state.farmers.get(client.sessionId)
      if (!seat || seat.traveled || seat.replaced || farmer?.area !== MAP_ID.farm || this.state.arrumando) return
      const vane = this.farm.doc.layout.placed.find(
        (p) => p.id === id && p.map === MAP_ID.farm && p.frame === VANE_FRAME,
      )
      if (
        !vane ||
        Math.hypot(farmer.x - vane.position.x, farmer.y - vane.position.y) > PIECE_REACH_TILES + POSITION_SLACK_TILES
      )
        return
      // A guest inspecting the owner's vane keeps their own memory.
      const doc = this.deps.store.getPlayer(seat.auth.playerId)
      if (!doc || doc.energy.sleep || !advanceCauso(doc, 'saci', CAUSO_MEMORY.saci)) return
      this.deps.store.markPlayerDirty(doc.id)
      this.sendDoc(client, doc)
    })
    this.onMessage(USE_DECORATION, (client, id: unknown) => {
      const seat = client.userData
      const farmer = this.state.farmers.get(client.sessionId)
      if (!seat || seat.traveled || seat.replaced || !farmer || farmer.riding || this.state.arrumando) return
      if (!canTouchDecoration(this.farm.doc.layout, id, farmer, POSITION_SLACK_TILES, farmer.area)) return
      const now = this.deps.now()
      if (id !== STOP_DECORATION) {
        if (now - (this.lastDecoration.get(client.sessionId) ?? -Infinity) < TOUCH_DELAY_MS) return
        this.lastDecoration.set(client.sessionId, now)
        if (this.farm.doc.layout.placed.some((p) => p.id === id && p.frame === 'radio-de-pilha')) {
          const key = String(id)
          if (this.state.radios.has(key)) this.state.radios.delete(key)
          else this.state.radios.set(key, true)
        }
      } else if (!this.lastDecoration.delete(client.sessionId)) return
      const notice: DecorationNotice = { sessionId: client.sessionId, pieceId: id }
      for (const peer of this.clients)
        if (this.state.farmers.get(peer.sessionId)?.area === farmer.area) peer.send(USE_DECORATION, notice)
    })
    this.onMessage(TRAVEL_MSG.knock, (client, message) => this.knock(client, message))
    this.onMessage(TRAVEL_MSG.enter, (client, message) => this.enterArea(client, message))
    this.onMessage(FARM_MSG.helpBuild, (client, message) => this.onHelpBuild(client, message))
    this.onMessage(FARM_MSG.throwLuck, (client, message) => this.onThrowLuck(client, message))
    this.onMessage(FARM_MSG.steal, (client, message) => this.onSteal(client, message))
    this.onMessage(FARM_MSG.catchThief, (client, message) => this.onCatchThief(client, message))
    this.clock.setInterval(() => this.tickOwner(), OWNER_TICK_MS)
    this.clock.setInterval(() => this.refreshPlots(), PLOT_VIEW_REFRESH_MS)
    this.danilo = this.makeDanilo()
    this.clock.setInterval(() => this.updateDanilo(NPC_TICK_MS), NPC_TICK_MS)
  }

  // --- Seats (the rule is MapRoom's) ----------------------------------------------------------------------------------

  protected override ownedBy(playerId: PlayerId): boolean {
    return playerId === this.ownerId
  }

  /**
   * The owner stands where their doc says. A visitor stands where they left this farm without going out its gate, else
   * at the entrance: the visit is kept in their doc from here until the gate, so closing the game never ends it. While
   * the owner rearranges the farm, visitors wait by the gate.
   */
  protected override arrivalOf(doc: PlayerDoc): Place {
    if (this.ownedBy(doc.id)) return this.openPlace({ area: doc.location.mapId, x: doc.location.x, y: doc.location.y })
    const { visit } = doc.steal
    if (visit?.ownerId === this.ownerId && !this.state.arrumando)
      return this.openPlace({ area: visit.area ?? MAP_ID.farm, x: visit.x, y: visit.y })
    const gate = this.visitorSpawn()
    if (!visit)
      doc.steal.visit = { ownerId: this.ownerId, farm: this.state.farmName, ...gate, caught: false, thefts: 0 }
    return { area: MAP_ID.farm, ...gate }
  }

  /** The place itself, or outside the building's door when nobody may be in it now (Tio Cedinho is making it bigger). */
  private openPlace(place: Place): Place {
    if (!isInteriorMap(place.area) || this.isOpen(place.area)) return place
    return { area: MAP_ID.farm, ...(this.exitOf(place.area) ?? this.entranceOf(MAP_ID.farm)) }
  }

  /** The owner's horse waits anywhere in the yard but in a garden (#888). */
  protected override horseGround(area: string): HorseGround {
    return { grid: this.collisionOf(area), gardens: gardenFences(this.farm.doc, this.world.fieldOrigin) }
  }

  protected override entranceOf(area: string): Vec2 {
    return (isInteriorMap(area) && this.roomMap(area).spawns.get(MAP_SPAWN.houseFromFarm)) || this.visitorSpawn()
  }

  /** The owner's place is their own doc's; a visitor's is in their visit, inside a building too. */
  protected override savePlace(doc: PlayerDoc, { area, x, y }: Place): boolean {
    if (this.ownedBy(doc.id)) {
      const { mapId } = doc.location
      if (mapId !== MAP_ID.farm && !isInteriorMap(mapId)) return false
      doc.location = { mapId: isInteriorMap(area) ? area : MAP_ID.farm, x, y }
      this.farm.interior = this.roomMap(area)
      return true
    }
    const { visit } = doc.steal
    if (visit?.ownerId !== this.ownerId) return false
    Object.assign(visit, { x, y })
    if (isInteriorMap(area)) visit.area = area
    else delete visit.area
    return true
  }

  protected override seated(client: SeatClient, doc: PlayerDoc, before: FarmerState | undefined): void {
    const owner = this.ownedBy(doc.id)
    if (owner) this.state.arrumando = false
    const visit = owner ? undefined : doc.steal.visit
    if (visit?.last || visit?.caught) this.state.thieves.set(client.sessionId, !visit.caught)
    this.sendDoc(client, doc, true)
    if (!owner && !before)
      this.tellOwner(this.state.arrumando ? VISITOR_EVENT.waiting : VISITOR_EVENT.arrived, client.userData!.auth.name)
  }

  /** A door's answer can be lost with the socket. The client only takes this one if it is still waiting. */
  protected override resumed(client: SeatClient, { area, x, y }: FarmerState): void {
    client.send(TRAVEL_MSG.entered, { area, x, y, refused: false } satisfies EnterReply)
  }

  /** With a harvest in hand. */
  protected override isFleeing(client: SeatClient): boolean {
    return this.state.thieves.get(client.sessionId) === true
  }

  /** A thief whose player is gone can still be caught; what they were taking stays on the plant. */
  protected override waits(client: SeatClient): void {
    this.endEdit(client)
    this.thefts.left(client.sessionId)
    this.lines.pulledIn(client)
  }

  protected override mounted(client: SeatClient): void {
    this.lines.pulledIn(client)
  }

  protected override left(client: SeatClient, farmer: FarmerState, takenOver: boolean): void {
    this.lastDecoration.delete(client.sessionId)
    this.endEdit(client)
    this.thefts.left(client.sessionId)
    this.state.thieves.delete(client.sessionId)
    if (!farmer.owner && !takenOver) this.tellOwner(VISITOR_EVENT.left, farmer.name)
  }

  // --- Messages -----------------------------------------------------------------------------------------------------

  private hasVisitor(): boolean {
    return Array.from(this.state.farmers.values()).some((farmer) => !farmer.owner)
  }

  private isCurrentOwner(client: SeatClient): boolean {
    return !!this.state.farmers.get(client.sessionId)?.owner && !client.userData?.replaced && !client.userData?.traveled
  }

  private endEdit(client: SeatClient): void {
    if (this.isCurrentOwner(client)) this.state.arrumando = false
  }

  protected override onMove(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer || client.userData?.replaced || client.userData?.traveled) return
    // The normal StepBudget still applies inside the two-tile waiting area.
    if (
      !farmer.owner &&
      this.state.arrumando &&
      isRecord(message) &&
      typeof message.x === 'number' &&
      typeof message.y === 'number'
    ) {
      const gate = this.visitorSpawn()
      if (Math.hypot(message.x - gate.x, message.y - gate.y) > 2) {
        client.send(FARM_MSG.correct, { x: farmer.x, y: farmer.y } satisfies CorrectMessage)
        return
      }
    }
    if (farmer.owner && this.farm.doc.energy.sleep) {
      if (isRecord(message) && (message.x !== farmer.x || message.y !== farmer.y))
        client.send(FARM_MSG.correct, { x: farmer.x, y: farmer.y } satisfies CorrectMessage)
      return
    }
    if (this.takeStep(client, farmer, message) === 'moved') {
      this.lines.moved(client)
      this.thefts.moved(client.sessionId, farmer)
      this.keepPlace(client)
    }
  }

  private async knock(client: SeatClient, message: unknown): Promise<void> {
    const seat = client.userData
    const farmer = this.state.farmers.get(client.sessionId)
    if (!seat || seat.traveled || !farmer || farmer.owner || farmer.area !== MAP_ID.farm || !isRecord(message)) return
    const door = this.map.doors.find((d) => d.name === message.door)
    if (!door?.private || !withinDoorReach(door, farmer)) return
    const now = this.deps.now()
    const id = seat.auth.playerId
    if (now - (this.lastKnock.get(id) ?? -Infinity) < KNOCK_COOLDOWN_MS) return
    this.lastKnock.set(id, now)
    if (!this.ownerClient()) this.tellAwayOwnerOfKnock(id, farmer.name)
    const owner =
      this.ownerClient()?.userData?.auth.name ?? (await this.deps.friends.nameOf(this.ownerId).catch(() => null))
    if (!owner || !this.state.farmers.has(client.sessionId)) return
    const notice: Knocked = { door: door.name, sessionId: client.sessionId, visitor: farmer.name, owner }
    for (const peer of this.clients) {
      const other = this.state.farmers.get(peer.sessionId)
      if (other?.owner || other?.area === farmer.area) peer.send(TRAVEL_MSG.knocked, notice)
    }
  }

  /** An owner on another map hears it in the game, one out of the game on their phone; each visitor once in a while. */
  private tellAwayOwnerOfKnock(visitorId: string, name: string): void {
    const { notices, push } = this.deps
    if (!notices.isConnected(this.ownerId)) {
      void push?.tell(this.ownerId, PUSH_EVENT.knock, visitorId, knockWords(name))
      return
    }
    const now = this.deps.now()
    if (now - (this.knockTold.get(visitorId) ?? -Infinity) < PUSH_SHEETS[PUSH_EVENT.knock].quietMs) return
    this.knockTold.set(visitorId, now)
    notices.notify(this.ownerId, SOCIAL_MSG.doorKnock, { name } satisfies FriendNotice)
  }

  private barnDoor() {
    const stable = this.map.pieces.find((p) => p.piece === 'celeiro-animais_' + this.farm.doc.barn.size)
    return stable && livestockEntrance(stable.position, INTERIOR_MAP.barn)
  }

  private coopDoor() {
    const building = this.map.pieces.find((p) => p.piece === 'galinheiro_' + this.farm.doc.coop.size)
    return building && livestockEntrance(building.position)
  }

  private doorOf(area: InteriorId) {
    if (area === INTERIOR_MAP.estufa) return this.estufaDoor()
    return area === INTERIOR_MAP.coop ? this.coopDoor() : this.barnDoor()
  }

  /** Whether a building can be entered now. The house always can, by its owner. */
  private isOpen(area: InteriorId): boolean {
    return area === INTERIOR_MAP.house || this.doorOf(area) !== undefined
  }

  /**
   * Where a building lets people out on the farm. A coop or barn being made bigger already stands as the new piece while
   * its door stays shut: whoever was inside still comes out.
   */
  private exitOf(area: InteriorId): Vec2 | undefined {
    if (area === INTERIOR_MAP.house) return this.map.spawns.get(MAP_SPAWN.farmFromHouse)
    if (area === INTERIOR_MAP.estufa) return this.estufaDoor()?.spawn
    const frames: readonly string[] = Object.values(area === INTERIOR_MAP.coop ? COOP_FRAME : BARN_FRAME)
    const building = this.map.pieces.find(({ piece }) => piece !== COOP_FRAME.silo && frames.includes(piece))
    return building && livestockEntrance(building.position, area).spawn
  }

  /** An interior changes the local grid without leaving this room. */
  private enterArea(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer || !isRecord(message) || typeof message.door !== 'string') return
    const inside = isInteriorMap(farmer.area)
    const coop = this.coopDoor()
    const barn = this.barnDoor()
    const estufa = this.estufaDoor()
    const from = inside
      ? this.roomMap(farmer.area)
      : {
          ...this.map,
          doors: [
            ...this.map.doors,
            ...(coop ? [coop.door] : []),
            ...(barn ? [barn.door] : []),
            ...(estufa ? [estufa.door] : []),
          ],
        }
    const target = checkTravel(
      from,
      message.door,
      farmer,
      (id, spawn) => {
        if (isInteriorMap(id)) return this.roomMap(id).spawns.get(spawn)
        if (id !== MAP_ID.farm) return this.deps.maps.spawnOf(id, spawn)
        return isInteriorMap(farmer.area) ? this.exitOf(farmer.area) : this.map.spawns.get(spawn)
      },
      farmer.owner,
    )
    const reply = (refused: boolean, spawn?: string) =>
      client.send(TRAVEL_MSG.entered, {
        area: farmer.area,
        x: farmer.x,
        y: farmer.y,
        refused,
        spawn,
        arrivals:
          !refused && farmer.owner && farmer.area === INTERIOR_MAP.barn
            ? takeBarnArrivalCalls(this.farm.doc.barn)
            : undefined,
      } satisfies EnterReply)
    if (
      typeof target === 'string' ||
      (farmer.owner && this.farm.doc.energy.sleep) ||
      !target.door.interior ||
      this.state.arrumando ||
      (farmer.owner
        ? !this.isCurrentOwner(client)
        : !client.userData ||
          client.userData.traveled ||
          client.userData.replaced ||
          (inside ? farmer.area : target.mapId) === INTERIOR_MAP.house) ||
      (inside ? target.mapId !== MAP_ID.farm : !isInteriorMap(target.mapId))
    )
      return reply(true)
    this.thefts.left(client.sessionId)
    this.lines.pulledIn(client)
    this.leaveHorse(client)
    Object.assign(farmer, this.freePlace({ area: target.mapId, ...target.position }), { moving: false })
    this.keepPlace(client)
    client.userData!.steps = new StepBudget(this.deps.now())
    reply(false, target.door.targetSpawn)
  }

  /** The gate takes owners and visitors to different positions on the trail (#337). */
  protected override onTravel(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (isInteriorMap(farmer?.area) || client.userData?.replaced) return
    const visiting =
      farmer !== undefined && !farmer.owner ? { farm: this.state.farmName, now: this.deps.now() } : undefined
    const reply = this.askDoor(client, message, { visiting })
    if (farmer?.owner && !client.userData?.replaced && client.userData?.traveled) this.state.arrumando = false
    if (reply?.mapId && farmer && !farmer.owner) {
      this.thefts.left(client.sessionId)
      this.state.thieves.delete(client.sessionId)
    }
    this.answerDoor(client, reply)
  }

  private onCommand(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer || !isRecord(message) || !isSeq(message.seq)) return
    // A seat another tab replaced gets nothing more: its commands are not run and nothing is sent back to it.
    if (client.userData?.replaced) return
    const seat = client.userData!
    // Sent again after a reconnect, or twice: run once.
    if (message.seq <= seat.lastSeq) return
    // Commands come in order, one after another: a gap means some were lost, so none after it is taken and the client
    // starts again from the doc and sends what the server never took.
    if (message.seq !== seat.lastSeq + 1) {
      const doc = this.docOf(client)
      if (doc) this.sendDoc(client, doc)
      return
    }
    const parsed = parsePlayerCommand(message.command)
    // A visiting friend only fishes, with the rod and bait they like (#405), and eats what they carry: anything else is
    // not theirs to do here, and is refused like a malformed one.
    if (!parsed || (!farmer.owner && !isVisitorCommand(parsed))) {
      // Not taken, so the seq stays free; the client starts again from the doc.
      this.refuse(client, seat.lastSeq, MALFORMED_COMMAND_REFUSAL)
      return
    }
    seat.lastSeq = message.seq
    if (farmer.riding && isDoneOnFoot(parsed.type)) return this.refuse(client, message.seq, HORSE_REFUSAL.onHorse)
    if (
      (parsed.type === FARM_COMMAND.deitar || parsed.type === FARM_COMMAND.acordar) &&
      farmer.area !== INTERIOR_MAP.house
    )
      return this.refuse(client, message.seq, PLACE_REFUSAL.tooFar)
    const estufa = farmer.area === INTERIOR_MAP.estufa
    if (estufa && isLayoutCommand(parsed)) return this.refuse(client, message.seq, PLACE_REFUSAL.tooFar)
    if (
      farmer.area !== MAP_ID.farm &&
      !(estufa && isCellCommand(parsed)) &&
      !(
        farmer.area === INTERIOR_MAP.coop &&
        (parsed.type === FARM_COMMAND.pegarOvo || (parsed.type === FARM_COMMAND.alimentar && 'coop' in parsed.target))
      ) &&
      !(
        farmer.area === INTERIOR_MAP.barn &&
        (parsed.type === 'ordenhar' || (parsed.type === 'alimentar' && 'barn' in parsed.target))
      ) &&
      !(parsed.type === FARM_COMMAND.mover && 'placed' in parsed.piece) &&
      ![
        FARM_COMMAND.porNaMaquina,
        FARM_COMMAND.pegarDaMaquina,
        FARM_COMMAND.moer,
        FARM_COMMAND.colocar,
        FARM_COMMAND.guardar,
        FARM_COMMAND.deitar,
        FARM_COMMAND.acordar,
        FARM_COMMAND.cozinhar,
        FARM_COMMAND.tirarDoFogao,
        FARM_COMMAND.aumentarFilaDoFogao,
        FARM_COMMAND.readNote,
        FARM_COMMAND.readThefts,
        FARM_COMMAND.skipTour,
        FARM_COMMAND.comerFornada,
        FARM_COMMAND.equipFishingGear,
      ].some((kind) => kind === parsed.type)
    )
      return this.refuse(client, message.seq, PLACE_REFUSAL.tooFar)
    if (isLayoutCommand(parsed) && !isFenceCommand(parsed)) {
      // Only a lift accepted before the visitors arrived may land while they wait.
      if (!this.state.arrumando && this.hasVisitor()) return this.refuse(client, message.seq, 'visita')
      this.endEdit(client)
    }
    if (!farmer.owner && this.state.arrumando && !isOwnThingsCommand(parsed))
      return this.refuse(client, message.seq, 'visita')
    const map = this.mapWith(parsed, farmer.area)
    const placeRefusal = this.placeRefusalOf(parsed, farmer, map)
    if (placeRefusal) {
      this.refuse(client, message.seq, placeRefusal)
      return
    }
    // The sky over the water is the server's to read (#305): a cast in the rain gets a bite sooner.
    const command =
      parsed.type === FARM_COMMAND.cast ? { ...parsed, rain: this.sky.rainForCast(this.broadcastSky) } : parsed
    if (!farmer.owner) {
      this.runForVisitor(client, command as VisitorCommand, message.seq)
      return
    }
    if (command.type === FARM_COMMAND.growGarden) {
      this.growGarden(client, message.seq, command)
      return
    }
    const deed = deedOf(command, this.deedScene(map, farmer))
    const outcome = this.apply(command, message.seq, client, estufa && isCellCommand(command))
    if (outcome.refusal) {
      this.refuse(client, message.seq, outcome.refusal)
      return
    }
    const seen = deed?.(outcome)
    if (seen) this.showDeed(client, seen)
    if (outcome.worked) for (const cell of outcome.worked) this.refreshPlot(cell.u, cell.v, estufa)
    else if (isCellCommand(command)) this.refreshPlot(command.u, command.v, estufa)
    else if (command.type === FARM_COMMAND.cut) this.refreshWild(command.pieceId)
    else this.showFishing(client, command, outcome, this.farm.doc)
  }

  /** The owner sets about something that takes a while: the others see it from its start, and nothing changes yet. */
  private onSetsAbout(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const command = parsePlayerCommand(message)
    if (!command || !farmer?.owner || client.userData?.replaced) return
    const map = this.mapWith(command, farmer.area)
    if (this.placeRefusalOf(command, farmer, map)) return
    const deed = beginningOf(command, this.deedScene(map, farmer))
    if (deed) this.showDeed(client, deed, true)
  }

  private deedScene(map: GameMap, { x, y }: FarmerState): DeedScene {
    return { doc: this.farm.doc, map, standsAt: { x, y }, workFootOf: (pieceId) => this.workFootOf(pieceId) }
  }

  /** Whether the farmer stands where the command can be done. */
  private placeRefusalOf(command: PlayerCommand, farmer: Vec2, map: GameMap) {
    return checkPlace(
      map,
      farmer,
      command,
      POSITION_SLACK_TILES,
      (pieceId) => this.workFootOf(pieceId),
      this.signFoot(command.type === FARM_COMMAND.growGarden ? command.garden : undefined),
      this.farm.doc.coop.hens,
      this.farm.doc.barn.animals,
    )
  }

  /** The others in the yard see the line go out and come in. */
  private showFishing(
    client: SeatClient,
    command: FarmCommand,
    { cast, catch: caught }: CommandOutcome,
    doc: PlayerDoc,
  ): void {
    if (command.type === FARM_COMMAND.cast && cast) this.lines.cast(client, cast, command, doc.tools)
    else if (caught) this.lines.ended(client, caught)
  }

  /** The yard or the building a command is judged in; its machines stand where the owner put them. */
  private mapWith({ type }: PlayerCommand, area: string): GameMap {
    if (!isInteriorMap(area)) return this.map
    const room = this.roomMap(area)
    const usesMachine =
      type === FARM_COMMAND.moer || type === FARM_COMMAND.porNaMaquina || type === FARM_COMMAND.pegarDaMaquina
    return usesMachine ? { ...room, pieces: roomPlaced(this.world.map, this.farm.doc.layout, area) } : room
  }

  /** Where a farmer works a wild thing from. */
  private workFootOf(pieceId: number): Vec2 | undefined {
    return wildWorkFootOf(this.farm.doc, this.farm.ground, this.world.wilds, pieceId, this.deps.now())
  }

  // --- The garden fence (#139, #314) --------------------------------------------------------------------------------

  /** Where the garden gate's sign stands now; none on a map without a field. */
  private signFoot(garden: GardenId = 'first'): { x: number; y: number } | undefined {
    const origin = this.fieldFor(garden)
    if (!origin) return undefined
    const sign = gardenSign(origin, gardenSizeFor(this.farm.doc, garden))
    return { x: sign.u, y: sign.v }
  }

  private fieldFor(id: GardenId = 'first') {
    const { layout } = this.farm.doc
    if (id === 'second') return layout.secondGarden
    return this.world.fieldOrigin && gardenOrigin(layout, this.world.fieldOrigin)
  }

  /**
   * The sign was paid: the rules take the réis and grow the garden, and everyone standing where the moving side lands
   * hops out with it (#314), moved here at once so a reload agrees (their screens play the hop). Refused, changing
   * nothing, when one of them could not land clear.
   */
  private growGarden(client: SeatClient, seq: number, command: GrowGardenCommand): void {
    const origin = this.fieldFor(command.garden)
    const size = gardenSizeFor(this.farm.doc, command.garden)
    const next = nextGardenStep(size)
    const ruled = checkBuyGardenStep(farmContext(this.farm, this.deps.now()), command.garden, command.plots)
    if (ruled) {
      this.refuse(client, seq, ruled)
      return
    }
    const hops = origin && next ? this.fenceHops(origin, size, next, command.garden) : []
    if (!hops) {
      this.refuse(client, seq, FARM_REFUSAL.fenceBlocked)
      return
    }
    const outcome = this.run(command, seq, client)
    if (outcome) {
      this.refuse(client, seq, outcome)
      return
    }
    for (const { farmer, x, y } of hops) {
      farmer.x = x
      farmer.y = y
      farmer.moving = false
    }
    this.setGardenView()
    if (command.garden === 'second') this.map = withLayout(this.world.map, this.farm.doc.layout, this.collision)
    this.state.layout = JSON.stringify(this.farm.doc.layout)
    this.refreshCollision()
  }

  /** Where each farmer the fence moves over lands, or null when one of them has nowhere free to land. */
  private fenceHops(
    origin: NonNullable<FarmWorld['fieldOrigin']>,
    from: GardenSize,
    to: GardenSize,
    id: GardenId = 'first',
  ): { farmer: FarmerState; x: number; y: number }[] | null {
    const grown = new CollisionGrid(this.world.map.widthTiles, this.world.map.heightTiles)
    this.blockGround(grown, id === 'first' ? to : gardenSizeFor(this.farm.doc), id === 'second' ? to : undefined)
    const hops: { farmer: FarmerState; x: number; y: number }[] = []
    for (const farmer of this.state.farmers.values()) {
      if (farmer.area !== MAP_ID.farm) continue
      const aim = fenceHop(origin, from, to, farmer)
      if (!aim) continue
      const landing = clearFenceLanding(origin, to, aim, grown)
      if (!landing) return null
      hops.push({ farmer, x: landing.x, y: landing.y })
    }
    return hops
  }

  /** The coop's hens, the barn's animals and the machines as the room shows them; assigning equal values sends nothing. */
  private setLivestockView(): void {
    this.state.machines = JSON.stringify(processorViews(this.farm.doc))
    this.setHensView()
    this.setBarnView()
  }

  private setHensView(): void {
    const { hens } = this.farm.doc.coop
    while (this.state.hens.length > hens.length) this.state.hens.pop()
    hens.forEach((hen, index) => {
      const view = { fed: hen.slot > 0, egg: hen.nest ?? -1 }
      const shown = this.state.hens.at(index)
      if (!shown) this.state.hens.push(new HenViewState(view))
      else {
        shown.fed = view.fed
        shown.egg = view.egg
      }
    })
  }

  private setBarnView(): void {
    const { animals } = this.farm.doc.barn
    const shown = this.state.barnAnimals
    while (shown.length > animals.length) shown.pop()
    animals.forEach((animal, index) => {
      const view = { kind: animal.kind, stall: animal.stall, fed: animal.slot > 0, milk: animal.milk ?? -1 }
      const current = shown.at(index)
      if (!current) shown.push(new BarnAnimalViewState(view))
      else Object.assign(current, view)
    })
  }

  /** The repairs as visitors draw them (#272); returns whether the levels changed. */
  private setRepairsView(): boolean {
    const view = repairsView(this.farm.doc, this.deps.now())
    this.state.job = JSON.stringify(this.farm.doc.builds[0] ?? null)
    this.state.repairs = JSON.stringify(view)
    const levels = JSON.stringify(view.levels)
    const changed = this.repairLevels !== undefined && this.repairLevels !== levels
    this.repairLevels = levels
    return changed
  }

  /** Unlike fishing, help changes the owner's job. Never trust a visitor's copy of its location or helper list. */
  private async onHelpBuild(client: SeatClient, message: unknown): Promise<void> {
    const seat = client.userData
    if (!seat || seat.replaced || !isRecord(message) || typeof message.startedAt !== 'number') return
    const refuse = (refusal: string) => client.send(FARM_MSG.buildHelp, { refusal } satisfies BuildHelp)
    if (seat.auth.playerId === this.ownerId) return refuse('not-friend')
    const friend = await this.deps.friends.areFriends(this.ownerId, seat.auth.playerId).catch(() => false)
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer || seat.replaced || !this.clients.includes(client)) return
    if (this.state.arrumando) return refuse('visita')
    if (!friend) return refuse('not-friend')
    const job = this.farm.doc.builds[0]
    const now = this.deps.now()
    if (!job || job.startedAt !== message.startedAt || job.readyAt <= now) return refuse(FARM_REFUSAL.noBuild)
    if (!this.isByWorkSite(job, farmer)) return refuse(PLACE_REFUSAL.tooFar)
    if (farmer.area !== MAP_ID.farm || seat.traveled) return refuse(PLACE_REFUSAL.tooFar)
    const refusal = helpBuild(this.farm.doc, seat.auth.playerId, now, farmer.name)
    if (refusal) return refuse(refusal)
    this.deps.store.markPlayerDirty(this.ownerId)
    const helper = this.deps.store.getPlayer(seat.auth.playerId)
    if (helper) {
      addReputation(helper, REPUTATION_POINTS.buildHelp, now)
      this.deps.store.markPlayerDirty(helper.id)
      this.sendDoc(client, helper)
    }
    this.setRepairsView()
    const owner = this.ownerClient()
    if (owner) this.sendDoc(owner, this.farm.doc)
    this.broadcast(FARM_MSG.buildHelp, { name: farmer.name, startedAt: job.startedAt } satisfies BuildHelp)
    const words = buildHelpWords(job, now)
    if (words) void this.deps.push?.tell(this.ownerId, PUSH_EVENT.build, '', words)
  }

  /** Whether somebody stands near enough to Tio's job to lend him a hand. */
  private isByWorkSite(job: Build, at: Vec2): boolean {
    const repair = typeof job.what === 'object' ? job.what.repair : null
    if (repair === REPAIR_ID.casa) {
      const house = this.map.pieces.find((p) => p.piece === FARM_PIECE.house)
      return !!house && isByHouseWork(house, at, POSITION_SLACK_TILES)
    }
    const second = typeof job.what === 'object' && job.what.garden === 'second'
    const site =
      job.place ??
      this.map.pieces.find((p) => repairOfFrame(p.piece) === repair && (p.id === SECOND_BICA_ID) === second)?.position
    return !!site && Math.hypot(site.x - at.x, site.y - at.y) <= PIECE_REACH_TILES + POSITION_SLACK_TILES
  }

  private setGardenView(): void {
    const { cols, rows } = gardenSizeFor(this.farm.doc)
    this.state.gardenCols = cols
    this.state.gardenRows = rows
  }

  // --- Thefts between friends (#191) --------------------------------------------------------------------------------

  /** The public mark survives the progress bar. The visit itself began when the friend came in (`resumeVisit`). */
  private markTheft(notice: TheftNotice): void {
    const farmer = this.state.farmers.get(notice.sessionId)
    if (!farmer || farmer.owner) return
    const thief = this.deps.store.getPlayer(farmer.playerId)
    if (!thief) return
    const visit = thief.steal.visit
    if (!visit || visit.ownerId !== this.ownerId) return
    if (notice.event === THEFT_EVENT.caught) {
      visit.caught = true
      blockThefts(thief, this.ownerId, this.deps.now())
      const client = this.clientOf(notice.sessionId)
      if (client) this.sendDoc(client, thief)
    }
    this.state.thieves.set(notice.sessionId, notice.event === THEFT_EVENT.started || (!!visit.last && !visit.caught))
    this.deps.store.markPlayerDirty(thief.id)
  }

  /** The guard dog barks at a theft (#191); an owner who is away hears him on their phone. */
  private barkToOwner(thiefSession: string): void {
    const thief = this.state.farmers.get(thiefSession)
    if (thief && hasGuardDog(this.farm.doc)) void this.deps.push?.tell(this.ownerId, PUSH_EVENT.dogBark, thief.playerId)
  }

  /** A visiting friend starts taking a ripe harvest; the owner never steals from themselves. */
  private onSteal(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (
      !farmer ||
      farmer.owner ||
      (farmer.area !== MAP_ID.farm &&
        farmer.area !== INTERIOR_MAP.estufa &&
        farmer.area !== INTERIOR_MAP.coop &&
        farmer.area !== INTERIOR_MAP.barn) ||
      client.userData?.traveled ||
      client.userData?.replaced ||
      this.state.arrumando ||
      !isStealRequest(message)
    )
      return
    if ('stall' in message) {
      const { size, animals } = this.farm.doc.barn
      if (farmer.area !== INTERIOR_MAP.barn || !size) return
      const stall = barnStations(size)[message.stall]
      const animal = animals.find((a) => a.stall === message.stall)
      if (stall && animal)
        this.thefts.start(client.sessionId, farmer.name, farmer, stall.position.x, stall.position.y, {
          animal: animal.id,
        })
      return
    }
    if ('nest' in message) {
      const { size, hens } = this.farm.doc.coop
      if (farmer.area !== INTERIOR_MAP.coop || !size) return
      const nest = coopStations(size)[message.nest]?.nest
      const hen = hens[message.nest]
      if (nest && hen) this.thefts.start(client.sessionId, farmer.name, farmer, nest.x, nest.y, { hen: hen.id })
      return
    }
    if ('tree' in message) {
      const spot = wildSpotOf(this.farm.doc, this.world.wilds, message.tree, this.deps.now())
      if (farmer.area === MAP_ID.farm && spot)
        this.thefts.start(client.sessionId, farmer.name, farmer, spot.u, spot.v, { tree: spot.id })
      return
    }
    if (farmer.area === MAP_ID.farm || farmer.area === INTERIOR_MAP.estufa)
      this.thefts.start(client.sessionId, farmer.name, farmer, message.u, message.v)
  }

  // --- Good luck powder between friends (#359) -----------------------------------------------------------------------

  /** A visiting friend throws it on a plant: the owner's doc takes it as a server command, which their screen replays. */
  private onThrowLuck(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const friend = this.visitorDoc(client.sessionId)
    if (!farmer || !friend || client.userData?.traveled || client.userData?.replaced || !isCellRequest(message)) return
    const refuse = (refusal: string) => client.send(FARM_MSG.luckRefused, { refusal } satisfies LuckRefused)
    if (this.state.arrumando) return refuse('visita')
    if (farmer.riding) return refuse(HORSE_REFUSAL.onHorse)
    const { u, v } = message
    const now = this.deps.now()
    const estufa = farmer.area === INTERIOR_MAP.estufa
    const farm = farmContext(this.farm, now)
    const ctx = estufa ? estufaContext(farm) : farm
    if (!ctx || (!estufa && farmer.area !== MAP_ID.farm)) return refuse(LUCK_REFUSAL.nothingGrows)
    const ownerOutdoors = this.ownerOutdoors()
    const refusal =
      checkPlace(estufa ? this.estufa : this.map, farmer, { type: FARM_COMMAND.harvest, u, v }, POSITION_SLACK_TILES) ??
      checkLuck(ctx, friend, u, v) ??
      this.apply(
        {
          type: FARM_COMMAND.blessed,
          u,
          v,
          friend: farmer.name,
          away: !ownerOutdoors,
          sky: this.sky.theftScenes(),
        },
        undefined,
        undefined,
        estufa,
      ).refusal
    if (refusal) return refuse(refusal)
    creditLuck(friend, this.ownerId, now)
    if (ownerOutdoors) this.noticeLuck(ownerOutdoors, friend, farmer.name)
    else this.tellAwayOwnerOfLuck(friend, farmer.name)
    this.deps.store.markPlayerDirty(friend.id)
    this.showDeed(client, cellDeed(CELL_DEED.wishLuck, [{ u, v }]))
    this.sendDoc(client, friend)
    this.refreshPlot(u, v, estufa)
    this.setLuckView(now)
  }

  /** An owner out of the game hears it on their phone, once per visit however many plants the friend blesses. */
  private tellAwayOwnerOfLuck({ steal: { visit } }: PlayerDoc, name: string): void {
    if (!visit || visit.luckTold || this.deps.notices.isConnected(this.ownerId)) return
    visit.luckTold = true
    void this.deps.push?.tell(this.ownerId, PUSH_EVENT.luck, '', luckWords(name))
  }

  /** An owner out on the farm sees a notice instead of Danilo's note, once per visit too. */
  private noticeLuck(owner: SeatClient, { steal: { visit } }: PlayerDoc, name: string): void {
    if (!visit || visit.luckNoticed) return
    visit.luckNoticed = true
    owner.send(SOCIAL_MSG.luckThrown, { name } satisfies FriendNotice)
  }

  /** The owner reached a marked visitor. Interrupt the current bar or return the latest harvest, never both. */
  private onCatchThief(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (
      !farmer?.owner ||
      (farmer.area !== MAP_ID.farm &&
        farmer.area !== INTERIOR_MAP.estufa &&
        farmer.area !== INTERIOR_MAP.coop &&
        farmer.area !== INTERIOR_MAP.barn) ||
      client.userData?.replaced ||
      !isCatchThiefRequest(message)
    )
      return
    const target = this.state.farmers.get(message.sessionId)
    if (
      client.userData?.traveled ||
      !target ||
      target.owner ||
      target.area !== farmer.area ||
      !this.state.thieves.get(message.sessionId) ||
      Math.hypot(target.x - farmer.x, target.y - farmer.y) > THEFT.catchTiles ||
      !isLineClear(this.collisionOf(farmer.area), farmer, target)
    )
      return
    if (this.thefts.caught(message.sessionId)) return
    const thief = this.visitorDoc(message.sessionId)
    if (!thief) return
    const result = recoverStolen(this.farm.doc, thief, target.name, this.deps.now())
    if (!result) return
    if (result.recovered === 'bag') this.state.thieves.set(message.sessionId, false)
    this.deps.store.markPlayerDirty(thief.id)
    this.deps.store.markPlayerDirty(this.ownerId)
    if (result.recovered === 'bag') this.sendDoc(client, this.farm.doc)
    const visitor = this.clientOf(message.sessionId)
    if (visitor) this.sendDoc(visitor, thief)
    const { u, v, itemId, quality } = result.held
    this.broadcast(FARM_MSG.theft, {
      event: THEFT_EVENT.caught,
      area: target.area,
      sessionId: message.sessionId,
      name: target.name,
      u,
      v,
      itemId,
      quality,
      recovered: result.recovered,
      qty: result.held.qty,
      waitMs: theftWait(this.deps.now()),
    } satisfies TheftNotice)
  }

  /** Why this visitor may not start taking from (u, v): where they stand, then the theft rules on both docs. */
  private theftRefusal(sessionId: string, u: number, v: number, target?: TheftSource): string | null {
    const farmer = this.state.farmers.get(sessionId)
    const thief = this.visitorDoc(sessionId)
    if (!farmer || !thief || (thief.steal.visit && thief.steal.visit.ownerId !== this.ownerId))
      return THEFT_REFUSAL.notRipe
    if (wasCaught(thief, this.ownerId, this.deps.now())) return THEFT_REFUSAL.caught
    const estufa = farmer.area === INTERIOR_MAP.estufa
    if (target && !('tree' in target)) {
      const milk = 'animal' in target
      if (milk && farmer.area !== INTERIOR_MAP.barn) return THEFT_REFUSAL.noMilk
      if (!milk && farmer.area !== INTERIOR_MAP.coop) return THEFT_REFUSAL.emptyNest
      const reach = checkPlace(
        milk ? this.barn : this.coop,
        farmer,
        milk
          ? { type: FARM_COMMAND.ordenhar, animal: target.animal }
          : { type: FARM_COMMAND.pegarOvo, hen: target.hen },
        POSITION_SLACK_TILES,
        undefined,
        undefined,
        this.farm.doc.coop.hens,
        this.farm.doc.barn.animals,
      )
      return reach ?? checkTheft(farmContext(this.farm, this.deps.now()), thief, u, v, target)
    }
    if (!estufa && farmer.area !== MAP_ID.farm) return THEFT_REFUSAL.notRipe
    const farm = farmContext(this.farm, this.deps.now())
    if (target) {
      const pick = { type: FARM_COMMAND.cut, pieceId: target.tree }
      const far = checkPlace(this.map, farmer, pick, POSITION_SLACK_TILES, (id) => this.workFootOf(id))
      return far ?? checkTheft(farm, thief, u, v, target)
    }
    const reach = checkPlace(
      estufa ? this.estufa : this.map,
      farmer,
      { type: FARM_COMMAND.harvest, u, v },
      POSITION_SLACK_TILES,
    )
    if (reach) return reach
    const ctx = estufa ? estufaContext(farm) : farm
    return ctx ? checkTheft(ctx, thief, u, v) : THEFT_REFUSAL.notRipe
  }

  /**
   * The bar filled: the owner's doc gives the harvest up as a server command (their screen replays it; away, Danilo's
   * note learns who took it), and it lands in the thief's bag with the stars the owner would have harvested.
   */
  private takeUnit(sessionId: string, u: number, v: number, target?: TheftSource): StolenUnit | string {
    const now = this.deps.now()
    const thief = this.visitorDoc(sessionId)
    const name = this.state.farmers.get(sessionId)?.name
    if (!thief || !name || thief.steal.visit?.ownerId !== this.ownerId) return THEFT_REFUSAL.notRipe
    const refusal = this.theftRefusal(sessionId, u, v, target)
    if (refusal) return refusal
    const estufa = this.state.farmers.get(sessionId)?.area === INTERIOR_MAP.estufa
    const outcome = this.apply(
      {
        type: FARM_COMMAND.robbed,
        u,
        v,
        ...target,
        thief: name,
        away: !this.ownerClient(),
        sky: this.sky.theftScenes(),
      },
      undefined,
      undefined,
      estufa,
    )
    if (outcome.refusal || !outcome.stolen) return outcome.refusal ?? THEFT_REFUSAL.notRipe
    receiveStolen(thief, outcome.stolen, now, u, v, !this.ownerClient())
    // Away in the village or elsewhere, the owner's HUD shows the loss as it happens.
    if (!this.ownerClient()) this.deps.notices.docChanged(this.ownerId)
    this.deps.store.markPlayerDirty(thief.id)
    const client = this.clientOf(sessionId)
    if (client) this.sendDoc(client, thief)
    if (!target) this.refreshPlot(u, v, estufa)
    else if ('tree' in target) this.refreshWild(target.tree)
    this.setTheftView(now)
    return outcome.stolen
  }

  private visitorDoc(sessionId: string): PlayerDoc | undefined {
    // Read from the farmer, not the connection: one whose player closed the game can still be caught.
    const playerId = this.state.farmers.get(sessionId)?.playerId
    return playerId && playerId !== this.ownerId ? this.deps.store.getPlayer(playerId) : undefined
  }

  // --- Rules --------------------------------------------------------------------------------------------------------

  /**
   * Runs a command on the owner's doc. Applied: marked for the next flush and sent to the seat that sent it (the
   * owner's current seat for a command the server runs itself, never a replaced one). Returns the refusal, if any
   * (nothing changed then).
   */
  private run(command: FarmCommand, seq?: number, sender?: SeatClient): string | null {
    return this.apply(command, seq, sender).refusal
  }

  /** `run`, with all the rules said about it (what a theft took). */
  private apply(command: FarmCommand, seq?: number, sender?: SeatClient, estufa = false): CommandOutcome {
    if (command.type !== FARM_COMMAND.tick) this.settleSoil()
    const now = this.deps.now()
    if (!estufa && command.type === FARM_COMMAND.till) {
      const rainAt = this.soil.rainAt(now)
      if (rainAt !== undefined) command = { ...command, rainAt }
    }
    const farm =
      command.type === FARM_COMMAND.mover || command.type === FARM_COMMAND.colocar
        ? {
            ...this.farm,
            occupants: [...this.state.farmers.entries()]
              .filter(([id]) => {
                const seat = this.clientOf(id)?.userData
                return !seat?.traveled && !seat?.replaced
              })
              .map(([, farmer]) => farmer),
          }
        : this.farm
    const { outcome, applied } = executeFarmCommand(farm, command, now, seq, this.deps.random, estufa)
    if (outcome.refusal) return outcome
    this.deps.store.markPlayerDirty(this.ownerId)
    if (outcome.bica && now - outcome.bica.at < BICA_LIVE_MS) {
      for (const row of outcome.bica.rows) for (const { u, v } of row) this.setPlot(tileKey(u, v), now)
      for (const peer of this.clients)
        if (this.state.farmers.get(peer.sessionId)?.area === MAP_ID.farm) peer.send(FARM_MSG.bica, outcome.bica)
    }
    if (outcome.readMail) this.deps.store.archive(this.ownerId, outcome.readMail)
    if (outcome.grown) this.grew(outcome.grown)
    if (outcome.fell) this.grew(outcome.fell)
    if (outcome.planted !== undefined) this.grew([outcome.planted])
    if (isLayoutCommand(command) || outcome.nest !== undefined) this.relayout()
    if (command.type === FARM_COMMAND.mover && 'garden' in command.piece) {
      for (const key of this.state.plots.keys()) if (!this.farm.doc.tiles[key]) this.state.plots.delete(key)
      for (const key of Object.keys(this.farm.doc.tiles)) this.setPlot(key, now)
    }
    this.setLivestockView()
    // A bigger garden or a new animal raises the farm's theft ceiling at once (#651).
    this.setTheftView(now)
    // A repair Tio finished (the tick settles his jobs) swaps its piece for everyone; a mended bridge opens its deck,
    // and a renovated house has another room inside.
    if (this.setRepairsView()) {
      this.refreshCollision()
      this.refreshRooms()
    }
    // A coop or barn Tio made bigger has a new room inside.
    if (outcome.built) {
      if (
        outcome.built.some(
          (what) => what === BUILD_ID.secondGarden || (typeof what === 'object' && what.garden === 'second'),
        )
      )
        this.relayout()
      this.refreshRooms()
      this.stepOff()
    }
    const answered = sender ?? this.ownerClient()
    if (answered && !answered.userData?.replaced) answered.send(FARM_MSG.applied, applied satisfies AppliedCommand)
    return outcome
  }

  /** The player's own doc; for the owner, settled to now first (rested XP, the box at midnight). */
  protected override sendDoc(client: SeatClient, doc: PlayerDoc, entering = false): void {
    const owner = doc === this.farm.doc
    // An offline sale settles on entry. A resync on the same seat must not pay ahead of Danilo.
    if (owner && !this.danilo?.active && (entering || !this.ensureRound())) this.run(this.tick())
    const message: DocMessage = { doc, serverTime: this.deps.now(), answeredSeq: client.userData!.lastSeq }
    client.send(FARM_MSG.doc, message)
    this.sky.join(client)
    if (owner) this.sendGauges(client)
  }

  protected override readonly broadcastSky = (type: string, message: SkyMessage | TrailSkiesMessage) => {
    this.broadcast(type, message)
    this.sendGauges(this.ownerClient())
  }

  /** What the farm's weather instruments read, to its owner (#306): only the readings of the instruments standing on it. */
  private sendGauges(client: SeatClient | undefined): void {
    const weather = this.deps.weather
    if (!client || !weather) return
    const rainChance = weather.rainChanceAt(this.farm.doc.farm.world)
    const gauges = this.soil.gauges(this.farm.doc, this.deps.now(), rainChance)
    client.send(FARM_MSG.gauges, { gauges } satisfies GaugesMessage)
  }

  /**
   * What a visiting friend does (#405), run on their own doc: their energy, XP, album and bag; the water and its fish
   * are this farm's. The friend's doc is not touched. The answer goes to the visitor alone, as the owner's do.
   */
  private runForVisitor(client: SeatClient, command: VisitorCommand, seq: number): void {
    const doc = this.docOf(client)
    if (!doc) return
    const visit: FarmState = { doc, ground: this.world.newGround(), waterBiome: this.farm.doc.farm.biome }
    const { outcome, applied } = executeFarmCommand(visit, command, this.deps.now(), seq, this.deps.random)
    if (outcome.refusal) {
      this.refuse(client, seq, outcome.refusal)
      return
    }
    this.deps.store.markPlayerDirty(doc.id)
    client.send(FARM_MSG.applied, applied satisfies AppliedCommand)
    const farmer = this.state.farmers.get(client.sessionId)
    if (farmer && command.type === FARM_COMMAND.comerFornada) this.showDeed(client, mealDeed(farmer, command.product))
    this.showFishing(client, command, outcome, doc)
  }

  /** The doc a seat plays on: the farm's for its owner, a visitor's own. */
  private docOf(client: SeatClient): PlayerDoc | undefined {
    const playerId = client.userData?.auth.playerId
    return playerId === this.ownerId ? this.farm.doc : playerId ? this.deps.store.getPlayer(playerId) : undefined
  }

  /** A refusal carries the seat's whole doc, to start again from. */
  private refuse(client: SeatClient, seq: number, refusal: string): void {
    const doc = this.docOf(client)
    if (!doc) return
    const reply: RefusedMessage = { seq, refusal, doc, serverTime: this.deps.now() }
    client.send(FARM_MSG.refused, reply)
  }

  /**
   * The game sees the owner while they are here: rested XP stays fair and the box pays at midnight. With something in
   * the box or letters for the mailbox at midnight, Danilo comes for them: the box is paid when he reaches it and the
   * letters go in when he reaches the mailbox (#289), not before.
   */
  private tickOwner(): void {
    if (!this.ownerClient()) return
    seatHeld(this.deps, this.ownerId)
    if (!this.ensureRound()) this.run(this.tick())
  }

  /** Start a pending round once, whichever clock gets to midnight first. */
  private ensureRound(): boolean {
    if (this.danilo?.active) return true
    // On a Monday Ana's championship letter must be there before he starts.
    this.deps.championship?.turn()
    const stops = this.dueStops()
    if (this.danilo && stops.length > 0) {
      this.daniloBringsLetters = stops.some((stop) => stop.kind === 'mailbox')
      this.danilo.start(stops)
      const index = Math.floor(this.deps.random() * DANILO_LINES.greet.length)
      this.broadcast(FARM_MSG.danilo, { line: 'greet', index, reis: 0 } satisfies DaniloSaidMessage)
      return true
    }
    return false
  }

  /** Where Danilo has something to do now: the box if it is due, the mailbox if letters are. */
  private dueStops(): DaniloStop[] {
    const now = this.deps.now()
    const { box, mailbox } = this.daniloStops
    const stops: DaniloStop[] = []
    if (box && isShippingDue(this.farm.doc, now)) stops.push(box)
    if (mailbox && areLettersDue(this.farm.doc, now)) stops.push(mailbox)
    return stops
  }

  // --- Danilo -------------------------------------------------------------------------------------------------------

  private makeDanilo(): DaniloVisit | undefined {
    const { map } = this
    const gate = map.spawns.get(MAP_SPAWN.farmFromVillage)
    if (!gate) return undefined
    const stopAt = (kind: DaniloStop['kind'], piece: string, pauseMs: number): DaniloStop | undefined => {
      const faces = map.pieces.find((placed) => placed.piece === piece)?.position
      if (!faces) return undefined
      return { kind, faces, pauseMs, stand: standBeside(this.collision, faces, DANILO_STAND_REACH) }
    }
    this.daniloStops = {
      box: stopAt('box', FARM_PIECE.shippingBox, DANILO_BOX_PAUSE_MS),
      mailbox: stopAt('mailbox', FARM_PIECE.mailbox, DANILO_MAILBOX_PAUSE_MS),
    }
    return new DaniloVisit(this.state.danilo, gate, this.collision)
  }

  private updateDanilo(deltaMs: number): void {
    const event = this.danilo?.update(deltaMs, this.deps.now())
    // The owner left meanwhile: nothing is paid in an empty farm; their note and letters wait for the next entry.
    if (!this.ownerClient()) return
    if (event === 'box') this.daniloAtBox()
    else if (event === 'mailbox') this.daniloAtMailbox()
  }

  /** At the box he collects and pays (the owner's coins fly), and the owner has been told in person. */
  private daniloAtBox(): void {
    const now = this.deps.now()
    this.run({ ...this.tick(), holdLetters: this.daniloBringsLetters })
    const payout = this.farm.doc.shipping.lastPayout
    const fresh = payout && !payout.seen && payout.day === brazilDay(now)
    const said: DaniloSaidMessage = fresh
      ? { line: 'paid', index: 0, reis: payout.reis }
      : { line: 'empty', index: 0, reis: 0 }
    this.broadcast(FARM_MSG.danilo, said)
    // After the paid line so the owner's coin flight is in place when the balance starts rolling.
    if (fresh) this.run({ type: FARM_COMMAND.announcePayout })
  }

  /** At the mailbox he puts the letters in (the flag goes up for the owner) and says so (#289). */
  private daniloAtMailbox(): void {
    this.daniloBringsLetters = false
    const unread = unreadLetters(this.farm.doc).length
    this.run(this.tick())
    if (unreadLetters(this.farm.doc).length > unread)
      this.broadcast(FARM_MSG.danilo, { line: 'letters', index: 0, reis: 0 } satisfies DaniloSaidMessage)
  }

  /** The server's tick: where every farmer stands goes with it, so nothing grows under anyone (#147). */
  private tick(): TickCommand {
    const soil = this.soil.weather(this.farm.doc, this.deps.now())
    return { type: FARM_COMMAND.tick, farmers: this.farmersNow(), ...(soil && { soil }) }
  }

  /** Where every farmer on the farm stands (tiles). */
  private farmersNow(): WildPlace[] {
    return [...this.state.farmers.values()]
      .filter((f) => f.area === MAP_ID.farm)
      .map((farmer) => ({ u: farmer.x, v: farmer.y }))
  }

  /** Lets the weather of the hours since the last settle act on the soil, before anything reads or changes its water (#302). */
  private settleSoil(): void {
    const soil = this.soil.weather(this.farm.doc, this.deps.now())
    if (
      (soil && (soil.hours.length > 0 || this.farm.doc.soilHour === 0)) ||
      (this.farm.fieldOrigin && bicaDue(this.farm.doc, this.deps.now()))
    ) {
      // A new hour can reach the soil before the owner's minute timer, or while Danilo is walking.
      // Settle the weather immediately, but let him empty the box and deliver his letters at their stops.
      const visiting = !!this.ownerClient() && this.ensureRound()
      this.run({
        type: FARM_COMMAND.tick,
        farmers: this.farmersNow(),
        soil,
        holdShipping: visiting,
        holdLetters: visiting && this.daniloBringsLetters,
      })
    }
  }

  /** Rocks grew by themselves or a tree seed was planted: visitors see them and everyone walks round them. */
  private grew(ids: readonly number[]): void {
    const now = this.deps.now()
    for (const id of ids) this.setWild(id, now)
    // The first settle runs in onCreate before the collision exists; it is built from the doc right after.
    if (this.collision) this.refreshCollision()
  }

  // --- Views --------------------------------------------------------------------------------------------------------

  /** Whether the farm may be robbed now, and its count against today's ceiling (#651). */
  private setTheftView(now: EpochMs): void {
    const { doc } = this.farm
    const refusal = victimRefusal(doc, now)
    this.state.robbable = refusal === null
    this.state.theftLimit = refusal === THEFT_REFUSAL.victimLimit
    this.state.theftsSuffered = countToday(doc.steal.lostToday, now)
    this.state.theftCeiling = victimDayLimit(doc)
  }

  /** How many of the farm's plants took good luck powder today (#359). */
  private setLuckView(now: EpochMs): void {
    this.state.luckReceived = countToday(this.farm.doc.luck.received, now)
  }

  private refreshPlots(): void {
    // Check the midnight crossing even if the weather service has not advanced its hour yet.
    if (this.ownerClient()) this.ensureRound()
    this.settleSoil()
    const now = this.deps.now()
    applyTilesToGround(this.farm.ground, this.farm.doc, now)
    for (const key of Object.keys(this.farm.doc.tiles)) this.setPlot(key, now)
    for (const key of Object.keys(this.farm.doc.estufa ?? {})) this.setPlot(key, now, true)
    this.setTheftView(now)
    this.setLuckView(now)
    // Twigs fall again and stumps grow back with time, the map's own stumps too (#149); planted seeds grow (#150).
    let grownChanged = false
    for (const id of wildIdsTimeChanges(this.farm.doc, this.world.wilds)) {
      if (this.setWild(id, now) && isGrownWildId(id)) grownChanged = true
    }
    // A planted seed that became a tree now blocks its footprint.
    if (grownChanged) this.refreshCollision()
  }

  /** A blow landed: what stands there now, and the ground it frees once cleared away. */
  private refreshWild(pieceId: number): void {
    this.setWild(pieceId, this.deps.now())
    this.state.rockMarks = JSON.stringify(this.farm.doc.rockMarks)
    this.refreshCollision()
  }

  /** Shows what stands on a wild piece now; returns whether its stage changed. */
  private setWild(pieceId: number, now: number): boolean {
    // A thing that grew by itself and was cleared away is gone from the doc: gone from the view too.
    if (isGrownWildId(pieceId) && !this.farm.doc.wilds[pieceId]) {
      return this.state.wilds.delete(String(pieceId))
    }
    const spot = wildSpotOf(this.farm.doc, this.world.wilds, pieceId, now)
    if (!spot) return false
    const standing = wildNow(this.farm.doc, this.farm.ground, spot, now)
    const { hits } = standing
    const stage = standing.stage ?? ''
    const at = placeOfWild(this.farm.doc, pieceId)
    const view = this.state.wilds.get(String(pieceId))
    if (!view) {
      this.state.wilds.set(
        String(pieceId),
        new WildViewState({ stage, hits, moved: at !== null, u: at?.u ?? 0, v: at?.v ?? 0 }),
      )
      return true
    }
    const changed = view.stage !== stage
    // Assigning equal values sends nothing: the schema only encodes real changes.
    view.stage = stage
    view.hits = hits
    view.moved = at !== null
    view.u = at?.u ?? 0
    view.v = at?.v ?? 0
    return changed
  }

  private refreshCollision(): void {
    this.blockGround(this.collision, gardenSizeFor(this.farm.doc))
    this.horses?.refresh()
  }

  /**
   * A piece moved (#257): the map, the ground, the room's layout and Danilo's round follow it, and a farmer standing
   * where it now stands steps off to the nearest free ground.
   */
  private refreshRooms() {
    this.barnCollision = roomCollision(this.barn, this.world.map, this.farm.doc.layout)
    this.coopCollision = roomCollision(this.coop, this.world.map, this.farm.doc.layout)
    this.farm.interior = this.roomMap(this.farm.doc.location.mapId)
    this.houseCollision = roomCollision(this.house, this.world.map, this.farm.doc.layout)
  }
  private relayout(): void {
    this.refreshRooms()
    for (const key of this.state.radios.keys()) {
      if (!this.farm.doc.layout.placed.some((p) => p.id === Number(key))) this.state.radios.delete(key)
    }
    this.map = withLayout(this.world.map, this.farm.doc.layout, this.collision)
    this.refreshCollision()
    this.state.layout = JSON.stringify(this.farm.doc.layout)
    this.deps.gateNews.changed(this.farm.doc.id)
    this.stepOff()
    if (!this.danilo?.active) this.danilo = this.makeDanilo()
  }

  /** A work was ordered, or ended, with the owner in the village: it shows here at once, and whoever is on it steps off. */
  private workChanged(): void {
    this.relayout()
    this.setRepairsView()
  }

  override onDispose(): void {
    super.onDispose()
    this.stopNews?.()
  }

  /** The farm's ground blockers with the garden fence at `garden`'s size. */
  private blockGround(grid: CollisionGrid, garden: GardenSize, secondSize?: GardenSize): void {
    blockLaidOutGround(
      grid,
      { ...this.farm, wilds: this.world.wilds, now: this.deps.now() },
      this.map,
      garden,
      secondSize,
    )
  }

  private refreshPlot(u: number, v: number, estufa = false): void {
    this.setPlot(tileKey(u, v), this.deps.now(), estufa)
  }

  private setPlot(key: string, now: number, estufa = false): void {
    const plots = estufa ? this.state.estufaPlots : this.state.plots
    const tile = estufa ? this.farm.doc.estufa?.[key] : this.farm.doc.tiles[key]
    if (!tile) return
    const view = plotViewOf(tile, now, estufa ? undefined : farmGrowth(this.farm.doc))
    const plot = plots.get(key)
    if (!plot) {
      plots.set(key, new PlotState(view))
      return
    }
    // Assigning equal values sends nothing: the schema only encodes real changes.
    plot.tilled = view.tilled
    plot.water = view.water
    plot.cropId = view.cropId
    plot.stage = view.stage
    plot.spare = view.spare
    plot.lucky = view.lucky
  }

  // --- Seats --------------------------------------------------------------------------------------------------------

  private clientOf(sessionId: string): SeatClient | undefined {
    return this.clients.find((client) => client.sessionId === sessionId)
  }

  /** The owner while out on the farm: not away, nor inside one of its buildings. */
  private ownerOutdoors(): SeatClient | undefined {
    const owner = this.ownerClient()
    return owner && this.state.farmers.get(owner.sessionId)?.area === MAP_ID.farm ? owner : undefined
  }

  private ownerClient(): SeatClient | undefined {
    for (const client of this.clients) {
      if (client.userData?.auth.playerId === this.ownerId && !client.userData.replaced) return client
    }
    return undefined
  }

  /** The owner, while on the farm, hears who came and went (#169); away, nobody is told. */
  private tellOwner(event: VisitorEvent, name: string): void {
    this.ownerClient()?.send(FARM_MSG.visitor, { event, name } satisfies VisitorNotice)
  }

  /**
   * Visitors come in at the farm's entrance (Lucas 2026-12-16), seated just inside its gate so they are seen walking in
   * through it (#168); the owner's saved spot is private.
   */
  private visitorSpawn(): { x: number; y: number } {
    const entrance = this.map.spawns.get(MAP_SPAWN.farmFromVillage) ?? this.farm.doc.location
    return visitorEntry(
      entrance,
      this.map.doors[0],
      (point) => !this.collision.isSquareBlocked(point.x, point.y, FOOTPRINT_HALF_SIZE_TILES),
    )
  }
}

/** Binds the room to the server's store, world, clock and dice (Colyseus builds rooms with no arguments). */
export function farmRoomWith(deps: FarmRoomDeps): new () => FarmRoom {
  return class BoundFarmRoom extends FarmRoom {
    protected readonly deps = deps
  }
}

function isStealRequest(value: unknown): value is StealRequest {
  if (!isRecord(value)) return false
  if ('stall' in value) return Number.isSafeInteger(value.stall) && !('u' in value || 'v' in value || 'nest' in value)
  if ('nest' in value) return Number.isSafeInteger(value.nest) && !('u' in value || 'v' in value)
  if ('tree' in value) return Number.isSafeInteger(value.tree) && !('u' in value || 'v' in value)
  return Number.isInteger(value.u) && Number.isInteger(value.v)
}

function isCellRequest(value: unknown): value is LuckRequest {
  return isRecord(value) && Number.isInteger(value.u) && Number.isInteger(value.v)
}

function isCatchThiefRequest(value: unknown): value is CatchThiefRequest {
  return isRecord(value) && typeof value.sessionId === 'string'
}
