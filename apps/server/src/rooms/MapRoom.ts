import { CloseCode, Deferred, Room, type Client } from '@colyseus/core'
import type { MapSchema } from '@colyseus/schema'
import {
  DEED,
  canHorseEnter,
  FACINGS,
  eatDish,
  equipFishingGear,
  FARM_COMMAND,
  parsePlayerCommand,
  readCauso,
  FARM_CLOSE,
  FARM_MSG,
  HORSE_MSG,
  HORSE_REFUSAL,
  MAP_ID,
  isReactionId,
  REACTION_MS,
  REACTION_SLACK_MS,
  riddenHorse,
  stableHorse,
  TRAVEL_MSG,
  vec2,
  type CatchResult,
  type CorrectMessage,
  type Deed,
  type DeedNotice,
  StepBudget,
  type CollisionGrid,
  type DocMessage,
  type EatReply,
  type FishingGearReply,
  type GameMap,
  type HorseAction,
  type HorseGround,
  type HorseRefusal,
  type HorseReply,
  type Location,
  type MapId,
  type PlayerDoc,
  type PlayerId,
  type GaugesMessage,
  type SkyMessage,
  type TimeReply,
  type TrailSkiesMessage,
  type TravelReply,
  type Vec2,
} from '@ff2/shared'
import type { FishingChampionship } from '../social/FishingChampionship'
import type { PlayerNotices } from '../social/PlayerNotices'
import type { GameStore } from '../store/GameStore'
import type { VoicePairs } from '../voice/VoicePairs'
import { MAX_MESSAGES_PER_SECOND, SEAT_HOLD_SECONDS, SEAT_RESERVATION_SECONDS, STEP_OFF_REACH_TILES } from './constants'
import { tryLightning } from './lightning'
import { SKY_CHECK_MS, type SkyFeed, type SkySource, type TrailSkyFeed } from './skyFeed'
import type { SoilSource } from './soilFeed'
import { gaugesOf } from './gaugesFeed'
import { mealDeed } from './farmDeeds'
import { FarmerState } from './FarmRoomState'
import type { HorseState } from './HorseState'
import { parkedHorsesOf } from './parkedHorses'
import { seatClosed, seatOpened } from './presence'
import { aheadOf, RoomHorses } from './RoomHorses'
import { answerTravel, type TravelOptions } from './travel'
import type { WorldMaps } from './worldMaps'
import { openRoomVoice } from '../voice/roomVoice'
import { applyMove, isFreeSpot, isRecord, nearestFreeSpot, type StepResult } from './walking'

/** Who holds a seat, decided by the HTTP route from the session (never by the client). */
export interface SeatAuth {
  playerId: PlayerId
  name: string
}

/** What a room keeps per seat (kept across a reconnect). */
export interface MapSeat {
  auth: SeatAuth
  /** The walking check. */
  steps: StepBudget
  /** They went through a door: the doc already says where they arrived. */
  traveled: boolean
  /** Another seat of the same player took this one's place: it gets nothing more and does not come back. */
  replaced: boolean
  /** The last command or blow sequence number taken: one at or below it was already run and is ignored. */
  lastSeq: number
  /** Stops this seat hearing the player's notices (on leaving). */
  stopNotices: () => void
  /** The next sticker counts from here on (server ms). */
  reactsFrom?: number
  /** Forgets this seat among the player's seats (once it is over). */
  forget: () => void
  /** The player is gone and their farmer stands waiting for them, with the place already kept. */
  waiting: boolean
  /** Ends that wait at once. */
  endWait?: () => void
}

export type SeatClient = Client<{ userData: MapSeat; auth: SeatAuth }>

/** Where a farmer stands: the map or building, and the tile on its ground. */
export interface Place extends Vec2 {
  area: string
}

/** What every map shows of itself: who is on it and, where one may come, the horses that wait. */
export interface MapState {
  farmers: MapSchema<FarmerState>
  horses?: MapSchema<HorseState>
}

