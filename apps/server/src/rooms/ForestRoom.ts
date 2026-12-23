import { CloseCode, Room, type Client } from '@colyseus/core'
import { schema, t } from '@colyseus/schema'
import {
  addReputation,
  REPUTATION_POINTS,
  FACINGS,
  FARM_MSG,
  MAP_ID,
  FOREST_MSG,
  FOREST_TALLY,
  isTreeFrame,
  StepBudget,
  TRAVEL_MSG,
  type CorrectMessage,
  type DocMessage,
  type PlayerDoc,
  type TimeReply,
  type ForestEffect,
  type ForestResult,
  type ForestRankingReply,
} from '@ff2/shared'
import { forestOf, type ForestHill } from './ForestHill'
import { forestRankingFor, tallyTree } from './forestRanking'
import { MAX_MESSAGES_PER_SECOND, RECONNECT_WINDOW_SECONDS, SEAT_RESERVATION_SECONDS } from './constants'
import type { FarmRoomDeps, SeatAuth } from './FarmRoom'
import { FarmerState } from './FarmRoomState'
import { answerTravel } from './travel'
import { holdSeat, seatClosed, seatOpened } from './presence'
import { applyMove, isRecord } from './walking'
import { openRoomVoice } from '../voice/roomVoice'
import type { VoicePairs } from '../voice/VoicePairs'

type ForestRoomDeps = Pick<FarmRoomDeps, 'store' | 'maps' | 'now' | 'random' | 'notices' | 'forestPool'>
const ForestRoot = schema({ stage: t.string(), hits: t.uint8() }, 'ForestRoot')
const ForestRoomState = schema({ farmers: t.map(FarmerState), trees: t.map(ForestRoot) }, 'ForestRoom')
interface ForestSession {
  auth: SeatAuth
  steps: StepBudget
  traveled: boolean
  /** The last blow sequence number taken: a blow at or below it was already run and is ignored. */
  lastSeq: number
  /** Stops this seat hearing the player's notices (on leaving). */
  stopNotices: () => void
}

type ForestClient = Client<{ userData: ForestSession; auth: SeatAuth }>

/** One room for the hill. Only the server rolls drops and only the worker receives them. */
export abstract class ForestRoom extends Room<{ state: InstanceType<typeof ForestRoomState>; client: ForestClient }> {
  protected abstract readonly deps: ForestRoomDeps
  override maxMessagesPerSecond = MAX_MESSAGES_PER_SECOND
  override seatReservationTimeout = SEAT_RESERVATION_SECONDS
  override state = new ForestRoomState()
  private hill!: ForestHill
  /** Proximity voice between the players here (#660). */
  private voice!: VoicePairs

