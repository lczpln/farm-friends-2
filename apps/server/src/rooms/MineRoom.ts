import { CloseCode, Room, type Client } from '@colyseus/core'
import {
  FACINGS,
  FARM_MSG,
  MALFORMED_COMMAND_REFUSAL,
  MAP_ID,
  MAP_SPAWN,
  MINE_DOC_KEY,
  MINE_FLOOR_PLAYERS,
  MINE_CART_DOOR,
  MINE_CART_PIECE,
  MINE_MSG,
  MINE_REFUSAL,
  MINE_STAIR_DOOR,
  MINE_ZONE,
  PASSAGE_HITTERS_MS,
  StepBudget,
  TRAVEL_MSG,
  checkCartRide,
  checkDescend,
  isNearPiece,
  reachFloor,
  drawMineRocks,
  drawPassageSpot,
  hitMineRock,
  hitPassageRock,
  isPassageOpen,
  mineDay,
  mineRockCells,
  mineZoneCells,
  passageHitsToday,
  type CorrectMessage,
  type DocMessage,
  type GameMap,
  type Location,
  type MineHitAppliedReply,
  type MinePassageHitAppliedReply,
  type MineRock,
  type PassageSpot,
  type PlayerDoc,
  type RefusedMessage,
  type RockCell,
  type TimeReply,
  type TravelReply,
} from '@ff2/shared'
import type { GameStore } from '../store/GameStore'
import type { PlayerNotices } from '../social/PlayerNotices'
import {
  MAX_MESSAGES_PER_SECOND,
  MINE_DRAW_CHECK_MS,
  PASSAGE_SYNC_MS,
  RECONNECT_WINDOW_SECONDS,
  SEAT_RESERVATION_SECONDS,
} from './constants'
import type { SeatAuth } from './FarmRoom'
import { FarmerState } from './FarmRoomState'
import { mineDocOf } from './mineDoc'
import { MineRockState, MineRoomState } from './MineRoomState'
import { answerTravel } from './travel'
import { holdSeat, seatClosed, seatOpened } from './presence'
import { applyMove, isRecord } from './walking'
import type { WorldMaps } from './worldMaps'
import { openRoomVoice } from '../voice/roomVoice'
import type { VoicePairs } from '../voice/VoicePairs'

export interface MineRoomDeps {
  store: GameStore
  maps: WorldMaps
  now: () => number
  random: () => number
  /** Where the server tells a player something wherever they play (a friend request). */
  notices: PlayerNotices
}

/** What the room is created for: one floor of the mine (1 to 15). */
export interface MineRoomOptions {
  floor: number
}

interface MinerSession {
  auth: SeatAuth
  steps: StepBudget
  traveled: boolean
  /** The last blow sequence number taken: a blow at or below it was already run and is ignored. */
  lastSeq: number
  /** Stops this seat hearing the player's notices (on leaving). */
  stopNotices: () => void
}

type MineClient = Client<{ userData: MinerSession; auth: SeatAuth }>

/**
 * One copy of one floor of A Lavra (#179, docs/design/mine.md). Everyone on the floor sees each other and the same
 * rocks; the blows and the ore are each player's own (each breaks each rock once a day, kept in their doc's `mine`
 * day, so leaving and coming back or another copy of the floor gives no fresh rocks). The server decides: it checks
 * every step against the floor's map and every blow against where the miner stands, their pickaxe, Nível and energy;
 * the energy, XP and ore go to the miner's own doc through the GameStore, and the answer is `mine-hit-applied` or the
 * farm's `refused` with the whole doc. Each band of five floors has its own map (#180); every floor draws its rocks again each mine day
 * (05:00 Brasília) inside the map's rock zones, seeded by the day and the floor, so every copy shows the same (#181).
 */
