import { CloseCode, Room, type Client } from '@colyseus/core'
import {
  FACINGS,
  FARM_MSG,
  FOOTPRINT_HALF_SIZE_TILES,
  MAP_ID,
  StepBudget,
  TRAIL_MAP,
  TRAVEL_MSG,
  type CorrectMessage,
  type DocMessage,
  type GameMap,
  type Location,
  type PlayerDoc,
  type TimeReply,
  checkTravel,
  farmOfGateDoor,
  type TrailGate,
  type Vec2,
  BLOCK_ORDER,
} from '@ff2/shared'
import type { GameStore } from '../store/GameStore'
import type { PlayerNotices } from '../social/PlayerNotices'
import { MAX_MESSAGES_PER_SECOND, RECONNECT_WINDOW_SECONDS, SEAT_RESERVATION_SECONDS } from './constants'
import type { SeatAuth } from './FarmRoom'
import { FarmerState } from './FarmRoomState'
import { holdSeat, seatClosed, seatOpened } from './presence'
import { SKY_CHECK_MS, TrailSkyFeed, type SkySource } from './skyFeed'
import { answerTravel } from './travel'
import type { TrailMapBuilder } from './trailMaps'
import { applyMove, isRecord } from './walking'
import type { WorldMaps } from './worldMaps'
import { TrailGateAccess } from './TrailGateAccess'
import { TrailRoomState } from './TrailRoomState'

export interface TrailRoomDeps {
  store: GameStore
  friends: { areFriends(one: string, other: string): Promise<boolean> }
  maps: WorldMaps
  now: () => number
  /** Where the server tells a player something wherever they play (a friend request). */
  notices: PlayerNotices
  buildTrailMap: TrailMapBuilder
  /** The world sky (#300): each biome stretch tells its own (the biome sign's second line). */
  weather?: SkySource
}

/** What the room is created for: the gates of the one player who walks it (the seat route read them). */
export interface TrailRoomOptions {
  gates: TrailGate[]
}

interface WalkerSession {
  auth: SeatAuth
  steps: StepBudget
  traveled: boolean
  /** Stops this seat hearing the player's notices (on leaving). */
  stopNotices: () => void
}

type TrailClient = Client<{ userData: WalkerSession; auth: SeatAuth }>

/** Only the player the trail was built for walks it. */
const TRAIL_PLAYERS = 1

/**
 * One player's trail (#337, part 3): the corridor built from their gates when the seat was handed out. The server
 * decides, as on every map: it checks every step against the trail's map and every gate against where the farmer
 * stands. Their own gate leads home, the village road into Vila do Sino, a friend's gate to a visit of that farm.
 */
export abstract class TrailRoom extends Room<{ state: TrailRoomState; client: TrailClient }> {
  protected abstract readonly deps: TrailRoomDeps
  override maxClients = TRAIL_PLAYERS
  override maxMessagesPerSecond = MAX_MESSAGES_PER_SECOND
  override seatReservationTimeout = SEAT_RESERVATION_SECONDS
  override state = new TrailRoomState()
  private map!: GameMap
  private access!: TrailGateAccess
  private checkingGate = false
  /** The sky over every biome stretch (the trail always has one per biome). */
  private skies!: TrailSkyFeed

  override onCreate(options: TrailRoomOptions): void {
    this.map = this.deps.buildTrailMap(options.gates)
    this.access = new TrailGateAccess(this.deps.store, this.deps.friends, options.gates)
    this.onMessage(FARM_MSG.move, (client, message) => this.onMove(client, message))
    this.onMessage(TRAVEL_MSG.travel, (client, message) => this.onTravel(client, message))
    this.onMessage(FARM_MSG.time, (client, message) => this.onTime(client, message))
    this.skies = new TrailSkyFeed(this.deps.weather, BLOCK_ORDER)
    this.clock.setInterval(() => this.skies.tick((type, message) => this.broadcast(type, message)), SKY_CHECK_MS)
  }

