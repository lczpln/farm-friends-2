import { Room, type Client } from '@colyseus/core'
import {
  FACINGS,
  FARM_MSG,
  MAP_ID,
  MAP_SPAWN,
  StepBudget,
  TRAVEL_MSG,
  VILLAGE_ROOM_MAX_PLAYERS,
  type CorrectMessage,
  type DocMessage,
  type TimeReply,
  type Location,
} from '@ff2/shared'
import type { GameStore } from '../store/GameStore'
import { MAX_MESSAGES_PER_SECOND, SEAT_RESERVATION_SECONDS } from './constants'
import type { SeatAuth } from './FarmRoom'
import { FarmerState } from './FarmRoomState'
import { answerTravel } from './travel'
import { VillageRoomState } from './VillageRoomState'
import { applyMove, isRecord } from './walking'
import type { WorldMaps } from './worldMaps'

export interface VillageRoomDeps {
  store: GameStore
  maps: WorldMaps
  now: () => number
}

interface VillagerSession {
  auth: SeatAuth
  steps: StepBudget
  traveled: boolean
}

type VillageClient = Client<{ userData: VillagerSession; auth: SeatAuth }>

/**
 * One copy of Vila do Sino (M4). Everyone shares one village; a copy holds at most VILLAGE_ROOM_MAX_PLAYERS and a
 * new one opens when they are all full (Colyseus locks a full room). The server decides: it checks every step
 * against the village map, keeps where each player stands in their doc, and lets them out through the gate.
 */
export abstract class VillageRoom extends Room<{ state: VillageRoomState; client: VillageClient }> {
  protected abstract readonly deps: VillageRoomDeps
  override maxClients = VILLAGE_ROOM_MAX_PLAYERS
  override maxMessagesPerSecond = MAX_MESSAGES_PER_SECOND
  override seatReservationTimeout = SEAT_RESERVATION_SECONDS
  override state = new VillageRoomState()

  override onCreate(): void {
    this.onMessage(FARM_MSG.move, (client, message) => this.onMove(client, message))
    this.onMessage(TRAVEL_MSG.travel, (client, message) => this.onTravel(client, message))
    this.onMessage(FARM_MSG.time, (client, message) => this.onTime(client, message))
  }

  override onJoin(client: VillageClient, _options: unknown, auth: SeatAuth): void {
    const doc = this.deps.store.getPlayer(auth.playerId)
    if (!doc) throw new Error(`no doc for player ${auth.playerId}`)
    const spawn = this.arrivalOf(doc.location)
    client.userData = { auth, steps: new StepBudget(this.deps.now()), traveled: false }
    this.state.farmers.set(
      client.sessionId,
      new FarmerState({
        playerId: auth.playerId,
        name: auth.name,
        look: JSON.stringify(doc.look),
        owner: false,
        x: spawn.x,
        y: spawn.y,
        facing: FACINGS[0],
        moving: false,
      }),
    )
    // The player's own doc, for the HUD and the bag (the village changes nothing in it yet).
    // The village takes no commands, so none was answered.
    client.send(FARM_MSG.doc, { doc, serverTime: this.deps.now(), answeredSeq: 0 } satisfies DocMessage)
  }

  override onLeave(client: VillageClient): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (farmer && session && !session.traveled) {
      const doc = this.deps.store.getPlayer(session.auth.playerId)
      // A connection left behind (a reload, a dropped socket) may close after the player went home: keep that.
      if (doc?.location.mapId === MAP_ID.village) {
        doc.location = { mapId: MAP_ID.village, x: farmer.x, y: farmer.y }
        this.deps.store.markPlayerDirty(session.auth.playerId)
      }
    }
    this.state.farmers.delete(client.sessionId)
  }

  private onMove(client: VillageClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer) return
    const result = applyMove(farmer, message, this.deps.maps.village.collision, client.userData!.steps, this.deps.now())
    if (result === 'refused') client.send(FARM_MSG.correct, { x: farmer.x, y: farmer.y } satisfies CorrectMessage)
  }

  private onTravel(client: VillageClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const reply = answerTravel(
      this.deps.store,
      this.deps.maps,
      this.deps.maps.village,
      client.userData,
      farmer,
      message,
    )
    if (reply) client.send(TRAVEL_MSG.traveled, reply)
  }

  private onTime(client: VillageClient, message: unknown): void {
    if (!isRecord(message) || typeof message.clientTime !== 'number') return
    client.send(FARM_MSG.time, { clientTime: message.clientTime, serverTime: this.deps.now() } satisfies TimeReply)
  }

  /** Where the doc left them in the village, else inside the gate. */
  private arrivalOf(location: Location): { x: number; y: number } {
    if (location.mapId === MAP_ID.village) return location
    return this.deps.maps.village.spawns.get(MAP_SPAWN.villageFromFarm)!
  }
}

/** Binds the room to the server's store, maps and clock (Colyseus builds rooms with no arguments). */
export function villageRoomWith(deps: VillageRoomDeps): new () => VillageRoom {
  return class BoundVillageRoom extends VillageRoom {
    protected readonly deps = deps
  }
}