export abstract class MineRoom extends Room<{ state: MineRoomState; client: MineClient }> {
  protected abstract readonly deps: MineRoomDeps
  override maxClients = MINE_FLOOR_PLAYERS
  override maxMessagesPerSecond = MAX_MESSAGES_PER_SECOND
  override seatReservationTimeout = SEAT_RESERVATION_SECONDS
  override state = new MineRoomState()
  private floor = 0
  /** The map of this floor's band. */
  private map!: GameMap
  private rocks = new Map<number, MineRock>()
  /** The cells of the floor map's rock zones, where the day's rocks are drawn. */
  private rockCells: RockCell[] = []
  /** The mine day the rocks standing now were drawn for. */
  private rockDay = -1
  /** The cells of the floor map's stair zones, where the day's passage rock is drawn (#183). */
  private stairCells: RockCell[] = []
  /** Where today's passage rock stands (null on the deepest floor). */
  private passage: PassageSpot | null = null
  /** When each player of this copy last struck the passage rock, by player id (the bar's "3 batendo"). */
  private readonly passageHitAt = new Map<string, number>()
  /** Proximity voice between the players here (#660). */
  private voice!: VoicePairs

  override onCreate(options: MineRoomOptions): void {
    this.floor = options.floor
    this.map = this.deps.maps.mineFloor(this.floor)
    this.state.floor = this.floor
    this.rockCells = mineRockCells(this.map)
    this.stairCells = mineZoneCells(this.map, MINE_ZONE.stair)
    this.drawRocks()
    this.clock.setInterval(() => this.drawRocks(), MINE_DRAW_CHECK_MS)
    // Other copies of the floor hit the same passage rock: its blows are read from the shared mine doc.
    this.clock.setInterval(() => this.showPassage(), PASSAGE_SYNC_MS)
    this.voice = openRoomVoice(this, this.state.farmers, this.deps)
    this.onMessage(FARM_MSG.move, (client, message) => this.onMove(client, message))
    this.onMessage(MINE_MSG.hit, (client, message) => this.onHit(client, message))
    this.onMessage(MINE_MSG.passageHit, (client, message) => this.onPassageHit(client, message))
    this.onMessage(MINE_MSG.descend, (client) => this.onDescend(client))
    this.onMessage(MINE_MSG.cart, (client, message) => this.onCart(client, message))
    this.onMessage(TRAVEL_MSG.travel, (client, message) => this.onTravel(client, message))
    this.onMessage(FARM_MSG.time, (client, message) => this.onTime(client, message))
  }

  override onJoin(client: MineClient, _options: unknown, auth: SeatAuth): void {
    const doc = this.deps.store.getPlayer(auth.playerId)
    if (!doc) throw new Error(`no doc for player ${auth.playerId}`)
    const spawn = this.arrivalOf(doc.location)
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
        area: MAP_ID.mine,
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
  override onDrop(client: MineClient, code?: number): void {
    this.voice.left(client.sessionId)
    client.userData?.stopNotices()
    if (client.userData?.traveled) return
    // The browser closed or left the page: nobody comes back on this seat, so others stop seeing the miner now.
    if (code === CloseCode.GOING_AWAY) return
    const farmer = this.state.farmers.get(client.sessionId)
    if (farmer) farmer.moving = false
    // Saved now: they may come back on a new seat before this one runs out.
    this.keepPlace(client)
    if (client.userData) void holdSeat(this.deps, this, client, client.userData.auth.playerId, RECONNECT_WINDOW_SECONDS)
  }

  override onReconnect(client: MineClient): void {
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

  override onLeave(client: MineClient): void {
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
  private keepPlace(client: MineClient): void {
    const session = client.userData
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer || !session || session.traveled || this.deps.notices.isConnected(session.auth.playerId)) return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (doc?.location.mapId !== MAP_ID.mine) return
    doc.location = { mapId: MAP_ID.mine, x: farmer.x, y: farmer.y }
    this.deps.store.markPlayerDirty(session.auth.playerId)
  }

  private onMove(client: MineClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer) return
    const result = applyMove(farmer, message, this.map.collision, client.userData!.steps, this.deps.now())
    if (result === 'refused') client.send(FARM_MSG.correct, { x: farmer.x, y: farmer.y } satisfies CorrectMessage)
  }

  private onHit(client: MineClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || !isRecord(message) || !isSeq(message.seq)) return
    // Sent again after a reconnect, or twice: run once.
    if (message.seq <= session.lastSeq) return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (!doc) return
    // Blows come in order: a gap means some were lost, so the client starts again from the doc.
    if (message.seq !== session.lastSeq + 1) {
      this.sendDoc(client, doc)
      return
    }
    if (typeof message.rockId !== 'number' || !Number.isInteger(message.rockId)) {
      this.refuse(client, doc, session.lastSeq, MALFORMED_COMMAND_REFUSAL)
      return
    }
    session.lastSeq = message.seq
    // A blow just after 05:00 lands on the new day's rocks, even before the minute's check drew them.
    this.drawRocks()
    const rock = this.rocks.get(message.rockId)
    if (!rock) {
      this.refuse(client, doc, message.seq, MINE_REFUSAL.noRock)
      return
    }
    const at = { x: farmer.x, y: farmer.y }
    const result = hitMineRock(doc, this.floor, rock, at, this.deps.now(), this.deps.random)
    if (typeof result === 'string') {
      this.refuse(client, doc, message.seq, result)
      return
    }
    this.deps.store.markPlayerDirty(session.auth.playerId)
    client.send(MINE_MSG.hitApplied, {
      seq: message.seq,
      result,
      doc,
      serverTime: this.deps.now(),
    } satisfies MineHitAppliedReply)
  }

