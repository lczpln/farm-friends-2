import { schema, t } from '@colyseus/schema'
import {
  addReputation,
  REPUTATION_POINTS,
  FARM_MSG,
  MAP_ID,
  MAP_SPAWN,
  MORRO_POINT,
  FOREST_MSG,
  FOREST_TALLY,
  isTreeFrame,
  TRAVEL_MSG,
  type CollisionGrid,
  type CorrectMessage,
  type PlayerDoc,
  type TimeReply,
  type Vec2,
  type ForestEffect,
  type ForestResult,
  type ForestRankingReply,
} from '@ff2/shared'
import { forestOf, type ForestHill } from './ForestHill'
import { forestRankingFor, tallyTree } from './forestRanking'
import type { FarmRoomDeps } from './FarmRoom'
import { FarmerState } from './FarmRoomState'
import { MapRoom, type Place, type SeatClient } from './MapRoom'
import { SKY_CHECK_MS, SkyFeed } from './skyFeed'
import { answerTravel } from './travel'
import { applyMove, isRecord } from './walking'
import { openRoomVoice } from '../voice/roomVoice'

type ForestRoomDeps = Pick<FarmRoomDeps, 'store' | 'maps' | 'now' | 'random' | 'notices' | 'forestPool' | 'weather'>
const ForestRoot = schema({ stage: t.string(), hits: t.uint8() }, 'ForestRoot')
const ForestRoomState = schema({ farmers: t.map(FarmerState), trees: t.map(ForestRoot) }, 'ForestRoom')

/** One room for the hill. Only the server rolls drops and only the worker receives them. */
export abstract class ForestRoom extends MapRoom<InstanceType<typeof ForestRoomState>> {
  protected abstract override readonly deps: ForestRoomDeps
  override state = new ForestRoomState()
  private hill!: ForestHill
  /** The sky over the hill, told to everyone on it. */
  private sky!: SkyFeed

  override onCreate(): void {
    this.hill = forestOf(this.deps)
    this.sync()
    this.clock.setInterval(() => this.sync(), 1000)
    this.sky = new SkyFeed(this.deps.weather, MORRO_POINT)
    this.clock.setInterval(() => this.sky.tick((type, message) => this.broadcast(type, message)), SKY_CHECK_MS)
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
  protected override arrivalOf({ location: { mapId, x, y } }: PlayerDoc): Place {
    if (mapId !== MAP_ID.morro) throw new Error('Not in the forest')
    return { area: mapId, x, y }
  }

  protected override collisionOf(): CollisionGrid {
    return this.hill.map.collision
  }

  protected override entranceOf(): Vec2 {
    return this.hill.map.spawns.get(MAP_SPAWN.morroFromVillage)!
  }

  /** The sky comes with the doc. */
  protected override sendDoc(client: SeatClient, doc: PlayerDoc): void {
    super.sendDoc(client, doc)
    this.sky.join(client)
  }

  private onMove(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer) return
    const result = applyMove(farmer, message, this.collisionOf(), client.userData!.steps, this.deps.now())
    if (result === 'refused') client.send(FARM_MSG.correct, { x: farmer.x, y: farmer.y } satisfies CorrectMessage)
  }

  private work(client: SeatClient, message: unknown) {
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
  private onReadRanking(client: SeatClient): void {
    const session = client.userData
    if (!session) return
    const now = this.deps.now()
    const pool = this.deps.forestPool?.() ?? this.hill.treesStandingOnHill(now)
    client.send(
      FOREST_MSG.ranking,
      forestRankingFor(this.deps.store, session.auth.playerId, pool) satisfies ForestRankingReply,
    )
  }

  private onTravel(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const reply = answerTravel(this.deps.store, this.deps.maps, this.hill.map, client.userData, farmer, message)
    if (reply) client.send(TRAVEL_MSG.traveled, reply)
  }

  private onTime(client: SeatClient, message: unknown): void {
    if (!isRecord(message) || typeof message.clientTime !== 'number') return
    client.send(FARM_MSG.time, { clientTime: message.clientTime, serverTime: this.deps.now() } satisfies TimeReply)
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
