import {
  FARM_MSG,
  MAP_ID,
  TRAIL_MAP,
  TRAVEL_MSG,
  type CollisionGrid,
  type CorrectMessage,
  type GameMap,
  type PlayerDoc,
  type TimeReply,
  checkTravel,
  farmOfGateDoor,
  type TrailGate,
  type Vec2,
  BLOCK_ORDER,
} from '@ff2/shared'
import type { FarmerState } from './FarmRoomState'
import { MapRoom, type MapRoomDeps, type Place, type SeatClient } from './MapRoom'
import { SKY_CHECK_MS, TrailSkyFeed, type SkySource } from './skyFeed'
import { answerTravel } from './travel'
import type { TrailMapBuilder } from './trailMaps'
import { applyMove, isRecord } from './walking'
import type { WorldMaps } from './worldMaps'
import { TrailGateAccess } from './TrailGateAccess'
import { TrailRoomState } from './TrailRoomState'

export interface TrailRoomDeps extends MapRoomDeps {
  friends: { areFriends(one: string, other: string): Promise<boolean> }
  maps: WorldMaps
  buildTrailMap: TrailMapBuilder
  /** The world sky (#300): each biome stretch tells its own (the biome sign's second line). */
  weather?: SkySource
}

/** What the room is created for: the gates of the one player who walks it (the seat route read them). */
export interface TrailRoomOptions {
  gates: TrailGate[]
}

/** Only the player the trail was built for walks it. */
const TRAIL_PLAYERS = 1

/**
 * One player's trail (#337, part 3): the corridor built from their gates when the seat was handed out. The server
 * decides, as on every map: it checks every step against the trail's map and every gate against where the farmer
 * stands. Their own gate leads home, the village road into Vila do Sino, a friend's gate to a visit of that farm.
 */
export abstract class TrailRoom extends MapRoom<TrailRoomState> {
  protected abstract override readonly deps: TrailRoomDeps
  override maxClients = TRAIL_PLAYERS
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

  /** Every walker is on their own trail. */
  protected override ownedBy(): boolean {
    return true
  }

  /**
   * Where a door put them (the spawn it named, #337), else where the doc left them on the trail (gates come and go as
   * friends do, so that ground may be taken now). Seating them keeps the spot without the spawn: once back on the
   * trail a previous gate must not grant another visit from farther down the road.
   */
  protected override arrivalOf({ location: { mapId, x, y, spawn } }: PlayerDoc): Place {
    const at = mapId !== MAP_ID.trail ? undefined : spawn === undefined ? { x, y } : this.map.spawns.get(spawn)
    return { area: MAP_ID.trail, ...(at ?? this.entranceOf()) }
  }

  protected override collisionOf(): CollisionGrid {
    return this.map.collision
  }

  /** In front of the player's own gate. */
  protected override entranceOf(): Vec2 {
    return this.map.spawns.get(TRAIL_MAP.fromFarmSpawn)!
  }

  protected override seated(client: SeatClient, doc: PlayerDoc, before: FarmerState | undefined): void {
    super.seated(client, doc, before)
    this.skies.join(client)
  }

  private onMove(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer) return
    const result = applyMove(farmer, message, this.collisionOf(), client.userData!.steps, this.deps.now())
    if (result === 'refused') client.send(FARM_MSG.correct, { x: farmer.x, y: farmer.y } satisfies CorrectMessage)
  }

  private async onTravel(client: SeatClient, message: unknown): Promise<void> {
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
      if (!this.clients.includes(client) || session.traveled || session.replaced) return
    }
    const reply = answerTravel(this.deps.store, this.deps.maps, this.map, session, farmer, message, {
      isFriendFarm: (name) => name === farm && allowed,
    })
    if (reply) client.send(TRAVEL_MSG.traveled, reply)
  }

  private onTime(client: SeatClient, message: unknown): void {
    if (!isRecord(message) || typeof message.clientTime !== 'number') return
    client.send(FARM_MSG.time, { clientTime: message.clientTime, serverTime: this.deps.now() } satisfies TimeReply)
  }
}

/** Binds the room to the server's store, maps and clock (Colyseus builds rooms with no arguments). */
export function trailRoomWith(deps: TrailRoomDeps): new () => TrailRoom {
  return class BoundTrailRoom extends TrailRoom {
    protected readonly deps = deps
  }
}