  /**
   * One blow on the floor's passage rock (#183): on the same sequence as the rock blows. The blows go to the shared mine
   * doc, so every copy of the floor counts them; the blow that reaches the total opens the stair for everyone.
   */
  private onPassageHit(client: MineClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || !isRecord(message) || !isSeq(message.seq)) return
    if (message.seq <= session.lastSeq) return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (!doc) return
    if (message.seq !== session.lastSeq + 1) {
      this.sendDoc(client, doc)
      return
    }
    session.lastSeq = message.seq
    this.drawRocks()
    const now = this.deps.now()
    const mine = mineDocOf(this.deps.store)
    const spot = this.passage
    const result = spot
      ? hitPassageRock(doc, mine, this.floor, spot, { x: farmer.x, y: farmer.y }, now)
      : MINE_REFUSAL.noRock
    if (typeof result === 'string') {
      this.refuse(client, doc, message.seq, result)
      return
    }
    this.deps.store.markPlayerDirty(session.auth.playerId)
    this.deps.store.markWorldDirty(MINE_DOC_KEY)
    this.passageHitAt.set(session.auth.playerId, now)
    this.showPassage()
    client.send(MINE_MSG.passageHitApplied, {
      seq: message.seq,
      result,
      doc,
      serverTime: now,
    } satisfies MinePassageHitAppliedReply)
  }

  /**
   * Down the open stair (#183): the player stands by it, the doc moves them to the next floor at the foot of its way
   * in, and the client loads that floor (TRAVEL_MSG.traveled). A refused step answers with no map.
   */
  private onDescend(client: MineClient): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || session.traveled) return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (!doc) return
    this.drawRocks()
    const spot = this.passage
    const refused =
      !spot || checkDescend(mineDocOf(this.deps.store), this.floor, spot, { x: farmer.x, y: farmer.y }, this.deps.now())
    if (refused) {
      client.send(TRAVEL_MSG.traveled, { door: MINE_STAIR_DOOR, mapId: null } satisfies TravelReply)
      return
    }
    this.moveToFloor(client, doc, this.floor + 1, MAP_SPAWN.mineFromVillage, MINE_STAIR_DOOR)
  }

  /**
   * A cart ride (#184): the player stands by the floor's cart and asks for one of its stops they already reached; the
   * doc moves them there, beside that floor's cart. A refused ride answers with no map.
   */
  private onCart(client: MineClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || session.traveled || !isRecord(message)) return
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (!doc) return
    const near = isNearPiece(this.map, { x: farmer.x, y: farmer.y }, MINE_CART_PIECE)
    if (!near || checkCartRide(doc, this.floor, message.to)) {
      client.send(TRAVEL_MSG.traveled, { door: MINE_CART_DOOR, mapId: null } satisfies TravelReply)
      return
    }
    this.moveToFloor(client, doc, message.to as number, MAP_SPAWN.mineFromCart, MINE_CART_DOOR)
  }

  /** Moves the player's doc to another floor at that floor's spawn and lets the client go there. */
  private moveToFloor(client: MineClient, doc: PlayerDoc, floor: number, spawn: string, door: string): void {
    const spawns = this.deps.maps.mineFloor(floor).spawns
    const arrival = spawns.get(spawn) ?? spawns.get(MAP_SPAWN.mineFromVillage)!
    reachFloor(doc, floor)
    doc.location = { mapId: MAP_ID.mine, x: arrival.x, y: arrival.y }
    client.userData!.traveled = true
    this.deps.store.markPlayerDirty(client.userData!.auth.playerId)
    client.send(TRAVEL_MSG.traveled, { door, mapId: MAP_ID.mine } satisfies TravelReply)
  }

  /** Draws the floor's rocks for the mine day now, once per day: the same rocks in every copy of the floor. */
  private drawRocks(): void {
    const day = mineDay(this.deps.now())
    if (day === this.rockDay) return
    this.rockDay = day
    this.rocks.clear()
    this.state.rocks.clear()
    for (const rock of drawMineRocks(this.floor, day, this.rockCells)) {
      this.rocks.set(rock.id, rock)
      this.state.rocks.set(String(rock.id), new MineRockState({ ore: rock.ore, x: rock.x, y: rock.y }))
    }
    this.passage = drawPassageSpot(this.floor, day, this.stairCells)
    this.passageHitAt.clear()
    const view = this.state.passage
    view.here = this.passage !== null
    view.x = this.passage?.x ?? 0
    view.y = this.passage?.y ?? 0
    this.showPassage()
  }

  /** The passage rock's blows today (from every copy), whether the stair is open, and who is hitting it here. */
  private showPassage(): void {
    const now = this.deps.now()
    const mine = mineDocOf(this.deps.store)
    const view = this.state.passage
    view.hits = passageHitsToday(mine, this.floor, now)
    view.open = isPassageOpen(mine, this.floor, now)
    for (const [playerId, at] of this.passageHitAt)
      if (now - at > PASSAGE_HITTERS_MS) this.passageHitAt.delete(playerId)
    view.hitters = this.passageHitAt.size
  }

  private onTravel(client: MineClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const reply = answerTravel(this.deps.store, this.deps.maps, this.map, client.userData, farmer, message)
    if (reply) client.send(TRAVEL_MSG.traveled, reply)
  }

  private onTime(client: MineClient, message: unknown): void {
    if (!isRecord(message) || typeof message.clientTime !== 'number') return
    client.send(FARM_MSG.time, { clientTime: message.clientTime, serverTime: this.deps.now() } satisfies TimeReply)
  }

  private sendDoc(client: MineClient, doc: PlayerDoc): void {
    const message: DocMessage = {
      doc,
      serverTime: this.deps.now(),
      answeredSeq: client.userData!.lastSeq,
    }
    client.send(FARM_MSG.doc, message)
  }

  private refuse(client: MineClient, doc: PlayerDoc, seq: number, refusal: string): void {
    client.send(FARM_MSG.refused, { seq, refusal, doc, serverTime: this.deps.now() } satisfies RefusedMessage)
  }

  /** Where the doc left them in the mine, else at the foot of the way in. */
  private arrivalOf(location: Location): { x: number; y: number } {
    if (location.mapId === MAP_ID.mine) return location
    return this.map.spawns.get(MAP_SPAWN.mineFromVillage)!
  }
}

/** Binds the room to the server's store, maps and clock (Colyseus builds rooms with no arguments). */
export function mineRoomWith(deps: MineRoomDeps): new () => MineRoom {
  return class BoundMineRoom extends MineRoom {
    protected readonly deps = deps
  }
}

function isSeq(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value > 0
}
