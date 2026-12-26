import { schema, t } from '@colyseus/schema'
import {
  addReputation,
  cellDeed,
  DEED,
  REPUTATION_POINTS,
  FARM_MSG,
  MAP_ID,
  MAP_SPAWN,
  MORRO_POINT,
  FOREST_MSG,
  FOREST_DOC_KEY,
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
  type ForestTally,
} from '@ff2/shared'
import { forestOf, type ForestHill } from './ForestHill'
import { visitorHides, visitorTree } from './forestVisitor'
import { forestRankingFor, tallyTree } from './forestRanking'
import type { FarmRoomDeps } from './FarmRoom'
import { FarmerState } from './FarmRoomState'
import { MapRoom, type Place, type SeatClient } from './MapRoom'
import { SKY_CHECK_MS, SkyFeed } from './skyFeed'
import { answerTravel } from './travel'
import { applyMove, isRecord } from './walking'
import { openRoomVoice } from '../voice/roomVoice'

type ForestRoomDeps = Pick<FarmRoomDeps, 'store' | 'maps' | 'now' | 'random' | 'notices' | 'weather'>
const ForestRoot = schema({ stage: t.string(), hits: t.uint8(), u: t.float32(), v: t.float32() }, 'ForestRoot')
type SeatData = NonNullable<SeatClient['userData']>
type Worker = { doc: PlayerDoc; session: SeatData }
const ForestRoomState = schema(
  { farmers: t.map(FarmerState), trees: t.map(ForestRoot), visitorTree: t.uint32(), visitorHidden: t.boolean() },
  'ForestRoom',
)

/** A root's `u`, `v` say where a tree planted off the map's own places stands. */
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
    this.onMessage(FOREST_MSG.plant, (client, message) => this.plant(client, message))
    this.onMessage(TRAVEL_MSG.travel, (client, message) => this.onTravel(client, message))
    this.onMessage(FARM_MSG.time, (client, message) => this.onTime(client, message))
    this.onMessage(FOREST_MSG.readRanking, (client) => this.onReadRanking(client))
  }
  private sync() {
    const now = this.deps.now()
    this.hill.advance(now)
    this.state.visitorTree = visitorTree(this.hill.doc, now, () => this.deps.store.markWorldDirty(FOREST_DOC_KEY))
    this.updateVisitor()
    const { trees, planted } = this.hill.doc
    this.state.trees.forEach((_, key) => {
      if (!trees[key] && !planted[key]) this.state.trees.delete(key)
    })
    for (const [key, tree] of [...Object.entries(trees), ...Object.entries(planted)]) {
      let root = this.state.trees.get(key)
      if (!root) {
        root = new ForestRoot()
        const place = planted[key]
        if (place) Object.assign(root, { u: place.u, v: place.v })
        this.state.trees.set(key, root)
      }
      root.stage = tree.stage ?? ''
      root.hits = tree.hits
    }
  }
  /** Share the hysteresis as well as the tree, even with someone entering while others are watching. */
  private updateVisitor(): void {
    const { visitorTree, farmers, visitorHidden } = this.state
    const spot = visitorTree && this.hill.spots.get(visitorTree)
    this.state.visitorHidden = !!spot && visitorHides(spot.position, farmers.values(), visitorHidden)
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
    this.updateVisitor()
    super.sendDoc(client, doc)
    this.sky.join(client)
  }

  private onMove(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    if (!farmer) return
    const result = applyMove(farmer, message, this.collisionOf(), client.userData!.steps, this.deps.now())
    if (this.state.visitorTree) this.updateVisitor()
    if (result === 'refused') client.send(FARM_MSG.correct, { x: farmer.x, y: farmer.y } satisfies CorrectMessage)
  }

  private work(client: SeatClient, message: unknown) {
    const worker = this.workerOf(client, message)
    if (!worker) return
    const { doc, farmer, seq } = worker
    const { pieceId, stage } = message as Record<string, unknown>
    if (typeof pieceId !== 'number' || !Number.isSafeInteger(pieceId) || typeof stage !== 'string') return
    worker.session.lastSeq = seq
    const result = this.hill.work(doc, farmer, { seq, pieceId, stage }, this.deps.now())
    if (typeof result !== 'string') {
      if (result.felled && isTreeFrame(result.stage)) this.tally(worker, FOREST_TALLY.felled)
      this.worked(client, worker, { pieceId, cut: result })
    }
    client.send(FOREST_MSG.result, { seq, refusal: typeof result === 'string' ? result : null } satisfies ForestResult)
  }

  private plant(client: SeatClient, message: unknown) {
    const worker = this.workerOf(client, message)
    if (!worker) return
    const { doc, farmer, seq } = worker
    const { u, v } = message as Record<string, unknown>
    if (!Number.isSafeInteger(u) || !Number.isSafeInteger(v)) return
    worker.session.lastSeq = seq
    const result = this.hill.plant(doc, farmer, { u: u as number, v: v as number }, this.deps.now())
    if (typeof result !== 'string') {
      this.tally(worker, FOREST_TALLY.planted)
      const cell = { u: u as number, v: v as number }
      this.showDeed(client, cellDeed(DEED.plantTree, [cell], result))
      this.worked(client, worker, { pieceId: result })
    }
    client.send(FOREST_MSG.result, { seq, refusal: typeof result === 'string' ? result : null } satisfies ForestResult)
  }

  /** Who sent a request that counts: on the hill, not on the way out, with a request not taken yet. */
  private workerOf(client: SeatClient, message: unknown) {
    const farmer = this.state.farmers.get(client.sessionId)
    const session = client.userData
    if (!farmer || !session || session.traveled || !isRecord(message)) return undefined
    const { seq } = message
    if (!isSeq(seq) || seq <= session.lastSeq) return undefined
    const doc = this.deps.store.getPlayer(session.auth.playerId)
    if (!doc || doc.location.mapId !== MAP_ID.morro) return undefined
    return { farmer, session, doc, seq }
  }

  private tally({ doc, session: { auth } }: Worker, tally: ForestTally): void {
    const points = tally === FOREST_TALLY.planted ? 'forestPlanted' : 'forestFelled'
    addReputation(doc, REPUTATION_POINTS[points], this.deps.now())
    tallyTree(this.deps.store, { playerId: auth.playerId, name: auth.name }, tally, this.deps.now())
  }

  /** The hill and the player's doc changed: everyone sees it. */
  private worked(client: SeatClient, { doc, session }: Worker, effect: Omit<ForestEffect, 'playerId'>): void {
    const { playerId } = session.auth
    this.deps.store.markPlayerDirty(playerId)
    this.sync()
    this.broadcast(FOREST_MSG.done, { playerId, ...effect } satisfies ForestEffect)
    this.sendDoc(client, doc)
  }

  /** The forest sign (#321): read from anywhere on the hill, it never changes while the sheet is open. */
  private onReadRanking(client: SeatClient): void {
    const session = client.userData
    if (!session) return
    const standing = this.hill.treesStandingOnHill(this.deps.now())
    client.send(
      FOREST_MSG.ranking,
      forestRankingFor(this.deps.store, session.auth.playerId, standing) satisfies ForestRankingReply,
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
