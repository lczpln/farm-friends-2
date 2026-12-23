import { CloseCode, Room, type Client } from '@colyseus/core'
import { schema, t } from '@colyseus/schema'
import {
  checkPlace,
  executeFarmCommand,
  FACINGS,
  FARM_COMMAND,
  FARM_MSG,
  isVisitorCommand,
  MALFORMED_COMMAND_REFUSAL,
  MAP_ID,
  parsePlayerCommand,
  POSITION_SLACK_TILES,
  RIVER_MSG,
  RIVER_SPOT,
  StepBudget,
  TRAVEL_MSG,
  VILLAGE_ROOM_MAX_PLAYERS,
  type AppliedCommand,
  type CorrectMessage,
  type DocMessage,
  type PlayerDoc,
  type RefusedMessage,
  type RiverCatch,
  type TimeReply,
  type VisitorCommand,
} from '@ff2/shared'
import { MAX_MESSAGES_PER_SECOND, RECONNECT_WINDOW_SECONDS, SEAT_RESERVATION_SECONDS } from './constants'
import type { FarmRoomDeps, SeatAuth } from './FarmRoom'
import { FarmerState } from './FarmRoomState'
import { answerTravel } from './travel'
import { holdSeat, seatClosed, seatOpened } from './presence'
import { applyMove, isRecord } from './walking'
import { openRoomVoice } from '../voice/roomVoice'
import type { VoicePairs } from '../voice/VoicePairs'

type RiverRoomDeps = Pick<FarmRoomDeps, 'store' | 'maps' | 'now' | 'random' | 'notices'>
const RiverRoomState = schema({ farmers: t.map(FarmerState) }, 'RiverRoom')

interface RiverSession {
  auth: SeatAuth
  steps: StepBudget
  traveled: boolean
  /** The last command sequence number taken: one at or below it was already run and is ignored. */
  lastSeq: number
  /** Stops this seat hearing the player's notices (on leaving). */
  stopNotices: () => void
}

type RiverClient = Client<{ userData: RiverSession; auth: SeatAuth }>

/**
 * A copy of the Rio da estrada (#275): the public river past the farm's bridge, where players walk and fish side by
 * side. Fishing runs the farm's own rules (cast, reel) on each player's doc at the public spot; the server decides the
 * bite, replays the fight and tells everyone in the room when someone lands a fish. No NPCs, open at all hours.
 */
export abstract class RiverRoom extends Room<{ state: InstanceType<typeof RiverRoomState>; client: RiverClient }> {
  protected abstract readonly deps: RiverRoomDeps
  override maxClients = VILLAGE_ROOM_MAX_PLAYERS
  override maxMessagesPerSecond = MAX_MESSAGES_PER_SECOND
  override seatReservationTimeout = SEAT_RESERVATION_SECONDS
  override state = new RiverRoomState()
  /** Proximity voice between the players here (#660). */
  private voice!: VoicePairs

  override onCreate(): void {
    this.voice = openRoomVoice(this, this.state.farmers, this.deps)
    this.onMessage(FARM_MSG.move, (client, message) => this.onMove(client, message))
    this.onMessage(FARM_MSG.command, (client, message) => this.onCommand(client, message))
    this.onMessage(TRAVEL_MSG.travel, (client, message) => this.onTravel(client, message))
    this.onMessage(FARM_MSG.time, (client, message) => this.onTime(client, message))
  }

