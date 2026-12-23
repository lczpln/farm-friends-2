import { CloseCode, Room, type Client } from '@colyseus/core'
import {
  roomCollision,
  CollisionGrid,
  checkTravel,
  withinDoorReach,
  KNOCK_COOLDOWN_MS,
  type Knocked,
  INTERIOR_MAP,
  estufaSideOf,
  estufaContext,
  isInteriorMap,
  livestockEntrance,
  coopStations,
  barnStations,
  type AnimalTheft,
  takeBarnArrivalCalls,
  roomPlaced,
  type EnterReply,
  FARM_COMMAND,
  FOREST_TALLY,
  isTreeFrame,
  isLayoutCommand,
  FACINGS,
  FARM_CLOSE,
  MALFORMED_COMMAND_REFUSAL,
  FARM_MSG,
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
  isVisitorCommand,
  parsePlayerCommand,
  plotViewOf,
  POSITION_SLACK_TILES,
  seasonGrowth,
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
  fenceHop,
  checkBuyGardenStep,
  farmContext,
  bicaDue,
  BICA_LIVE_MS,
  gardenSign,
  gardenOrigin,
  removeStarterSoil,
  GARDEN_START,
  nextGardenStep,
  FARM_REFUSAL,
  helpBuild,
  repairOfFrame,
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
  type PlayerDoc,
  type VisitorCommand,
  type WildPlace,
  type PlayerId,
  type RefusedMessage,
  type TimeReply,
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
  isLineClear,
  type TheftNotice,
  receiveStolen,
  victimRefusal,
  victimDayLimit,
  countToday,
  type EpochMs,
  THEFT_EVENT,
  THEFT_REFUSAL,
  type CommandOutcome,
  type StealRequest,
  type CatchThiefRequest,
  type StolenUnit,
  repairsView,
} from '@ff2/shared'
import type { PlayerNotices } from '../social/PlayerNotices'
import type { GameStore } from '../store/GameStore'
import {
  BarnAnimalViewState,
  FarmerState,
  FarmRoomState,
  HenViewState,
  PlotState,
  WildViewState,
} from './FarmRoomState'
import type { FarmWorld, FarmWorlds } from './farmWorld'
import { SKY_CHECK_MS, SkyFeed, type SkySource } from './skyFeed'
import { SoilFeed, type SoilSource } from './soilFeed'
import { FarmThefts } from './farmThefts'
import { DaniloVisit, standBeside, type DaniloStop } from './daniloVisit'
import { answerTravel } from './travel'
import { tallyTree } from './forestRanking'
import { holdSeat, seatClosed, seatOpened } from './presence'
import { applyMove, isRecord } from './walking'
import type { WorldMaps } from './worldMaps'
import {
  MAX_MESSAGES_PER_SECOND,
  NPC_TICK_MS,
  OWNER_TICK_MS,
  PLOT_VIEW_REFRESH_MS,
  RECONNECT_WINDOW_SECONDS,
  CLOSED_SEAT_SECONDS,
  SEAT_RESERVATION_SECONDS,
} from './constants'
import { openRoomVoice } from '../voice/roomVoice'
import type { VoicePairs } from '../voice/VoicePairs'

/** How far from the shipping box or the mailbox Danilo looks for a free cell to stand on (tiles). */
const DANILO_STAND_REACH = 2
/** How far from where a moved piece now stands a farmer on it looks for free ground (tiles, #257). */
const MOVED_OFF_REACH_TILES = 3

export interface FarmRoomDeps {
  friends: { nameOf(id: string): Promise<string | null>; areFriends(one: string, other: string): Promise<boolean> }
  store: GameStore
  /** The farm maps, one per biome kind: a room plays its owner's. */
  worlds: FarmWorlds
  /** Every map, for doors (the farm gate leads to the village). */
  maps: WorldMaps
  /** Server clock (tests pass a fake one). */
  now: () => number
  /** Dice for the rules (tests pass fixed ones). */
  random: () => number
  /** Where the server tells a player something wherever they play (a friend request). */
  notices: PlayerNotices
  /** The world sky (#300); rooms tell their players the sky at their point. */
  weather?: SkySource & SoilSource
  /** The forest pool of #319 (the forest sign shows it, #321); the Morro's own trees when left out. */
  forestPool?: () => number
}

/** What the room is created for: one farm, by its owner's id. */
export interface FarmRoomOptions {
  ownerId: PlayerId
}

/** Who holds a seat, decided by the HTTP route from the session (never by the client). */
export interface SeatAuth {
  playerId: PlayerId
  name: string
}

/** Per seat (kept across a reconnect): the walking check, whether they left through a door, the commands taken. */
interface FarmerSession {
  auth: SeatAuth
  steps: StepBudget
  traveled: boolean
  /** The last command sequence number taken: a command at or below it was already run and is ignored. */
  lastSeq: number
  /** Another seat of the same player took this one's place: it ends without waiting for a reconnect. */
  replaced: boolean
  /** Stops this seat hearing the player's notices (on leaving). */
  stopNotices: () => void
}

type FarmClient = Client<{ userData: FarmerSession; auth: SeatAuth }>

/**
 * One farm's room: the owner and visitors walk together; the owner works the farm. A view, not an owner of data
 * (rewrite plan): the farm's truth is its owner's doc in the GameStore, changed only through shared commands, and
 * the schema state is what players draw. The server decides everything: the client sends what it wants, the room
 * checks where the farmer stands, the rules check energy, tools and items, and the owner gets back exactly what was
 * applied (or the whole doc after a refusal).
 */
