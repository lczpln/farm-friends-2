import {
  FARM_MSG,
  MAP_ID,
  DEFAULT_SPAWN,
  TRAIL_MSG,
  TRAVEL_MSG,
  type CollisionGrid,
  type CorrectMessage,
  type GameMap,
  type Location,
  type PlayerDoc,
  type TimeReply,
  type TrailGateMessage,
  checkTravel,
  farmOfGateDoor,
  freeLotOf,
  gateSpawnOf,
  PLAYER_GROUP_MAX,
  type Vec2,
  BLOCK_ORDER,
  trailStretchesOf,
  STALL_MSG,
  stallSpotOf,
  type GateStallReply,
  type StallAction,
} from '@ff2/shared'
import type { FarmerState } from './FarmRoomState'
import type { NewTrailGate, OwnedTrailFarm } from '../social/TrailService'
import { openRoomVoice } from '../voice/roomVoice'
import { STEP_OFF_REACH_TILES } from './constants'
import { MapRoom, type MapRoomDeps, type Place, type SeatClient } from './MapRoom'
import { TrailSkyFeed, type SkySource } from './skyFeed'
import { answerTravel } from './travel'
import type { TrailMapBuilder } from './trailMaps'
import { isRecord, nearestFreeSpot } from './walking'
import type { WorldMaps } from './worldMaps'
import { TrailGateAccess } from './TrailGateAccess'
import type { FarmWorlds } from './farmWorld'
import type { GateNews } from './GateNews'
import { TrailGateDecorations } from './TrailGateDecorations'
import { TrailStalls } from './TrailStalls'
import { TrailRoomState } from './TrailRoomState'

export interface TrailRoomDeps extends MapRoomDeps {
  friends: { areFriends(one: string, other: string): Promise<boolean> }
  maps: WorldMaps
  /** The farm maps: what is tied to a gate is kept by its place on its farm. */
  worlds: FarmWorlds
  /** Shared by every room of the server. */
  gateNews: GateNews
  buildTrailMap: TrailMapBuilder
  /** The world sky (#300): each biome stretch has its own. */
  weather?: SkySource
}

/** What the room is created for: every farm there was when it opened. */
export interface TrailRoomOptions {
  farms: OwnedTrailFarm[]
}

/**
 * The trail everyone walks (#337, #671): the corridor with the gate of every farm there was when it opened. A farm made
 * since has its gate raised on a lot reserved in its biome (Lucas 2026-12-23), so no gate moves while anyone is on it. The server decides, as on every map: it checks every step against the trail's map and every
 * gate against where the farmer stands. One's own gate leads home, a friend's to a visit of that farm, anyone else's
 * stays shut, and the village road leads into Vila do Sino.
 */
export abstract class TrailRoom extends MapRoom<TrailRoomState> {
  protected abstract override readonly deps: TrailRoomDeps
  override maxClients = PLAYER_GROUP_MAX
  override state = new TrailRoomState()
  farms: readonly OwnedTrailFarm[] = []
  openedAt = 0
  /** Gates raised since the trail opened. */
  private readonly raised: TrailGateMessage[] = []
  private map!: GameMap
  private access!: TrailGateAccess
  private stalls!: TrailStalls
  private decorations!: TrailGateDecorations
  /** Seats whose friendship is being looked up at a gate: a second tap waits for it. */
  private readonly checkingGate = new Set<string>()
  /** The sky over every biome stretch (the trail always has one per biome). */
  private skies!: TrailSkyFeed

  override onCreate(options: TrailRoomOptions): void {
    this.farms = options.farms
    this.openedAt = this.clock.currentTime
    this.map = this.deps.buildTrailMap(this.farms)
    this.access = new TrailGateAccess(this.deps.store, this.deps.friends, this.farms)
    this.voice = openRoomVoice(this, this.state.farmers, this.deps)
    this.openHorses(MAP_ID.trail, this.state.horses)
    this.onMessage(FARM_MSG.move, (client, message) => this.onMove(client, message))
    this.onMessage(TRAVEL_MSG.travel, (client, message) => this.onTravel(client, message))
    this.onMessage(FARM_MSG.time, (client, message) => this.onTime(client, message))
    this.stalls = new TrailStalls({
      ...this.deps,
      news: this.deps.gateNews,
      farms: () => this.farms,
      spotOf: (farm) => stallSpotOf(this.map, farm),
      shown: this.state.stalls,
    })
    this.decorations = new TrailGateDecorations({
      ...this.deps,
      news: this.deps.gateNews,
      farms: () => this.farms,
      shown: this.state.gateDecorations,
    })
    for (const action of ['put', 'withdraw', 'collect', 'buy'] as const) {
      this.onMessage(STALL_MSG[action], (client, message) => this.onStall(client, action, message))
    }
    this.skies = new TrailSkyFeed(this.deps.weather, BLOCK_ORDER, trailStretchesOf(this.map))
    this.watchSky(this.skies, () => this.skies.tick((type, message) => this.broadcast(type, message)))
  }

  override onDispose(): void {
    super.onDispose()
    this.stalls.close()
    this.decorations.close()
  }