  override onJoin(client: RiverClient, _options: unknown, auth: SeatAuth): void {
    const doc = this.deps.store.getPlayer(auth.playerId)
    if (!doc) throw new Error(`no doc for player ${auth.playerId}`)
    if (doc.location.mapId !== MAP_ID.river) throw new Error('Not on the river')
    const spawn = doc.location
    seatOpened(this.deps, auth.playerId)
    client.userData = {
      auth,
      steps: new StepBudget(this.deps.now()),
      traveled: false,
      lastSeq: 0,
      stopNotices: this.listenForNotices(client, doc),
    }
    this.state.farmers.set(
      client.sessionId,
      new FarmerState({
        area: MAP_ID.river,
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
    this.sendDoc(client, doc)
  }

  /** A dropped connection keeps its seat for a while: the client reconnects on its own and gets its doc again. */
  override onDrop(client: RiverClient, code?: number): void {
    this.voice.left(client.sessionId)
    client.userData?.stopNotices()
    if (client.userData?.traveled) return
    // The browser closed or left the page: nobody comes back on this seat, so others stop seeing the farmer now.
    if (code === CloseCode.GOING_AWAY) return
    const farmer = this.state.farmers.get(client.sessionId)
    if (farmer) farmer.moving = false
    // Saved now: they may come back on a new seat before this one runs out.
    this.keepPlace(client)
    if (client.userData) void holdSeat(this.deps, this, client, client.userData.auth.playerId, RECONNECT_WINDOW_SECONDS)
  }

  override onReconnect(client: RiverClient): void {
    const doc = this.deps.store.getPlayer(client.userData!.auth.playerId)
    if (!doc) return
    client.userData!.stopNotices = this.listenForNotices(client, doc)
    this.sendDoc(client, doc)
  }

  override onLeave(client: RiverClient): void {
    this.voice.left(client.sessionId)
    client.userData?.stopNotices()
    this.keepPlace(client)
    if (client.userData) seatClosed(this.deps, client.userData.auth.playerId)
    this.state.farmers.delete(client.sessionId)
  }

  /**
   * Saves where the farmer stands. A connection left behind (a reload, a dropped socket) may close after the player went
   * home or took a new seat: keep where they are now.
   */
  private keepPlace(client: RiverClient): void {
    const session = client.userData
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer || !session || session.traveled || this.deps.notices.isConnected(session.auth.playerId)) return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (doc?.location.mapId !== MAP_ID.river) return
    doc.location = { mapId: MAP_ID.river, x: farmer.x, y: farmer.y }
    this.deps.store.markPlayerDirty(session.auth.playerId)
  }

  private listenForNotices(client: RiverClient, doc: PlayerDoc): () => void {
    return this.deps.notices.connectPlayer(
      doc,
      this.deps.store,
      this.deps.now(),
      (type, message) => client.send(type, message),
      () => this.sendDoc(client, doc),
    )
  }

  private onMove(client: RiverClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer) return
    const result = applyMove(farmer, message, this.deps.maps.river.collision, client.userData!.steps, this.deps.now())
    if (result === 'refused') client.send(FARM_MSG.correct, { x: farmer.x, y: farmer.y } satisfies CorrectMessage)
  }

  /** Commands come in order like on a farm (seq); only fishing is done here, on the player's own doc. */
  private onCommand(client: RiverClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const seat = client.userData
    if (!farmer || !seat || seat.traveled || !isRecord(message) || !isSeq(message.seq)) return
    if (message.seq <= seat.lastSeq) return
    const doc = this.deps.store.getPlayer(seat.auth.playerId)
    if (!doc || doc.location.mapId !== MAP_ID.river) return
    // A gap means some were lost: the client starts again from the doc and sends what the server never took.
    if (message.seq !== seat.lastSeq + 1) return this.sendDoc(client, doc)
    const parsed = parsePlayerCommand(message.command)
    if (!parsed || !isVisitorCommand(parsed)) return this.refuse(client, doc, seat.lastSeq, MALFORMED_COMMAND_REFUSAL)
    seat.lastSeq = message.seq
    const placeRefusal = checkPlace(this.deps.maps.river, farmer, parsed, POSITION_SLACK_TILES)
    if (placeRefusal) return this.refuse(client, doc, message.seq, placeRefusal)
    // No sky is read over the river yet: a cast here never gets the rain's sooner bite.
    const command: VisitorCommand = parsed.type === FARM_COMMAND.cast ? { ...parsed, rain: false } : parsed
    const state = { doc, ground: this.deps.maps.riverGround.clone(), spot: RIVER_SPOT }
    const { outcome, applied } = executeFarmCommand(state, command, this.deps.now(), message.seq, this.deps.random)
    if (outcome.refusal) return this.refuse(client, doc, message.seq, outcome.refusal)
    this.deps.store.markPlayerDirty(doc.id)
    client.send(FARM_MSG.applied, applied satisfies AppliedCommand)
    const caught = outcome.catch
    if (caught?.landed && caught.sizeCm !== undefined)
      this.broadcast(RIVER_MSG.caught, {
        playerId: doc.id,
        fishId: caught.fishId,
        sizeCm: caught.sizeCm,
        quality: caught.quality ?? 0,
      } satisfies RiverCatch)
  }

  /** A refusal carries the player's whole doc, to start again from. */
  private refuse(client: RiverClient, doc: PlayerDoc, seq: number, refusal: string): void {
    client.send(FARM_MSG.refused, { seq, refusal, doc, serverTime: this.deps.now() } satisfies RefusedMessage)
  }

  private onTravel(client: RiverClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const reply = answerTravel(this.deps.store, this.deps.maps, this.deps.maps.river, client.userData, farmer, message)
    if (reply) client.send(TRAVEL_MSG.traveled, reply)
  }

  private onTime(client: RiverClient, message: unknown): void {
    if (!isRecord(message) || typeof message.clientTime !== 'number') return
    client.send(FARM_MSG.time, { clientTime: message.clientTime, serverTime: this.deps.now() } satisfies TimeReply)
  }

  private sendDoc(client: RiverClient, doc: PlayerDoc): void {
    const message: DocMessage = { doc, serverTime: this.deps.now(), answeredSeq: client.userData!.lastSeq }
    client.send(FARM_MSG.doc, message)
  }
}

/** Binds the room to the server's store, maps and clock (Colyseus builds rooms with no arguments). */
export function riverRoomWith(deps: RiverRoomDeps): new () => RiverRoom {
  return class BoundRiverRoom extends RiverRoom {
    protected readonly deps = deps
  }
}

function isSeq(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}