export abstract class FarmRoom extends Room<{ state: FarmRoomState; client: FarmClient }> {
  protected abstract readonly deps: FarmRoomDeps
  override maxMessagesPerSecond = MAX_MESSAGES_PER_SECOND
  override seatReservationTimeout = SEAT_RESERVATION_SECONDS
  override state = new FarmRoomState()

  private ownerId = ''
  private readonly lastDecoration = new Map<string, number>()
  private readonly lastKnock = new Map<string, number>()
  private farm!: FarmState
  private world!: FarmWorld
  /** The farm's own ground blockers: the map's, minus the wild pieces its owner cleared away. */
  private collision!: CollisionGrid
  /** Never mutate the global bedroom shared by all farms. */
  private bedroomCollision!: CollisionGrid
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
    return area === INTERIOR_MAP.barn ? this.barn : area === INTERIOR_MAP.coop ? this.coop : this.deps.maps.bedroom
  }
  /** The farm map as its owner laid it out (#257): every check of where a piece stands reads this one. */
  private map!: GameMap
  /** Danilo's midnight round; none on a map without a gate. */
  private danilo: DaniloVisit | undefined
  /** The sky at this farm's point, told to everyone on it. */
  private sky!: SkyFeed
  /** The weather this farm's soil has not felt yet (#302). */
  private soil!: SoilFeed
  /** Visiting friends taking from ripe plots (#191). */
  private readonly thefts = new FarmThefts({
    later: (run, ms) => this.clock.setTimeout(run, ms),
    takeMs: (sessionId) => {
      const thief = this.thiefDoc(sessionId)
      return thief ? theftMsOf(thief, this.deps.now()) : THEFT.takeMs
    },
    refusal: (sessionId, u, v, target) => this.theftRefusal(sessionId, u, v, target),
    take: (sessionId, u, v, target) => this.takeUnit(sessionId, u, v, target),
    broadcast: (notice) => {
      this.markTheft(notice)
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
  /** Proximity voice between the players here (#660). */
  private voice!: VoicePairs

  override async onCreate(options: FarmRoomOptions): Promise<void> {
    const doc = this.deps.store.getPlayer(options.ownerId)
    if (!doc) throw new Error(`no farm for player ${options.ownerId}`)
    this.ownerId = options.ownerId
    this.world = this.deps.worlds.of(doc.farm.biome)

    this.farm = {
      interior: this.deps.maps.bedroom,
      doc,
      ground: this.world.newGround(),
      wilds: this.world.wilds,
      fieldOrigin: this.world.fieldOrigin,
    }
    this.refreshRooms()
    this.soil = new SoilFeed(this.deps.weather, doc.farm.world, doc.farm.biome)
    // A farm nobody opened for days reads the weather it missed before its first seat, so rain it got is settled first.
    await this.soil.load(doc)
    this.settleSoil()
    this.state.biome = doc.farm.biome
    this.state.farmName = doc.farm.name
    this.setGardenView()
    this.setAnimalsView()
    this.setRepairsView()
    removeStarterSoil(this.farm.ground, doc.layout)
    applyTilesToGround(this.farm.ground, doc, this.deps.now())
    attachGardenBica({ ...this.farm, wilds: this.world.wilds, now: this.deps.now() })
    protectFarmScenery({ ...this.farm, wilds: this.world.wilds, now: this.deps.now() })
    this.collision = new CollisionGrid(this.world.map.widthTiles, this.world.map.heightTiles)
    this.map = withLayout(this.world.map, doc.layout, this.collision)
    this.state.layout = JSON.stringify(doc.layout)
    this.refreshCollision()
    this.refreshPlots()

    this.voice = openRoomVoice(this, this.state.farmers, this.deps)
    this.onMessage(FARM_MSG.beginEdit, (client) => {
      if (!this.isCurrentOwner(client) || this.state.arrumando) return
      if (this.hasVisitor()) client.send(FARM_MSG.editDenied, {})
      else this.state.arrumando = true
    })
    this.onMessage(FARM_MSG.cancelEdit, (client) => this.endEdit(client))
    this.onMessage(FARM_MSG.move, (client, message) => this.onMove(client, message))
    this.onMessage(FARM_MSG.command, (client, message) => this.onCommand(client, message))
    this.onMessage(FARM_MSG.time, (client, message) => this.onTime(client, message))
    this.onMessage(USE_DECORATION, (client, id: unknown) => {
      const seat = client.userData
      const farmer = this.state.farmers.get(client.sessionId)
      if (!seat || seat.traveled || seat.replaced || !farmer || this.state.arrumando) return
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
    this.onMessage(TRAVEL_MSG.travel, (client, message) => this.onTravel(client, message))
    this.sky = new SkyFeed(this.deps.weather, doc.farm.world)
    this.clock.setInterval(
      () =>
        this.sky.tick((type, message) => {
          this.broadcast(type, message)
          this.sendGauges(this.ownerClient())
        }),
      SKY_CHECK_MS,
    )
    this.onMessage(FARM_MSG.helpBuild, (client, message) => this.onHelpBuild(client, message))
    this.onMessage(FARM_MSG.steal, (client, message) => this.onSteal(client, message))
    this.onMessage(FARM_MSG.catchThief, (client, message) => this.onCatchThief(client, message))
    this.clock.setInterval(() => this.tickOwner(), OWNER_TICK_MS)
    this.clock.setInterval(() => this.refreshPlots(), PLOT_VIEW_REFRESH_MS)
    this.danilo = this.makeDanilo()
    this.clock.setInterval(() => this.updateDanilo(NPC_TICK_MS), NPC_TICK_MS)
  }

  override onJoin(client: FarmClient, _options: unknown, auth: SeatAuth): void {
    const owner = auth.playerId === this.ownerId
    const doc = owner ? this.farm.doc : this.deps.store.getPlayer(auth.playerId)
    if (!doc) throw new Error(`no doc for player ${auth.playerId}`)
    if (owner) this.state.arrumando = false
    // The doc says where the player last stood, so the farmer taken over goes on from there.
    const before = this.takeOver(client, auth.playerId)
    const spawn = owner ? doc.location : this.resumeVisit(doc)
    seatOpened(this.deps, auth.playerId)
    client.userData = {
      auth,
      steps: new StepBudget(this.deps.now()),
      traveled: false,
      lastSeq: 0,
      replaced: false,
      stopNotices: this.deps.notices.connectPlayer(
        doc,
        this.deps.store,
        this.deps.now(),
        (type, message) => client.send(type, message),
        () => this.sendDoc(client, doc),
      ),
    }
    this.state.farmers.set(
      client.sessionId,
      new FarmerState({
        playerId: auth.playerId,
        name: auth.name,
        look: JSON.stringify(doc.look),
        owner,
        area: owner ? doc.location.mapId : MAP_ID.farm,
        x: spawn.x,
        y: spawn.y,
        facing: before?.facing ?? FACINGS[0],
        moving: false,
      }),
    )
    const visit = owner ? undefined : doc.steal.visit
    if (visit?.last || visit?.caught) this.state.thieves.set(client.sessionId, !visit.caught)
    this.sendDoc(client, doc, true)
    if (!owner && !before)
      this.tellOwner(this.state.arrumando ? VISITOR_EVENT.waiting : VISITOR_EVENT.arrived, auth.name)
  }

  /**
   * A connection dropped (a phone changing networks, a blip): the seat waits for the client to reconnect on its own,
   * and the farmer stands still meanwhile, where they can still be caught. A replaced seat, or one that went through a
   * door, ends at once.
   */
  override onDrop(client: FarmClient, code?: number): void {
    this.voice.left(client.sessionId)
    this.endEdit(client)
    client.userData?.stopNotices()
    if (client.userData?.replaced || client.userData?.traveled) return
    // The browser closed or left the page: nobody comes back on this seat, but the farmer does not vanish at once.
    void this.holdFarmer(client, code === CloseCode.GOING_AWAY ? CLOSED_SEAT_SECONDS : RECONNECT_WINDOW_SECONDS)
  }

  /** The farmer stands where they were while their seat waits; when it runs out Colyseus ends it (onLeave). */
  private async holdFarmer(client: FarmClient, seconds: number): Promise<boolean> {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer || !client.userData) return false
    farmer.moving = false
    this.thefts.left(client.sessionId)
    this.keepPlace(client)
    return holdSeat(this.deps, this, client, client.userData.auth.playerId, seconds)
  }

  /**
   * Saves where the farmer stands, so the player comes back there: the owner in their own doc, a visitor in their visit
   * (a guest inside a building comes back outside its door). Through the gate, the doc already says where they arrived.
   */
  private keepPlace(client: FarmClient): void {
    const seat = client.userData
    const farmer = this.state.farmers.get(client.sessionId)
    if (!seat || !farmer || seat.traveled || seat.replaced) return
    const { x, y, area } = farmer
    const doc = farmer.owner ? this.farm.doc : this.deps.store.getPlayer(farmer.playerId)
    // A connection left behind may close after the owner went on to the village: keep that.
    if (farmer.owner && area === this.farm.doc.location.mapId) Object.assign(this.farm.doc.location, { x, y })
    else if (!farmer.owner && area === MAP_ID.farm && doc?.steal.visit?.ownerId === this.ownerId)
      Object.assign(doc.steal.visit, { x, y })
    else return
    this.deps.store.markPlayerDirty(farmer.playerId)
  }

  /** Back on the same seat: the player gets their doc again (answers sent while away were lost). */
  override onReconnect(client: FarmClient): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (farmer?.owner) {
      // A door acknowledgement can be lost with the socket. The client only consumes this if still waiting.
      client.send(TRAVEL_MSG.entered, {
        area: farmer.area,
        x: farmer.x,
        y: farmer.y,
        refused: false,
      } satisfies EnterReply)
    }
    const doc = farmer?.owner ? this.farm.doc : this.deps.store.getPlayer(client.userData!.auth.playerId)
    if (doc) {
      client.userData!.stopNotices = this.deps.notices.connectPlayer(
        doc,
        this.deps.store,
        this.deps.now(),
        (type, message) => client.send(type, message),
        () => this.sendDoc(client, doc),
      )
      this.sendDoc(client, doc)
    }
  }

  override async onLeave(client: FarmClient, code?: number): Promise<void> {
    this.voice.left(client.sessionId)
    this.lastDecoration.delete(client.sessionId)
    this.endEdit(client)
    client.userData?.stopNotices()
    // A client that says goodbye with a harvest in hand gets no better way out than one that closes the game.
    const seat = client.userData
    const fleeing = this.state.thieves.get(client.sessionId) && !seat?.traveled && !seat?.replaced
    if (code === CloseCode.CONSENTED && fleeing && (await this.holdFarmer(client, CLOSED_SEAT_SECONDS))) return
    const farmer = this.state.farmers.get(client.sessionId)
    this.keepPlace(client)
    this.thefts.left(client.sessionId)
    this.state.thieves.delete(client.sessionId)
    this.state.farmers.delete(client.sessionId)
    if (farmer && !farmer.owner) this.tellOwner(VISITOR_EVENT.left, farmer.name)
    if (client.userData) seatClosed(this.deps, client.userData.auth.playerId)
  }

  // --- Messages -----------------------------------------------------------------------------------------------------

  private hasVisitor(): boolean {
    return Array.from(this.state.farmers.values()).some((farmer) => !farmer.owner)
  }

  private isCurrentOwner(client: FarmClient): boolean {
    return !!this.state.farmers.get(client.sessionId)?.owner && !client.userData?.replaced && !client.userData?.traveled
  }

  private endEdit(client: FarmClient): void {
    if (this.isCurrentOwner(client)) this.state.arrumando = false
  }

  private onMove(client: FarmClient, message: unknown): void {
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
    const grid =
      farmer.area === INTERIOR_MAP.estufa
        ? this.estufa.collision
        : farmer.area === INTERIOR_MAP.barn
          ? this.barnCollision
          : farmer.area === INTERIOR_MAP.coop
            ? this.coopCollision
            : farmer.area === INTERIOR_MAP.house
              ? this.bedroomCollision
              : this.collision
    if (farmer.owner && this.farm.doc.energy.sleep) {
      if (isRecord(message) && (message.x !== farmer.x || message.y !== farmer.y))
        client.send(FARM_MSG.correct, { x: farmer.x, y: farmer.y } satisfies CorrectMessage)
      return
    }
    const result = applyMove(farmer, message, grid, client.userData!.steps, this.deps.now())
    if (result === 'refused') client.send(FARM_MSG.correct, { x: farmer.x, y: farmer.y } satisfies CorrectMessage)
    if (result === 'moved') {
      this.thefts.moved(client.sessionId, farmer)
      this.keepPlace(client)
    }
  }

  private async knock(client: FarmClient, message: unknown): Promise<void> {
    const seat = client.userData
    const farmer = this.state.farmers.get(client.sessionId)
    if (!seat || seat.traveled || !farmer || farmer.owner || farmer.area !== MAP_ID.farm || !isRecord(message)) return
    const door = this.map.doors.find((d) => d.name === message.door)
    if (!door?.private || !withinDoorReach(door, farmer)) return
    const now = this.deps.now()
    const id = seat.auth.playerId
    if (now - (this.lastKnock.get(id) ?? -Infinity) < KNOCK_COOLDOWN_MS) return
    this.lastKnock.set(id, now)
    const owner =
      this.ownerClient()?.userData?.auth.name ?? (await this.deps.friends.nameOf(this.ownerId).catch(() => null))
    if (!owner || !this.state.farmers.has(client.sessionId)) return
    const notice: Knocked = { door: door.name, sessionId: client.sessionId, visitor: farmer.name, owner }
    for (const peer of this.clients) {
      const other = this.state.farmers.get(peer.sessionId)
      if (other?.owner || other?.area === farmer.area) peer.send(TRAVEL_MSG.knocked, notice)
    }
  }

  private barnDoor() {
    const stable = this.map.pieces.find((p) => p.piece === 'celeiro-animais_' + this.farm.doc.barn.size)
    return stable && livestockEntrance(stable.position, INTERIOR_MAP.barn)
  }

  private coopDoor() {
    const building = this.map.pieces.find((p) => p.piece === 'galinheiro_' + this.farm.doc.coop.size)
    return building && livestockEntrance(building.position)
  }

  /** An interior changes the local grid without leaving this room. Only the owner saves the new position. */
  private enterArea(client: FarmClient, message: unknown): void {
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
        if (spawn === MAP_SPAWN.farmFromEstufa) return estufa?.spawn
        if (spawn === MAP_SPAWN.farmFromBarn) return barn?.spawn
        if (spawn === MAP_SPAWN.farmFromCoop) return coop?.spawn
        return this.map.spawns.get(spawn)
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
    const { x, y } =
      inside && this.collision.isSquareBlocked(target.position.x, target.position.y, FOOTPRINT_HALF_SIZE_TILES)
        ? standBeside(this.collision, target.position, MOVED_OFF_REACH_TILES)
        : target.position
    this.thefts.left(client.sessionId)
    // A guest who leaves the game inside comes back outside this door.
    if (!inside) this.keepPlace(client)
    Object.assign(farmer, { area: target.mapId, x, y, moving: false })
    client.userData!.steps = new StepBudget(this.deps.now())
    if (farmer.owner) {
      this.farm.doc.location = { mapId: target.mapId, x, y }
      this.farm.interior = this.roomMap(target.mapId)
      this.deps.store.markPlayerDirty(this.ownerId)
    }
    reply(false, target.door.targetSpawn)
  }

  /** The gate takes owners and visitors to different positions on the trail (#337). */
  private onTravel(client: FarmClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (isInteriorMap(farmer?.area) || client.userData?.replaced) return
    const visiting =
      farmer !== undefined && !farmer.owner ? { farm: this.state.farmName, now: this.deps.now() } : undefined
    const reply = answerTravel(this.deps.store, this.deps.maps, this.map, client.userData, farmer, message, {
      visiting,
    })
    if (farmer?.owner && !client.userData?.replaced && client.userData?.traveled) this.state.arrumando = false
    if (reply?.mapId && farmer && !farmer.owner) {
      this.thefts.left(client.sessionId)
      this.state.thieves.delete(client.sessionId)
    }
    if (reply) client.send(TRAVEL_MSG.traveled, reply)
  }

  private onCommand(client: FarmClient, message: unknown): void {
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
    // A visiting friend only fishes (#405): anything else is not theirs to do here, and is refused like a malformed one.
    if (!parsed || (!farmer.owner && !isVisitorCommand(parsed))) {
      // Not taken, so the seq stays free; the client starts again from the doc.
      this.refuse(client, seat.lastSeq, MALFORMED_COMMAND_REFUSAL)
      return
    }
    seat.lastSeq = message.seq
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
        FARM_COMMAND.prensar,
        FARM_COMMAND.pegarQueijo,
        FARM_COMMAND.moer,
        FARM_COMMAND.colocar,
        FARM_COMMAND.guardar,
        FARM_COMMAND.deitar,
        FARM_COMMAND.acordar,
        FARM_COMMAND.readNote,
        FARM_COMMAND.readForge,
        FARM_COMMAND.readThefts,
        FARM_COMMAND.readSmelt,
        FARM_COMMAND.skipTour,
        FARM_COMMAND.equipFishingGear,
      ].some((kind) => kind === parsed.type)
    )
      return this.refuse(client, message.seq, PLACE_REFUSAL.tooFar)
    if (isLayoutCommand(parsed) && parsed.type !== FARM_COMMAND.construir) {
      // Only a lift accepted before the visitors arrived may land while they wait.
      if (!this.state.arrumando && this.hasVisitor()) return this.refuse(client, message.seq, 'visita')
      this.endEdit(client)
    }
    if (!farmer.owner && this.state.arrumando) return this.refuse(client, message.seq, 'visita')
    const placeRefusal = checkPlace(
      isInteriorMap(farmer.area)
        ? parsed.type === FARM_COMMAND.moer ||
          parsed.type === FARM_COMMAND.prensar ||
          parsed.type === FARM_COMMAND.pegarQueijo
          ? { ...this.roomMap(farmer.area), pieces: roomPlaced(this.world.map, this.farm.doc.layout, farmer.area) }
          : this.roomMap(farmer.area)
        : this.map,
      farmer,
      parsed,
      POSITION_SLACK_TILES,
      (pieceId) => wildWorkFootOf(this.farm.doc, this.farm.ground, this.world.wilds, pieceId, this.deps.now()),
      this.signFoot(),
      this.farm.doc.coop.hens,
      this.farm.doc.barn.animals,
    )
    if (placeRefusal) {
      this.refuse(client, message.seq, placeRefusal)
      return
    }
    // The sky over the water is the server's to read (#305): a cast in the rain gets a bite sooner.
    const command = parsed.type === FARM_COMMAND.cast ? { ...parsed, rain: this.sky.isRaining() } : parsed
    if (!farmer.owner) {
      this.runForVisitor(client, command as VisitorCommand, message.seq)
      return
    }
    if (command.type === FARM_COMMAND.growGarden) {
      this.growGarden(client, message.seq)
      return
    }
    const outcome = this.apply(command, message.seq, client, estufa && isCellCommand(command))
    if (outcome.refusal) this.refuse(client, message.seq, outcome.refusal)
    else if (outcome.worked) for (const cell of outcome.worked) this.refreshPlot(cell.u, cell.v, estufa)
    else if (isCellCommand(command)) this.refreshPlot(command.u, command.v, estufa)
    else if (command.type === FARM_COMMAND.cut) this.refreshWild(command.pieceId)
  }

  // --- The garden fence (#139, #314) --------------------------------------------------------------------------------

  /** Where the garden gate's sign stands now; none on a map without a field. */
  private signFoot(): { x: number; y: number } | undefined {
    const origin = this.world.fieldOrigin && gardenOrigin(this.farm.doc.layout, this.world.fieldOrigin)
    if (!origin) return undefined
    const sign = gardenSign(origin, this.garden())
    return { x: sign.u, y: sign.v }
  }

  private garden(): GardenSize {
    return this.farm.doc.garden ?? GARDEN_START
  }

  /**
   * The sign was paid: the rules take the réis and grow the garden, and everyone standing where the moving side lands
   * hops out with it (#314), moved here at once so a reload agrees (their screens play the hop). Refused, changing
   * nothing, when one of them could not land clear.
   */
  private growGarden(client: FarmClient, seq: number): void {
    const origin = this.world.fieldOrigin && gardenOrigin(this.farm.doc.layout, this.world.fieldOrigin)
    const next = nextGardenStep(this.garden())
    const ruled = checkBuyGardenStep(farmContext(this.farm, this.deps.now()))
    if (ruled) {
      this.refuse(client, seq, ruled)
      return
    }
    const hops = origin && next ? this.fenceHops(origin, this.garden(), next) : []
    if (!hops) {
      this.refuse(client, seq, FARM_REFUSAL.fenceBlocked)
      return
    }
    const outcome = this.run({ type: FARM_COMMAND.growGarden }, seq, client)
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
    this.state.layout = JSON.stringify(this.farm.doc.layout)
    this.refreshCollision()
  }

  /** Where each farmer the fence moves over lands, or null when one of them would land on something solid. */
  private fenceHops(
    origin: NonNullable<FarmWorld['fieldOrigin']>,
    from: GardenSize,
    to: GardenSize,
  ): { farmer: FarmerState; x: number; y: number }[] | null {
    const grown = new CollisionGrid(this.world.map.widthTiles, this.world.map.heightTiles)
    this.blockGround(grown, to)
    const hops: { farmer: FarmerState; x: number; y: number }[] = []
    for (const farmer of this.state.farmers.values()) {
      const landing = fenceHop(origin, from, to, farmer)
      if (!landing) continue
      if (grown.isSquareBlocked(landing.x, landing.y, FOOTPRINT_HALF_SIZE_TILES)) return null
      hops.push({ farmer, x: landing.x, y: landing.y })
    }
    return hops
  }

  /** The coop's hens and the barn's animals as the room shows them; assigning equal values sends nothing. */
  private setAnimalsView(): void {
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
  private async onHelpBuild(client: FarmClient, message: unknown): Promise<void> {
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
    const repair = typeof job.what === 'object' ? job.what.repair : null
    const site = job.place ?? this.map.pieces.find((p) => repairOfFrame(p.piece) === repair)?.position
    if (!site || Math.hypot(site.x - farmer.x, site.y - farmer.y) > PIECE_REACH_TILES + POSITION_SLACK_TILES)
      return refuse(PLACE_REFUSAL.tooFar)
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
  }

  private setGardenView(): void {
    const { cols, rows } = this.garden()
    this.state.gardenCols = cols
    this.state.gardenRows = rows
  }

  private onTime(client: FarmClient, message: unknown): void {
    if (!isRecord(message) || typeof message.clientTime !== 'number') return
    client.send(FARM_MSG.time, { clientTime: message.clientTime, serverTime: this.deps.now() } satisfies TimeReply)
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

  /** A visiting friend starts taking from a ripe plot; the owner never steals from themselves. */
  private onSteal(client: FarmClient, message: unknown): void {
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
    if (farmer.area === MAP_ID.farm || farmer.area === INTERIOR_MAP.estufa)
      this.thefts.start(client.sessionId, farmer.name, farmer, message.u, message.v)
  }

  /** The owner reached a marked visitor. Interrupt the current bar or return the latest harvest, never both. */
  private onCatchThief(client: FarmClient, message: unknown): void {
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
      !isLineClear(
        farmer.area === INTERIOR_MAP.barn
          ? this.barnCollision
          : farmer.area === INTERIOR_MAP.coop
            ? this.coopCollision
            : farmer.area === INTERIOR_MAP.estufa
              ? this.estufa.collision
              : this.collision,
        farmer,
        target,
      )
    )
      return
    if (this.thefts.caught(message.sessionId)) return
    const thief = this.thiefDoc(message.sessionId)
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
  private theftRefusal(sessionId: string, u: number, v: number, target?: AnimalTheft): string | null {
    const farmer = this.state.farmers.get(sessionId)
    const thief = this.thiefDoc(sessionId)
    if (!farmer || !thief || (thief.steal.visit && thief.steal.visit.ownerId !== this.ownerId))
      return THEFT_REFUSAL.notRipe
    if (wasCaught(thief, this.ownerId, this.deps.now())) return THEFT_REFUSAL.caught
    const estufa = farmer.area === INTERIOR_MAP.estufa
    if (target) {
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
    const reach = checkPlace(
      estufa ? this.estufa : this.map,
      farmer,
      { type: FARM_COMMAND.harvest, u, v },
      POSITION_SLACK_TILES,
    )
    if (reach) return reach
    const farm = farmContext(this.farm, this.deps.now())
    const ctx = estufa ? estufaContext(farm) : farm
    return ctx ? checkTheft(ctx, thief, u, v) : THEFT_REFUSAL.notRipe
  }

  /**
   * The bar filled: the owner's doc gives the harvest up as a server command (their screen replays it; away, Danilo's
   * note learns who took it), and it lands in the thief's bag with the stars the owner would have harvested.
   */
  private takeUnit(sessionId: string, u: number, v: number, target?: AnimalTheft): StolenUnit | string {
    const now = this.deps.now()
    const thief = this.thiefDoc(sessionId)
    const name = this.state.farmers.get(sessionId)?.name
    if (!thief || !name || thief.steal.visit?.ownerId !== this.ownerId) return THEFT_REFUSAL.notRipe
    const refusal = this.theftRefusal(sessionId, u, v, target)
    if (refusal) return refusal
    const estufa = this.state.farmers.get(sessionId)?.area === INTERIOR_MAP.estufa
    const outcome = this.apply(
      { type: FARM_COMMAND.robbed, u, v, ...target, thief: name, away: !this.ownerClient() },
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
    this.setTheftView(now)
    return outcome.stolen
  }

  private thiefDoc(sessionId: string): PlayerDoc | undefined {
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
  private run(command: FarmCommand, seq?: number, sender?: FarmClient): string | null {
    return this.apply(command, seq, sender).refusal
  }

  /** A tree the owner planted or felled counts on the forest sign (#321); a storm's or a stump's does not. */
  private tallyTrees(command: FarmCommand, outcome: CommandOutcome, sender: FarmClient | undefined, now: number): void {
    const name = sender?.userData?.auth.name
    if (!name || sender.userData!.auth.playerId !== this.ownerId) return
    const tally =
      command.type === FARM_COMMAND.plantTree && outcome.planted !== undefined
        ? FOREST_TALLY.planted
        : outcome.cut?.felled && isTreeFrame(outcome.cut.stage)
          ? FOREST_TALLY.felled
          : undefined
    if (tally) tallyTree(this.deps.store, { playerId: this.ownerId, name }, tally, now)
  }

  /** `run`, with all the rules said about it (what a theft took). */
  private apply(command: FarmCommand, seq?: number, sender?: FarmClient, estufa = false): CommandOutcome {
    if (command.type !== FARM_COMMAND.tick) this.settleSoil()
    const now = this.deps.now()
    if (!estufa && command.type === FARM_COMMAND.till) {
      const rainAt = this.soil.rainAt(now)
      if (rainAt !== undefined) command = { ...command, rainAt }
    }
    const farm =
      command.type === FARM_COMMAND.construir ||
      command.type === FARM_COMMAND.mover ||
      command.type === FARM_COMMAND.colocar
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
    this.tallyTrees(command, outcome, sender, now)
    if (outcome.bica && now - outcome.bica.at < BICA_LIVE_MS) {
      for (const row of outcome.bica.rows) for (const { u, v } of row) this.setPlot(tileKey(u, v), now)
      for (const peer of this.clients)
        if (this.state.farmers.get(peer.sessionId)?.area === MAP_ID.farm) peer.send(FARM_MSG.bica, outcome.bica)
    }
    if (outcome.readMail) this.deps.store.archive(this.ownerId, outcome.readMail)
    if (outcome.grown) this.grew(outcome.grown)
    if (outcome.fell) this.grew(outcome.fell)
    if (outcome.planted !== undefined) this.grew([outcome.planted])
    if (isLayoutCommand(command)) this.relayout()
    if (command.type === FARM_COMMAND.mover && 'garden' in command.piece) {
      for (const key of this.state.plots.keys()) if (!this.farm.doc.tiles[key]) this.state.plots.delete(key)
      for (const key of Object.keys(this.farm.doc.tiles)) this.setPlot(key, now)
    }
    this.setAnimalsView()
    // A bigger garden or a new animal raises the farm's theft ceiling at once (#651).
    this.setTheftView(now)
    // A repair Tio finished (the tick settles his jobs) swaps its piece for everyone; a mended bridge opens its deck.
    if (this.setRepairsView()) this.refreshCollision()
    const answered = sender ?? this.ownerClient()
    if (answered && !answered.userData?.replaced) answered.send(FARM_MSG.applied, applied satisfies AppliedCommand)
    return outcome
  }

  /** The player's own doc; for the owner, settled to now first (rested XP, the box at midnight). */
  private sendDoc(client: FarmClient, doc: PlayerDoc, entering = false): void {
    const owner = doc === this.farm.doc
    // An offline sale settles on entry. A resync on the same seat must not pay ahead of Danilo.
    if (owner && !this.danilo?.active && (entering || !this.ensureRound())) this.run(this.tick())
    const message: DocMessage = { doc, serverTime: this.deps.now(), answeredSeq: client.userData!.lastSeq }
    client.send(FARM_MSG.doc, message)
    this.sky.join(client)
    if (owner) this.sendGauges(client)
  }

  /** What the farm's weather instruments read, to its owner (#306): only the readings of the instruments standing on it. */
  private sendGauges(client: FarmClient | undefined): void {
    const weather = this.deps.weather
    if (!client || !weather) return
    const rainChance = weather.rainChanceAt(this.farm.doc.farm.world)
    const gauges = this.soil.gauges(this.farm.doc, this.deps.now(), rainChance)
    client.send(FARM_MSG.gauges, { gauges } satisfies GaugesMessage)
  }

  /**
   * A visiting friend's fishing (#405), run on their own doc: their energy, XP, album and bag; the water and its fish
   * are this farm's. The friend's doc is not touched. The answer goes to the visitor alone, as the owner's do.
   */
  private runForVisitor(client: FarmClient, command: VisitorCommand, seq: number): void {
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
  }

  /** The doc a seat plays on: the farm's for its owner, a visitor's own. */
  private docOf(client: FarmClient): PlayerDoc | undefined {
    const playerId = client.userData?.auth.playerId
    return playerId === this.ownerId ? this.farm.doc : playerId ? this.deps.store.getPlayer(playerId) : undefined
  }

  /** A refusal carries the seat's whole doc, to start again from. */
  private refuse(client: FarmClient, seq: number, refusal: string): void {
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
    if (!this.ownerClient() || this.ensureRound()) return
    this.run(this.tick())
  }

  /** Start a pending round once, whichever clock gets to midnight first. */
  private ensureRound(): boolean {
    if (this.danilo?.active) return true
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

  private refreshPlots(): void {
    // Check the midnight crossing even if the weather service has not advanced its hour yet.
    if (this.ownerClient()) this.ensureRound()
    this.settleSoil()
    const now = this.deps.now()
    applyTilesToGround(this.farm.ground, this.farm.doc, now)
    for (const key of Object.keys(this.farm.doc.tiles)) this.setPlot(key, now)
    for (const key of Object.keys(this.farm.doc.estufa ?? {})) this.setPlot(key, now, true)
    this.setTheftView(now)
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
    const stage = wildNow(this.farm.doc, this.farm.ground, spot, now).stage ?? ''
    const at = placeOfWild(this.farm.doc, pieceId)
    const view = this.state.wilds.get(String(pieceId))
    if (!view) {
      this.state.wilds.set(
        String(pieceId),
        new WildViewState({ stage, moved: at !== null, u: at?.u ?? 0, v: at?.v ?? 0 }),
      )
      return true
    }
    const changed = view.stage !== stage
    // Assigning equal values sends nothing: the schema only encodes real changes.
    view.stage = stage
    view.moved = at !== null
    view.u = at?.u ?? 0
    view.v = at?.v ?? 0
    return changed
  }

  private refreshCollision(): void {
    this.blockGround(this.collision, this.garden())
  }

  /**
   * A piece moved (#257): the map, the ground, the room's layout and Danilo's round follow it, and a farmer standing
   * where it now stands steps off to the nearest free ground.
   */
  private refreshRooms() {
    this.barnCollision = roomCollision(this.barn, this.world.map, this.farm.doc.layout)
    this.coopCollision = roomCollision(this.coop, this.world.map, this.farm.doc.layout)
    this.farm.interior = this.roomMap(this.farm.doc.location.mapId)
    this.bedroomCollision = roomCollision(this.deps.maps.bedroom, this.world.map, this.farm.doc.layout)
  }
  private relayout(): void {
    this.refreshRooms()
    for (const key of this.state.radios.keys()) {
      if (!this.farm.doc.layout.placed.some((p) => p.id === Number(key))) this.state.radios.delete(key)
    }
    this.map = withLayout(this.world.map, this.farm.doc.layout, this.collision)
    this.refreshCollision()
    this.state.layout = JSON.stringify(this.farm.doc.layout)
    for (const farmer of this.state.farmers.values()) {
      if (farmer.area !== MAP_ID.farm || !this.collision.isSquareBlocked(farmer.x, farmer.y, FOOTPRINT_HALF_SIZE_TILES))
        continue
      const free = standBeside(this.collision, farmer, MOVED_OFF_REACH_TILES)
      farmer.x = free.x
      farmer.y = free.y
      farmer.moving = false
    }
    if (!this.danilo?.active) this.danilo = this.makeDanilo()
  }

  /** The farm's ground blockers with the garden fence at `garden`'s size. */
  private blockGround(grid: CollisionGrid, garden: GardenSize): void {
    blockLaidOutGround(grid, { ...this.farm, wilds: this.world.wilds, now: this.deps.now() }, this.map, garden)
  }

  private refreshPlot(u: number, v: number, estufa = false): void {
    this.setPlot(tileKey(u, v), this.deps.now(), estufa)
  }

  private setPlot(key: string, now: number, estufa = false): void {
    const plots = estufa ? this.state.estufaPlots : this.state.plots
    const tile = estufa ? this.farm.doc.estufa?.[key] : this.farm.doc.tiles[key]
    if (!tile) return
    const view = plotViewOf(tile, now, estufa ? undefined : seasonGrowth(this.farm.doc.farm.biome))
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
  }

  // --- Seats --------------------------------------------------------------------------------------------------------

  private clientOf(sessionId: string): FarmClient | undefined {
    return this.clients.find((client) => client.sessionId === sessionId)
  }

  private ownerClient(): FarmClient | undefined {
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
   * One farmer per player: a new seat takes over the one they left standing here (closed, dropped or in another tab,
   * which is told so and does not come back). Returns that farmer, if there was one.
   */
  private takeOver(newcomer: FarmClient, playerId: string): FarmerState | undefined {
    let before: FarmerState | undefined
    for (const [sessionId, farmer] of [...this.state.farmers.entries()]) {
      if (farmer.playerId !== playerId) continue
      before = farmer
      this.thefts.left(sessionId)
      this.state.thieves.delete(sessionId)
      this.state.farmers.delete(sessionId)
    }
    for (const client of this.clients) {
      if (client === newcomer || client.userData?.auth.playerId !== playerId) continue
      client.userData.replaced = true
      client.leave(FARM_CLOSE.replaced)
    }
    return before
  }

  /**
   * Where a visitor stands on joining: where they left this farm without going out its gate, else at the entrance. The
   * visit is kept in their doc from here until the gate, so closing the game never ends it (Lucas 2026-12-23).
   */
  private resumeVisit(doc: PlayerDoc): { x: number; y: number } {
    const known = doc.steal.visit?.ownerId === this.ownerId ? doc.steal.visit : undefined
    // While the owner rearranges the farm, visitors wait by the gate.
    const stands =
      known && !this.state.arrumando && !this.collision.isSquareBlocked(known.x, known.y, FOOTPRINT_HALF_SIZE_TILES)
    const at = stands ? { x: known.x, y: known.y } : this.visitorSpawn()
    if (known) Object.assign(known, at)
    else if (!doc.steal.visit)
      doc.steal.visit = { ownerId: this.ownerId, farm: this.state.farmName, ...at, caught: false, thefts: 0 }
    this.deps.store.markPlayerDirty(doc.id)
    return at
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

function isSeq(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}

function isStealRequest(value: unknown): value is StealRequest {
  if (!isRecord(value)) return false
  if ('stall' in value) return Number.isSafeInteger(value.stall) && !('u' in value || 'v' in value || 'nest' in value)
  if ('nest' in value) return Number.isSafeInteger(value.nest) && !('u' in value || 'v' in value)
  return Number.isInteger(value.u) && Number.isInteger(value.v)
}

function isCatchThiefRequest(value: unknown): value is CatchThiefRequest {
  return isRecord(value) && typeof value.sessionId === 'string'
}