export interface MapRoomDeps {
  random?: () => number
  store: GameStore
  /** Every map, for the doors between them. */
  maps: WorldMaps
  now: () => number
  /** The world sky (#300); rooms tell their players the sky at their point. Tests of other things leave it out. */
  weather?: SkySource & SoilSource
  /** Where the server tells a player something wherever they play (a friend request). */
  notices: PlayerNotices
  /** Ana's weekly fishing championship (#930); tests of other things leave it out. */
  championship?: FishingChampionship
}

/**
 * Every map of the game is one of these rooms, so leaving and coming back follows one rule everywhere (Lucas
 * 2026-12-23), a map made tomorrow included:
 *
 * - The game always opens where the farmer stood. When something stands there now, on the nearest free ground.
 * - However the player leaves without going through a door (closing the game, losing the connection), their farmer
 *   stands in the world for SEAT_HOLD_SECONDS. Coming back within it, or on another device, takes that farmer over.
 * - One farmer per player: a new seat in any room ends every other seat they have.
 *
 * A room says where its farmers stand on arriving, what blocks its ground and where that place is kept in the doc.
 */
export abstract class MapRoom<State extends MapState> extends Room<{
  state: State
  client: SeatClient
}> {
  constructor() {
    super()
    this.onMessage(FARM_MSG.move, (client, message) => this.onMove(client, message))
    this.onMessage(FARM_MSG.time, (client, message) => this.onTime(client, message))
    this.onMessage(TRAVEL_MSG.travel, (client, message) => void this.onTravel(client, message))
    this.onMessage(FARM_MSG.readCauso, (client, id: unknown) => {
      const seat = client.userData
      if (!seat || seat.replaced || seat.traveled || !this.canAct(client)) return
      const doc = this.deps.store.getPlayer(seat.auth.playerId)
      if (!doc || !readCauso(doc, id)) return
      this.deps.store.markPlayerDirty(doc.id)
      this.sendDoc(client, doc)
    })
    this.onMessage(FARM_MSG.equipFishingGear, (client, message) => this.onEquipGear(client, message))
    this.onMessage(FARM_MSG.eat, (client, message) => this.onEat(client, message))
    this.onMessage(FARM_MSG.react, (client, message) => this.onReact(client, message))
    this.onMessage(HORSE_MSG.mount, (client) =>
      this.onHorse(client, 'mount', (horses, farmer, doc) => horses.mount(farmer, doc)),
    )
    this.onMessage(HORSE_MSG.dismount, (client, message) =>
      this.onHorse(client, 'dismount', (horses, farmer, doc) => horses.dismount(farmer, doc, towardsOf(message))),
    )
    this.onMessage(HORSE_MSG.whistle, (client) =>
      this.onHorse(client, 'whistle', (horses, farmer, doc) => {
        const refusal = horses.whistle(farmer, doc, this.deps.now())
        if (!refusal) this.showDeed(client, { action: DEED.whistle, at: aheadOf(farmer) })
        return refusal
      }),
    )
  }

  /** Every map opens here, so none can forget its voices, horses or sky; what is its own goes in `prepare`. */
  override async onCreate(options: unknown): Promise<void> {
    await this.prepare(options)
    this.voice = openRoomVoice(this, this.state.farmers, this.deps)
    this.openHorses()
    this.sky = this.skyFeed()
    if (this.sky) this.watchSky(this.sky)
  }

  /** What this map has of its own, set up before anyone comes in. */
  protected prepare(_options: unknown): void | Promise<void> {}

  /** The sky over this map, told to everyone on it; none indoors and underground. */
  protected skyFeed(): SkyFeed | TrailSkyFeed | undefined {
    return undefined
  }

  /** How a new sky hour reaches the players here. */
  protected readonly broadcastSky = (type: string, message: SkyMessage | TrailSkiesMessage): void => {
    this.broadcast(type, message)
    for (const client of this.clients) this.sendGauges(client)
  }

  /** What the instruments on the player's own farm read (#306), told on every map (Lucas 2027-01-02). */
  protected sendGauges(client: SeatClient): void {
    const { weather, store, now } = this.deps
    const seat = client.userData
    if (!weather || !seat || seat.waiting || seat.replaced || seat.traveled) return
    const doc = store.getPlayer(seat.auth.playerId)
    if (doc) client.send(FARM_MSG.gauges, { gauges: gaugesOf(weather, doc, now()) } satisfies GaugesMessage)
  }

  /** The clock of the game, for the client to set its own by. */
  private onTime(client: SeatClient, message: unknown): void {
    if (!isRecord(message) || typeof message.clientTime !== 'number') return
    client.send(FARM_MSG.time, { clientTime: message.clientTime, serverTime: this.deps.now() } satisfies TimeReply)
  }

  protected onMove(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (farmer && this.canAct(client)) this.takeStep(client, farmer, message)
  }

  /** Through one of this map's doors. */
  protected onTravel(client: SeatClient, message: unknown): void | Promise<void> {
    if (this.canAct(client)) this.answerDoor(client, this.askDoor(client, message))
  }

  protected askDoor(client: SeatClient, message: unknown, options: TravelOptions = {}): TravelReply | undefined {
    const farmer = this.state.farmers.get(client.sessionId)
    const { store, maps, now } = this.deps
    return answerTravel(store, maps, this.map, client.userData, farmer, message, { now: now(), ...options })
  }

  /** A timed event can lock the seat before a command. */
  protected canAct(_client: SeatClient): boolean {
    return true
  }

  /** Only outdoor rooms have a sky feed. Joining or requesting a new doc never triggers a roll. */
  private watchSky(feed: SkyFeed | TrailSkyFeed): void {
    this.clock.setInterval(() => {
      feed.tick(this.broadcastSky)
      const now = this.deps.now()
      for (const client of this.clients) {
        const seat = client.userData
        if (!seat || seat.waiting || seat.replaced || seat.traveled) continue
        const farmer = this.state.farmers.get(client.sessionId)
        const doc = this.deps.store.getPlayer(seat.auth.playerId)
        if (!farmer || !doc) continue
        const hit = tryLightning(doc, farmer.area, feed.readingAt(farmer.x), now, this.deps.random ?? Math.random)
        if (!hit) continue
        this.deps.store.markPlayerDirty(doc.id)
        client.send(FARM_MSG.lightning, hit)
        this.sendDoc(client, doc)
      }
    }, SKY_CHECK_MS)
  }

  /** The rod and the bait are the player's own, so they change them wherever they are (Lucas 2026-12-27). */
  private onEquipGear(client: SeatClient, message: unknown): void {
    const seat = client.userData
    if (
      !seat ||
      seat.replaced ||
      seat.traveled ||
      !this.canAct(client) ||
      !isRecord(message) ||
      typeof message.itemId !== 'string'
    )
      return
    const doc = this.deps.store.getPlayer(seat.auth.playerId)
    if (!doc) return
    const { itemId } = message
    const serverTime = this.deps.now()
    const refusal = equipFishingGear(doc, itemId, serverTime) ?? undefined
    if (!refusal) this.deps.store.markPlayerDirty(doc.id)
    const reply: FishingGearReply = { action: 'equip', doc, itemId, qty: 1, serverTime, refusal }
    client.send(FARM_MSG.fishingGearResult, reply)
  }

  /** A dish is the player's own, so they eat it wherever they are (Lucas 2026-12-29). */
  private onEat(client: SeatClient, message: unknown): void {
    const seat = client.userData
    const farmer = this.state.farmers.get(client.sessionId)
    if (!seat || !farmer || seat.replaced || seat.traveled || !this.canAct(client) || !isRecord(message)) return
    const command = parsePlayerCommand({ ...message, type: FARM_COMMAND.comerFornada })
    const doc = this.deps.store.getPlayer(seat.auth.playerId)
    if (!doc || command?.type !== FARM_COMMAND.comerFornada) return
    const { product, quality } = command
    const refusal = eatDish(doc, product, quality, this.deps.now()) ?? undefined
    if (!refusal) {
      this.deps.store.markPlayerDirty(doc.id)
      this.showDeed(client, mealDeed(farmer, product))
    }
    client.send(FARM_MSG.eaten, { doc, refusal } satisfies EatReply)
  }

  /** A sticker over their farmer (Lucas 2026-12-30): looks only, told to everyone else there. One too soon is dropped. */
  private onReact(client: SeatClient, message: unknown): void {
    const seat = client.userData
    const farmer = this.state.farmers.get(client.sessionId)
    if (!seat || !farmer || seat.replaced || seat.traveled || !isRecord(message)) return
    const { reaction } = message
    const now = this.deps.now()
    if (!isReactionId(reaction) || now < (seat.reactsFrom ?? 0)) return
    seat.reactsFrom = now + REACTION_MS - REACTION_SLACK_MS
    this.showDeed(client, { action: DEED.react, at: vec2(farmer.x, farmer.y), reaction })
  }

  protected abstract readonly deps: MapRoomDeps
  /** Which map this is. */
  protected abstract readonly area: MapId
  /** Its ground, pieces and doors. */
  protected abstract readonly map: GameMap
  /** Proximity voice (#660). */
  protected voice: VoicePairs | undefined
  /** The horses waiting here (#888), on the maps a horse may come into. */
  protected horses: RoomHorses | undefined
  /** The sky over this map (`skyFeed`). */
  protected sky: SkyFeed | TrailSkyFeed | undefined
  override maxMessagesPerSecond = MAX_MESSAGES_PER_SECOND
  override seatReservationTimeout = SEAT_RESERVATION_SECONDS

  // --- What each map says of itself -----------------------------------------------------------------------------------

  /** Where the doc says this player stands on arriving (throws when they have no business here). */
  protected abstract arrivalOf(doc: PlayerDoc): Place
  /** What blocks a step on a ground of this room (the map, or a building inside it). */
  protected abstract collisionOf(area: string): CollisionGrid
  /** Free ground at the way in, for a place that no longer has any near it. */
  protected abstract entranceOf(area: string): Vec2

  /** Whether the map is this player's own (their farm). */
  protected ownedBy(_playerId: PlayerId): boolean {
    return false
  }

  /** A place of this map as a doc keeps it. */
  protected keptPlace({ area, x, y }: Place): Location {
    return { mapId: area, x, y }
  }

  /** Where a kept place is on this map now; undefined when the map no longer has it. */
  protected foundPlace({ x, y }: Location): Vec2 | undefined {
    return { x, y }
  }

  /** Writes where the farmer stands in the player's doc. False when the doc says they are on another map by now. */
  protected savePlace(doc: PlayerDoc, place: Place): boolean {
    if (doc.location.mapId !== place.area) return false
    doc.location = this.keptPlace(place)
    return true
  }

  /** The ground a horse may tread and wait on: a rider steps nowhere else. */
  protected horseGround(area: string): HorseGround {
    return { grid: this.collisionOf(area) }
  }

  /** Whose horse alone waits here: a farm's owner's. Anywhere else, everyone's. */
  protected horsesOwner(): PlayerId | undefined {
    return undefined
  }

  /** The player's own doc, for the HUD and the bag; the sky comes with it. */
  protected sendDoc(client: SeatClient, doc: PlayerDoc, _entering = false): void {
    const { lastSeq } = client.userData!
    client.send(FARM_MSG.doc, { doc, serverTime: this.deps.now(), answeredSeq: lastSeq } satisfies DocMessage)
    this.sky?.join(client)
    this.sendGauges(client)
  }

  /** The farmer stands on the map (`before`: the one they took over in this room, if any): the player gets their doc. */
  protected seated(client: SeatClient, doc: PlayerDoc, _before: FarmerState | undefined): void {
    this.sendDoc(client, doc)
  }
  /** The player came back on the same seat; their doc is sent next. */
  protected resumed(_client: SeatClient, _farmer: FarmerState): void {}
  /**
   * The game itself says goodbye only to come in again at once, and that ends the seat. A client that says it to get
   * out of a chase gets no better way out than one that closes the game.
   */
  protected isFleeing(_client: SeatClient): boolean {
    return false
  }
  /** The player is gone and their farmer waits: whatever they were in the middle of stops. */
  protected waits(_client: SeatClient): void {}
  /** They got on their horse: whatever they were doing on foot stops. */
  protected mounted(_client: SeatClient): void {}
  /** The farmer leaves the map for good (`takenOver`: by the player's new seat in this same room). */
  protected left(_client: SeatClient, _farmer: FarmerState, _takenOver: boolean): void {}

  // --- The one life of a seat -----------------------------------------------------------------------------------------

  override onJoin(client: SeatClient, _options: unknown, auth: SeatAuth): void {
    const { playerId, name } = auth
    const doc = this.deps.store.getPlayer(playerId)
    if (!doc) throw new Error(`no doc for player ${playerId}`)
    const before = [...this.state.farmers.values()].find((farmer) => farmer.playerId === playerId)
    // Their other seats end first: each keeps its place in the doc, which is where this farmer starts.
    this.deps.notices.endSeats(playerId, this)
    const { area, x, y } = this.freePlace(this.arrivalOf(doc))
    // The client starts from the doc, so it must say the same place.
    this.keepIn(doc, { area, x, y })
    // Whatever brought a rider where no horse goes, theirs went home.
    if (riddenHorse(doc) && !canHorseEnter(area, area === MAP_ID.farm && !this.ownedBy(playerId))) {
      stableHorse(doc)
      parkedHorsesOf(this.deps.store).changed(playerId)
    }
    seatOpened(this.deps, playerId)
    client.userData = {
      auth,
      steps: new StepBudget(this.deps.now()),
      traveled: false,
      replaced: false,
      lastSeq: 0,
      waiting: false,
      stopNotices: this.hearNotices(client, doc),
      forget: this.deps.notices.addSeat(playerId, (newcomer) => this.giveUpSeat(client, newcomer === this)),
    }
    this.state.farmers.set(
      client.sessionId,
      new FarmerState({
        playerId,
        name,
        look: JSON.stringify(doc.look),
        tools: JSON.stringify(doc.tools.tiers),
        cast: '',
        owner: this.ownedBy(playerId),
        area,
        x,
        y,
        facing: before?.facing ?? FACINGS[0],
        moving: false,
        riding: riddenHorse(doc) ?? '',
      }),
    )
    this.leaveHorseWhereItTreads(client)
    this.horses?.arrived(playerId)
    this.seated(client, doc, before)
  }

  /** The connection was lost or the game closed. When the wait runs out, Colyseus ends the seat (`onLeave`). */
  override onDrop(client: SeatClient): void {
    void this.waitForPlayer(client)
  }

  /** Back on the same seat: the player gets their doc again (answers sent while away were lost). */
  override onReconnect(client: SeatClient): void {
    const seat = client.userData!
    const farmer = this.state.farmers.get(client.sessionId)
    const doc = this.deps.store.getPlayer(seat.auth.playerId)
    if (!farmer || !doc) {
      client.leave(FARM_CLOSE.replaced)
      return
    }
    seat.waiting = false
    seat.stopNotices = this.hearNotices(client, doc)
    this.resumed(client, farmer)
    this.sendDoc(client, doc)
  }

  override async onLeave(client: SeatClient, code?: number): Promise<void> {
    if (code === CloseCode.CONSENTED && this.isFleeing(client) && (await this.waitForPlayer(client))) return
    this.removeFarmer(client, false)
  }

  /** The farmer stands where they were while their seat waits. Returns whether the player came back on it. */
  private async waitForPlayer(client: SeatClient): Promise<boolean> {
    const seat = client.userData
    const farmer = this.state.farmers.get(client.sessionId)
    this.voice?.left(client.sessionId)
    seat?.stopNotices()
    if (!seat || !farmer || seat.traveled) return false
    farmer.moving = false
    this.keepPlace(client)
    seat.waiting = true
    this.waits(client)
    const reconnection = this.allowReconnection(client, SEAT_HOLD_SECONDS)
    // Colyseus answers a plain rejected promise while the room closes.
    if (reconnection instanceof Deferred)
      seat.endWait = () => reconnection.reject(new Error('the player took another seat'))
    try {
      await reconnection
      return true
    } catch {
      return false
    } finally {
      seat.endWait = undefined
    }
  }

  /** The player sat down somewhere else (`takenOver`: in this same room): this seat ends now, live or waiting. */
  private giveUpSeat(client: SeatClient, takenOver: boolean): void {
    const seat = client.userData!
    this.removeFarmer(client, takenOver)
    // Gone through a door, its client is on the way out already.
    if (seat.traveled) return
    seat.replaced = true
    if (seat.endWait) seat.endWait()
    else this.clients.find(({ sessionId }) => sessionId === client.sessionId)?.leave(FARM_CLOSE.replaced)
  }

  override onDispose(): void {
    this.horses?.close()
  }

  /** Takes the farmer off the map, once, however the seat ended. */
  private removeFarmer(client: SeatClient, takenOver: boolean): void {
    this.voice?.left(client.sessionId)
    const seat = client.userData
    const farmer = this.state.farmers.get(client.sessionId)
    if (!seat || !farmer) return
    seat.stopNotices()
    seat.forget()
    // A waiting farmer's place was kept when their player left; the doc may have been moved since.
    if (!seat.waiting) this.keepPlace(client)
    this.left(client, farmer, takenOver)
    this.state.farmers.delete(client.sessionId)
    seatClosed(this.deps, seat.auth.playerId)
  }

  // --- What farmers do ------------------------------------------------------------------------------------------------

  /** A fish landed on any map counts for Ana's championship (#930). */
  protected countCatch({ userData }: SeatClient, caught: CatchResult): void {
    if (userData) this.deps.championship?.record(userData.auth, caught)
  }

  /**
   * Everyone else in the same area sees what this player just did (Lucas 2026-12-26). A room calls it for every action
   * it takes; the other players' screens need nothing of their own to play it.
   */
  protected showDeed({ sessionId, userData }: SeatClient, deed: Deed, isBeginning = false): void {
    const { farmers } = this.state
    const farmer = farmers.get(sessionId)
    const doc = userData && this.deps.store.getPlayer(userData.auth.playerId)
    if (!farmer || !doc) return
    // The forge may have changed the tool since they arrived.
    farmer.tools = JSON.stringify(doc.tools.tiers)
    const notice: DeedNotice = { sessionId, ...deed, ...(isBeginning && { isBeginning }) }
    for (const peer of this.clients) {
      const isWatching = peer.sessionId !== sessionId && farmers.get(peer.sessionId)?.area === farmer.area
      if (isWatching) peer.send(FARM_MSG.deed, notice)
    }
  }

  /** Takes the step a farmer reported, at their own pace or their horse's; a refused one puts them back. */
  protected takeStep(
    client: SeatClient,
    farmer: FarmerState,
    message: unknown,
    grid: CollisionGrid = this.collisionOf(farmer.area),
  ): StepResult {
    const ground = farmer.riding ? this.horseGround(farmer.area).grid : grid
    const result = applyMove(farmer, message, ground, client.userData!.steps, this.deps.now())
    if (result === 'refused') client.send(FARM_MSG.correct, { x: farmer.x, y: farmer.y } satisfies CorrectMessage)
    return result
  }

  /** Tells a player what came of the door they asked for. Where no horse goes in, theirs waits outside. */
  protected answerDoor(client: SeatClient, reply: TravelReply | undefined): void {
    if (!reply) return
    if (reply.mapId && !canHorseEnter(reply.mapId, reply.visit !== undefined)) this.leaveHorse(client)
    client.send(TRAVEL_MSG.traveled, reply)
  }

  // --- Horses (#888) ----------------------------------------------------------------------------------------------------

  private openHorses(): void {
    const shown = this.state.horses
    if (!shown || !canHorseEnter(this.area)) return
    this.horses = new RoomHorses({
      store: this.deps.store,
      map: this.area,
      ownerId: this.horsesOwner(),
      farmers: this.state.farmers,
      shown,
      ground: () => this.horseGround(this.area),
      keep: ({ x, y }) => this.keptPlace({ area: this.area, x, y }),
      find: (kept) => this.freePlace({ area: this.area, ...(this.foundPlace(kept) ?? this.entranceOf(this.area)) }),
    })
  }

  /** A farmer going in where no horse may leaves theirs where they are. */
  protected leaveHorse({ sessionId, userData }: SeatClient): void {
    const farmer = this.state.farmers.get(sessionId)
    const doc = userData && this.deps.store.getPlayer(userData.auth.playerId)
    if (farmer && doc) this.horses?.leftBehind(farmer, doc)
  }

  /** A rider whose kept place is not for horses any more is on foot there, and theirs waits on the nearest ground. */
  private leaveHorseWhereItTreads(client: SeatClient): void {
    const farmer = this.state.farmers.get(client.sessionId)!
    if (farmer.riding && !isFreeSpot(this.horseGround(farmer.area).grid, farmer)) this.leaveHorse(client)
  }

  private onHorse(
    client: SeatClient,
    action: HorseAction,
    run: (horses: RoomHorses, farmer: FarmerState, doc: PlayerDoc) => HorseRefusal | null,
  ): void {
    const seat = client.userData
    const farmer = this.state.farmers.get(client.sessionId)
    if (!seat || !farmer || seat.replaced || seat.traveled || !this.canAct(client)) return
    const doc = this.deps.store.getPlayer(seat.auth.playerId)
    if (!doc) return
    const refusal = this.horses ? run(this.horses, farmer, doc) : HORSE_REFUSAL.noHorsesHere
    if (!refusal) {
      this.keepPlace(client)
      if (action === 'mount') this.mounted(client)
    }
    const { x, y } = farmer
    client.send(HORSE_MSG.result, {
      action,
      horses: doc.horses,
      x,
      y,
      ...(refusal && { refusal }),
    } satisfies HorseReply)
  }

  // --- Where farmers stand --------------------------------------------------------------------------------------------

  /** Saves where the farmer stands, so the player comes back there. Through a door, the doc already says where. */
  protected keepPlace(client: SeatClient): void {
    const seat = client.userData
    const farmer = this.state.farmers.get(client.sessionId)
    if (!seat || !farmer || seat.traveled || seat.replaced) return
    const doc = this.deps.store.getPlayer(seat.auth.playerId)
    if (doc) this.keepIn(doc, farmer)
  }

  private keepIn(doc: PlayerDoc, { area, x, y }: Place): void {
    if (this.savePlace(doc, { area, x, y })) this.deps.store.markPlayerDirty(doc.id)
  }

  /** The place itself when nothing stands there; else the nearest free ground, or the way in. */
  protected freePlace({ area, x, y }: Place): Place {
    const grid = this.collisionOf(area)
    if (isFreeSpot(grid, { x, y })) return { area, x, y }
    return { area, ...(nearestFreeSpot(grid, { x, y }, STEP_OFF_REACH_TILES) ?? this.entranceOf(area)) }
  }

  /** Things now stand where they did not: a farmer or a horse on one steps off to the nearest free ground. */
  protected stepOff(): void {
    for (const farmer of this.state.farmers.values()) {
      const at = this.freePlace(farmer)
      if (at.x === farmer.x && at.y === farmer.y) continue
      Object.assign(farmer, at, { moving: false })
      const doc = this.deps.store.getPlayer(farmer.playerId)
      if (doc) this.keepIn(doc, at)
    }
    this.horses?.refresh()
  }

  private hearNotices(client: SeatClient, doc: PlayerDoc): () => void {
    return this.deps.notices.connectPlayer(
      doc,
      this.deps.store,
      this.deps.now(),
      (type, message) => client.send(type, message),
      () => this.sendDoc(client, doc),
    )
  }
}

/** What a farmer gets off a horse for, if the client said. */
function towardsOf(message: unknown): Vec2 | undefined {
  const { towards } = isRecord(message) ? message : {}
  if (!isRecord(towards) || typeof towards.x !== 'number' || typeof towards.y !== 'number') return undefined
  return { x: towards.x, y: towards.y }
}