  override onJoin(client: TrailClient, _options: unknown, auth: SeatAuth): void {
    const doc = this.deps.store.getPlayer(auth.playerId)
    if (!doc) throw new Error(`no doc for player ${auth.playerId}`)
    const at = this.arrivalOf(doc.location)
    // Once back on the trail a previous gate must not grant another visit from farther down the road.
    if (doc.location.spawn?.startsWith(TRAIL_MAP.fromGateSpawnPrefix)) {
      doc.location = { mapId: MAP_ID.trail, x: at.x, y: at.y }
      this.deps.store.markPlayerDirty(auth.playerId)
    }
    seatOpened(this.deps, auth.playerId)
    client.userData = {
      auth,
      steps: new StepBudget(this.deps.now()),
      traveled: false,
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
        area: MAP_ID.trail,
        playerId: auth.playerId,
        name: auth.name,
        look: JSON.stringify(doc.look),
        owner: true,
        x: at.x,
        y: at.y,
        facing: FACINGS[0],
        moving: false,
      }),
    )
    this.sendDoc(client, doc)
    this.skies.join(client)
  }

  /** A dropped connection keeps its seat for a while: the client reconnects on its own and gets its doc again. */
  override onDrop(client: TrailClient, code?: number): void {
    client.userData?.stopNotices()
    if (client.userData?.traveled || code === CloseCode.GOING_AWAY) return
    const farmer = this.state.farmers.get(client.sessionId)
    if (farmer) farmer.moving = false
    // Saved now: they may come back on a new seat before this one runs out.
    this.keepPlace(client)
    if (client.userData) void holdSeat(this.deps, this, client, client.userData.auth.playerId, RECONNECT_WINDOW_SECONDS)
  }

  override onReconnect(client: TrailClient): void {
    const doc = this.deps.store.getPlayer(client.userData!.auth.playerId)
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

  override onLeave(client: TrailClient): void {
    client.userData?.stopNotices()
    this.keepPlace(client)
    if (client.userData) seatClosed(this.deps, client.userData.auth.playerId)
    this.state.farmers.delete(client.sessionId)
  }

  /**
   * Saves where the farmer stands. A connection left behind (a reload, a dropped socket) may close after the player went
   * on to another map or took a new seat: keep where they are now.
   */
  private keepPlace(client: TrailClient): void {
    const session = client.userData
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer || !session || session.traveled || this.deps.notices.isConnected(session.auth.playerId)) return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (doc?.location.mapId !== MAP_ID.trail) return
    doc.location = { mapId: MAP_ID.trail, x: farmer.x, y: farmer.y }
    this.deps.store.markPlayerDirty(session.auth.playerId)
  }

  private onMove(client: TrailClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer) return
    const result = applyMove(farmer, message, this.map.collision, client.userData!.steps, this.deps.now())
    if (result === 'refused') client.send(FARM_MSG.correct, { x: farmer.x, y: farmer.y } satisfies CorrectMessage)
  }

  private async onTravel(client: TrailClient, message: unknown): Promise<void> {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || session.traveled || !isRecord(message) || typeof message.door !== 'string') return
    const farm = farmOfGateDoor(message.door)
    let allowed = false
    // No database work on a distant tap. answerTravel checks position again after the lookup.
    if (farm !== null) {
      if (typeof checkTravel(this.map, message.door, farmer, this.deps.maps.spawnOf) === 'string') {
        client.send(TRAVEL_MSG.traveled, { door: message.door, mapId: null })
        return
      }
      if (this.checkingGate) return
      this.checkingGate = true
      try {
        allowed = await this.access.canVisit(session.auth.playerId, farm)
      } finally {
        this.checkingGate = false
      }
      if (!this.clients.includes(client) || session.traveled) return
    }
    const reply = answerTravel(this.deps.store, this.deps.maps, this.map, session, farmer, message, {
      isFriendFarm: (name) => name === farm && allowed,
    })
    if (reply) client.send(TRAVEL_MSG.traveled, reply)
  }

  private onTime(client: TrailClient, message: unknown): void {
    if (!isRecord(message) || typeof message.clientTime !== 'number') return
    client.send(FARM_MSG.time, { clientTime: message.clientTime, serverTime: this.deps.now() } satisfies TimeReply)
  }

  private sendDoc(client: TrailClient, doc: PlayerDoc): void {
    client.send(FARM_MSG.doc, { doc, serverTime: this.deps.now(), answeredSeq: 0 } satisfies DocMessage)
  }

  /**
   * Where a door put them (the spawn it named, #337), else where the doc left them on the trail when this trail still
   * has free ground there (gates come and go as friends do); else in front of their own gate.
   */
  private arrivalOf(location: Location): Vec2 {
    const home = this.map.spawns.get(TRAIL_MAP.fromFarmSpawn)!
    if (location.mapId !== MAP_ID.trail) return home
    if (location.spawn !== undefined) return this.map.spawns.get(location.spawn) ?? home
    const { x, y } = location
    const free = !this.map.collision.isSquareBlocked(x, y, FOOTPRINT_HALF_SIZE_TILES)
    return free ? { x, y } : home
  }
}

/** Binds the room to the server's store, maps and clock (Colyseus builds rooms with no arguments). */
export function trailRoomWith(deps: TrailRoomDeps): new () => TrailRoom {
  return class BoundTrailRoom extends TrailRoom {
    protected readonly deps = deps
  }
}