  /** Raises a new farm's gate before everyone here; nothing when its biome has no lot left (the next trail has it). */
  raiseGate({ farm, gate }: NewTrailGate): void {
    if (this.hasGateOf(farm.ownerId)) return
    const lot = freeLotOf(this.farms, farm.biome)
    if (lot === null) return
    this.farms = [...this.farms, { ...farm, lot }]
    this.map = this.deps.buildTrailMap(this.farms)
    this.access.add(farm)
    this.stalls.show(farm.ownerId)
    const message: TrailGateMessage = { gate: { ...gate, lot } }
    this.raised.push(message)
    this.broadcast(TRAIL_MSG.gate, message)
    // The new mailbox may stand where somebody was: they step off, and their own screen must hear it.
    const stoodAt = new Map([...this.state.farmers].map(([seat, { x, y }]) => [seat, { x, y }]))
    this.stepOff()
    for (const client of this.clients as Iterable<SeatClient>) {
      const [was, now] = [stoodAt.get(client.sessionId), this.state.farmers.get(client.sessionId)]
      if (!was || !now || (was.x === now.x && was.y === now.y)) continue
      client.send(FARM_MSG.correct, { x: now.x, y: now.y } satisfies CorrectMessage)
    }
  }

  /** Whether this player's farm has its gate on this trail (one made once its lots were gone has none). */
  hasGateOf(playerId: string): boolean {
    return this.farms.some(({ ownerId }) => ownerId === playerId)
  }

  hasFarmerOf(playerId: string): boolean {
    return [...this.state.farmers.values()].some((farmer) => farmer.playerId === playerId)
  }

  /**
   * Where a door put them (the spawn it named, #337), else where they stood among the gates, else in front of their own
   * gate. Seating them keeps the spot without the spawn: once back on the trail a previous gate must not grant another
   * visit from farther down the road.
   */
  protected override arrivalOf({ location, farm }: PlayerDoc): Place {
    const at =
      location.mapId !== MAP_ID.trail
        ? undefined
        : location.spawn === undefined
          ? this.foundPlace(location)
          : this.map.spawns.get(location.spawn)
    return { area: MAP_ID.trail, ...(at ?? this.map.spawns.get(gateSpawnOf(farm.name)) ?? this.entranceOf()) }
  }

  /** The kept place on this trail, whose gates may stand farther along by now; none when it is nowhere near a path. */
  protected override foundPlace({ x, y, byGate }: Location): Vec2 | undefined {
    const gate = byGate && this.map.spawns.get(gateSpawnOf(byGate.farm))
    const at = { x: gate ? gate.x + byGate.du : x, y }
    return nearestFreeSpot(this.map.collision, at, STEP_OFF_REACH_TILES) && at
  }

  /** Kept by the gate nearest it. */
  protected override keptPlace(place: Place): Location {
    const kept = super.keptPlace(place)
    for (const { farm } of this.farms) {
      const du = place.x - this.map.spawns.get(gateSpawnOf(farm))!.x
      if (!kept.byGate || Math.abs(du) < Math.abs(kept.byGate.du)) kept.byGate = { farm, du }
    }
    return kept
  }

  protected override collisionOf(): CollisionGrid {
    return this.map.collision
  }

  /** Where the village road meets the corridor. */
  protected override entranceOf(): Vec2 {
    return this.map.spawns.get(DEFAULT_SPAWN)!
  }

  protected override seated(client: SeatClient, doc: PlayerDoc, before: FarmerState | undefined): void {
    super.seated(client, doc, before)
    this.tellTrail(client)
  }

  /** Back after a drop: the sky may have moved on, and gates gone up, since. */
  protected override resumed(client: SeatClient): void {
    this.tellTrail(client)
  }

  private tellTrail(client: SeatClient): void {
    this.skies.join(client)
    for (const message of this.raised) client.send(TRAIL_MSG.gate, message)
  }

  private onMove(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (farmer) this.takeStep(client, farmer, message)
  }

  private async onTravel(client: SeatClient, message: unknown): Promise<void> {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || session.traveled || !isRecord(message) || typeof message.door !== 'string') return
    const farm = farmOfGateDoor(message.door)
    let allowed = false
    // No database work on a distant tap. answerTravel checks position again after the lookup.
    if (farm !== null && farm !== this.deps.store.getPlayer(session.auth.playerId)?.farm.name) {
      if (typeof checkTravel(this.map, message.door, farmer, this.deps.maps.spawnOf) === 'string') {
        client.send(TRAVEL_MSG.traveled, { door: message.door, mapId: null })
        return
      }
      if (this.checkingGate.has(client.sessionId)) return
      this.checkingGate.add(client.sessionId)
      try {
        allowed = await this.access.canVisit(session.auth.playerId, farm)
      } finally {
        this.checkingGate.delete(client.sessionId)
      }
      if (!this.clients.includes(client) || session.traveled || session.replaced) return
    }
    const reply = answerTravel(this.deps.store, this.deps.maps, this.map, session, farmer, message, {
      isFriendFarm: (name) => name === farm && allowed,
    })
    this.answerDoor(client, reply)
  }

  private onStall(client: SeatClient, action: StallAction, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || session.traveled) return
    const { playerId } = session.auth
    const outcome = this.stalls.run(action, { playerId, at: { x: farmer.x, y: farmer.y } }, message)
    if (!outcome) return
    client.send(STALL_MSG.result, { ...outcome, serverTime: this.deps.now() } satisfies GateStallReply)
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
