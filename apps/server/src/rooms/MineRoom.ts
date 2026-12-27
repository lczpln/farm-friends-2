import {
  DEED,
  PASSAGE_ROCK,
  vec2,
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
  TRAVEL_MSG,
  checkCartRide,
  checkDescend,
  crystalOf,
  advanceCauso,
  FORGE_ECHO,
  ForgeRhythm,
  awaitsEcho,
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
  type CollisionGrid,
  type CorrectMessage,
  type GameMap,
  type MineHitAppliedReply,
  type MinePassageHitAppliedReply,
  type MineRock,
  type PassageSpot,
  type PlayerDoc,
  type RefusedMessage,
  type RockCell,
  type TimeReply,
  type Vec2,
  type TravelReply,
} from '@ff2/shared'
import { MINE_DRAW_CHECK_MS, PASSAGE_SYNC_MS } from './constants'
import { MapRoom, type MapRoomDeps, type Place, type SeatClient } from './MapRoom'
import { mineDocOf } from './mineDoc'
import { MineRockState, MineRoomState } from './MineRoomState'
import { answerTravel } from './travel'
import { applyMove, isRecord } from './walking'
import type { WorldMaps } from './worldMaps'
import { openRoomVoice } from '../voice/roomVoice'

export interface MineRoomDeps extends MapRoomDeps {
  maps: WorldMaps
  random: () => number
}

/** What the room is created for: one floor of the mine (1 to 30). */
export interface MineRoomOptions {
  floor: number
}

/**
 * One copy of one floor of A Lavra (#179, docs/design/mine.md). Everyone on the floor sees each other and the same
 * rocks; the blows and the ore are each player's own (each breaks each rock once a day, kept in their doc's `mine`
 * day, so leaving and coming back or another copy of the floor gives no fresh rocks). The server decides: it checks
 * every step against the floor's map and every blow against where the miner stands, their pickaxe, Nível and energy;
 * the energy, XP and ore go to the miner's own doc through the GameStore, and the answer is `mine-hit-applied` or the
 * farm's `refused` with the whole doc. Each band of five floors has its own map (#180); every floor draws its rocks again each mine day
 * (05:00 Brasília) inside the map's rock zones, seeded by the day and the floor, so every copy shows the same (#181).
 */
export abstract class MineRoom extends MapRoom<MineRoomState> {
  protected abstract override readonly deps: MineRoomDeps
  override maxClients = MINE_FLOOR_PLAYERS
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
  private readonly rhythms = new WeakMap<SeatClient, ForgeRhythm>()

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
    this.onMessage(MINE_MSG.ring, (client, message) => this.onRing(client, message))
    this.onMessage(TRAVEL_MSG.travel, (client, message) => this.onTravel(client, message))
    this.onMessage(FARM_MSG.time, (client, message) => this.onTime(client, message))
  }

  /** Where the doc left them on this floor, else at the foot of the way in. */
  protected override arrivalOf({ location: { mapId, x, y } }: PlayerDoc): Place {
    return { area: MAP_ID.mine, ...(mapId === MAP_ID.mine ? { x, y } : this.entranceOf()) }
  }

  protected override collisionOf(): CollisionGrid {
    return this.map.collision
  }

  protected override entranceOf(): Vec2 {
    return this.map.spawns.get(MAP_SPAWN.mineFromMouth)!
  }

  private onMove(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer) return
    const result = applyMove(farmer, message, this.collisionOf(), client.userData!.steps, this.deps.now())
    if (result === 'refused') client.send(FARM_MSG.correct, { x: farmer.x, y: farmer.y } satisfies CorrectMessage)
  }

  private onHit(client: SeatClient, message: unknown): void {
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
    this.showDeed(client, { action: DEED.mine, at: vec2(rock.x, rock.y), pieceId: rock.id, isLast: result.broken })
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
  private onPassageHit(client: SeatClient, message: unknown): void {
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
    const pieceId = PASSAGE_ROCK.deedId
    this.showDeed(client, { action: DEED.mine, at: vec2(spot!.x, spot!.y), pieceId, isLast: result.opened })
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
  private onDescend(client: SeatClient): void {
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
    this.moveToFloor(client, doc, this.floor + 1, MAP_SPAWN.mineFromMouth, MINE_STAIR_DOOR)
  }

  /**
   * A cart ride (#184): the player stands by the floor's cart and asks for one of its stops they already reached; the
   * doc moves them there, beside that floor's cart. A refused ride answers with no map.
   */
  private onCart(client: SeatClient, message: unknown): void {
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

  /** A crystal of the wall rung by a tap, from anywhere on the floor: only a sound and a glint, so no doc changes. */
  private onRing(client: SeatClient, message: unknown): void {
    if (!isRecord(message)) return
    const crystal = this.map.pieces.find(({ id }) => id === message.pieceId)
    const kind = crystal && crystalOf(crystal)
    if (!crystal || !kind) return
    this.showDeed(client, { action: DEED.ringCrystal, at: crystal.position, pieceId: crystal.id })
    const doc = this.deps.store.getPlayer(client.userData!.auth.playerId)
    if (!doc || !awaitsEcho(doc.story.seen)) return
    const rhythm = this.rhythms.get(client) ?? new ForgeRhythm()
    this.rhythms.set(client, rhythm)
    if (!rhythm.tap(kind.isTall)) return
    if (!advanceCauso(doc, 'cida', FORGE_ECHO.answered)) return
    this.deps.store.markPlayerDirty(doc.id)
    client.send(MINE_MSG.echo, { pieceId: crystal.id })
  }

  /** Moves the player's doc to another floor at that floor's spawn and lets the client go there. */
  private moveToFloor(client: SeatClient, doc: PlayerDoc, floor: number, spawn: string, door: string): void {
    const spawns = this.deps.maps.mineFloor(floor).spawns
    const arrival = spawns.get(spawn) ?? spawns.get(MAP_SPAWN.mineFromMouth)!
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
      const { ore, size, x, y } = rock
      this.state.rocks.set(String(rock.id), new MineRockState({ ore, size, x, y }))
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

  private onTravel(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const reply = answerTravel(this.deps.store, this.deps.maps, this.map, client.userData, farmer, message)
    if (reply) client.send(TRAVEL_MSG.traveled, reply)
  }

  private onTime(client: SeatClient, message: unknown): void {
    if (!isRecord(message) || typeof message.clientTime !== 'number') return
    client.send(FARM_MSG.time, { clientTime: message.clientTime, serverTime: this.deps.now() } satisfies TimeReply)
  }

  private refuse(client: SeatClient, doc: PlayerDoc, seq: number, refusal: string): void {
    client.send(FARM_MSG.refused, { seq, refusal, doc, serverTime: this.deps.now() } satisfies RefusedMessage)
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