  override onCreate(): void {
    this.hill = forestOf(this.deps)
    this.sync()
    this.clock.setInterval(() => this.sync(), 1000)
    this.voice = openRoomVoice(this, this.state.farmers, this.deps)
    this.onMessage(FARM_MSG.move, (client, message) => this.onMove(client, message))
    this.onMessage(FOREST_MSG.work, (client, message) => this.work(client, message))
    this.onMessage(TRAVEL_MSG.travel, (client, message) => this.onTravel(client, message))
    this.onMessage(FARM_MSG.time, (client, message) => this.onTime(client, message))
    this.onMessage(FOREST_MSG.readRanking, (client) => this.onReadRanking(client))
  }
  private sync() {
    this.hill.advance(this.deps.now())
    for (const [key, tree] of Object.entries(this.hill.doc.trees)) {
      let root = this.state.trees.get(key)
      if (!root) {
        root = new ForestRoot()
        this.state.trees.set(key, root)
      }
      root.stage = tree.stage ?? ''
      root.hits = tree.hits
    }
  }
  override onJoin(client: ForestClient, _options: unknown, auth: SeatAuth): void {
    const doc = this.deps.store.getPlayer(auth.playerId)
    if (!doc) throw new Error(`no doc for player ${auth.playerId}`)
    if (doc.location.mapId !== MAP_ID.morro) throw new Error('Not in the forest')
    const spawn = doc.location
    seatOpened(this.deps, auth.playerId)
    client.userData = {
      auth,
      steps: new StepBudget(this.deps.now()),
      traveled: false,
      lastSeq: 0,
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
        area: MAP_ID.morro,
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
  override onDrop(client: ForestClient, code?: number): void {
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

  override onReconnect(client: ForestClient): void {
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

  override onLeave(client: ForestClient): void {
    this.voice.left(client.sessionId)
    client.userData?.stopNotices()
    this.keepPlace(client)
    if (client.userData) seatClosed(this.deps, client.userData.auth.playerId)
    this.state.farmers.delete(client.sessionId)
  }

  /**
   * Saves where the farmer stands. A connection left behind (a reload, a dropped socket) may close after the player went
   * on to another map or took a new seat: keep where they are now.
   */
  private keepPlace(client: ForestClient): void {
    const session = client.userData
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer || !session || session.traveled || this.deps.notices.isConnected(session.auth.playerId)) return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (doc?.location.mapId !== MAP_ID.morro) return
    doc.location = { mapId: MAP_ID.morro, x: farmer.x, y: farmer.y }
    this.deps.store.markPlayerDirty(session.auth.playerId)
  }

  private onMove(client: ForestClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer) return
    const result = applyMove(farmer, message, this.hill.map.collision, client.userData!.steps, this.deps.now())
    if (result === 'refused') client.send(FARM_MSG.correct, { x: farmer.x, y: farmer.y } satisfies CorrectMessage)
  }

  private work(client: ForestClient, message: unknown) {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || session.traveled || !isRecord(message)) return
    const { seq, pieceId, stage } = message
    if (
      !isSeq(seq) ||
      seq <= session.lastSeq ||
      typeof pieceId !== 'number' ||
      !Number.isSafeInteger(pieceId) ||
      !(typeof stage === 'string' || stage === null)
    )
      return
    const { playerId } = session.auth
    const doc = this.deps.store.getPlayer(playerId)
    if (!doc || doc.location.mapId !== MAP_ID.morro) return
    session.lastSeq = seq
    const result = this.hill.work(doc, farmer, { seq, pieceId, stage }, this.deps.now())
    if (typeof result !== 'string') {
      this.deps.store.markPlayerDirty(playerId)
      const tally =
        result === null
          ? FOREST_TALLY.planted
          : result.felled && isTreeFrame(result.stage)
            ? FOREST_TALLY.felled
            : undefined
      if (tally) {
        const points = tally === FOREST_TALLY.planted ? 'forestPlanted' : 'forestFelled'
        addReputation(doc, REPUTATION_POINTS[points], this.deps.now())
        tallyTree(this.deps.store, { playerId, name: session.auth.name }, tally, this.deps.now())
      }
      this.sync()
      this.broadcast(FOREST_MSG.done, { playerId, pieceId, cut: result ?? undefined } satisfies ForestEffect)
      this.sendDoc(client, doc)
    }
    client.send(FOREST_MSG.result, { seq, refusal: typeof result === 'string' ? result : null } satisfies ForestResult)
  }
  /** The forest sign (#321): read from anywhere on the hill, it never changes while the sheet is open. */
  private onReadRanking(client: ForestClient): void {
    const session = client.userData
    if (!session) return
    const now = this.deps.now()
    const pool = this.deps.forestPool?.() ?? this.hill.treesStandingOnHill(now)
    client.send(
      FOREST_MSG.ranking,
      forestRankingFor(this.deps.store, session.auth.playerId, pool) satisfies ForestRankingReply,
    )
  }

  private onTravel(client: ForestClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const reply = answerTravel(this.deps.store, this.deps.maps, this.hill.map, client.userData, farmer, message)
    if (reply) client.send(TRAVEL_MSG.traveled, reply)
  }

  private onTime(client: ForestClient, message: unknown): void {
    if (!isRecord(message) || typeof message.clientTime !== 'number') return
    client.send(FARM_MSG.time, { clientTime: message.clientTime, serverTime: this.deps.now() } satisfies TimeReply)
  }

  private sendDoc(client: ForestClient, doc: PlayerDoc): void {
    const message: DocMessage = {
      doc,
      serverTime: this.deps.now(),
      answeredSeq: client.userData!.lastSeq,
    }
    client.send(FARM_MSG.doc, message)
  }
}
/** Binds the room to the server's store, maps and clock (Colyseus builds rooms with no arguments). */
export function forestRoomWith(deps: ForestRoomDeps): new () => ForestRoom {
  return class BoundForestRoom extends ForestRoom {
    protected readonly deps = deps
  }
}

function isSeq(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}
