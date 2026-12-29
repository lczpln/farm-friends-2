import { schema, t } from '@colyseus/schema'
import {
  addReputation,
  cellDeed,
  DEED,
  REPUTATION_POINTS,
  FARM_MSG,
  HORSE_REFUSAL,
  MAP_ID,
  MAP_SPAWN,
  MORRO_POINT,
  FOREST_MSG,
  advanceCauso,
  FOREST_RAIN_SKETCH,
  FOREST_VISITOR_SEEN,
  rainSketchUnlocked,
  visitorFaceInView,
  visitorNight,
  tileToWorld,
  vec2,
  isBigTreeFrame,
  FOREST_DOC_KEY,
  FOREST_TALLY,
  isTreeFrame,
  isTreeSeedId,
  TRAVEL_MSG,
  type CollisionGrid,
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
import { HorseState } from './HorseState'
import { MapRoom, type Place, type SeatClient } from './MapRoom'
import { SkyFeed } from './skyFeed'
import { answerTravel } from './travel'
import { isRecord } from './walking'
import { openRoomVoice } from '../voice/roomVoice'

type ForestRoomDeps = Pick<FarmRoomDeps, 'store' | 'maps' | 'now' | 'random' | 'notices' | 'weather'>
const ForestRoot = schema({ stage: t.string(), hits: t.uint8(), u: t.float32(), v: t.float32() }, 'ForestRoot')
type SeatData = NonNullable<SeatClient['userData']>
type Worker = { doc: PlayerDoc; session: SeatData }
const ForestRoomState = schema(
  {
    farmers: t.map(FarmerState),
    horses: t.map(HorseState),
    trees: t.map(ForestRoot),
    visitorTree: t.uint32(),
    visitorHidden: t.boolean(),
  },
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
    this.watchSky(this.sky, () => this.sky.tick((type, message) => this.broadcast(type, message)))
    this.voice = openRoomVoice(this, this.state.farmers, this.deps)
    this.openHorses(MAP_ID.morro, this.state.horses)
    this.onMessage(FARM_MSG.move, (client, message) => this.onMove(client, message))
    this.onMessage(FOREST_MSG.work, (client, message) => this.work(client, message))
    this.onMessage(FOREST_MSG.plant, (client, message) => this.plant(client, message))
    this.onMessage(TRAVEL_MSG.travel, (client, message) => this.onTravel(client, message))
    this.onMessage(FARM_MSG.time, (client, message) => this.onTime(client, message))
    this.onMessage(FOREST_MSG.readRanking, (client) => this.onReadRanking(client))
    this.onMessage(FOREST_MSG.sawVisitor, (client, message) => this.sawVisitor(client, message))
    this.onMessage(FOREST_MSG.finishSketch, (client) => this.finishSketch(client))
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
    this.takeStep(client, farmer, message)
    if (this.state.visitorTree) this.updateVisitor()
  }

  private work(client: SeatClient, message: unknown) {
    const worker = this.workerOf(client, message)
    if (!worker) return
    const { doc, farmer, seq } = worker
    const { pieceId, stage } = message as Record<string, unknown>
    if (typeof pieceId !== 'number' || !Number.isSafeInteger(pieceId) || typeof stage !== 'string') return
    worker.session.lastSeq = seq
    const now = this.deps.now()
    const result = farmer.riding ? HORSE_REFUSAL.onHorse : this.hill.work(doc, farmer, { seq, pieceId, stage }, now)
    if (typeof result !== 'string') {
      if (result.felled) this.broughtDown(worker, result.stage)
      this.worked(client, worker, { pieceId, cut: result })
    }
    client.send(FOREST_MSG.result, { seq, refusal: typeof result === 'string' ? result : null } satisfies ForestResult)
  }

  private plant(client: SeatClient, message: unknown) {
    const worker = this.workerOf(client, message)
    if (!worker) return
    const { doc, farmer, seq } = worker
    const { u, v, seedId } = message as Record<string, unknown>
    if (!Number.isSafeInteger(u) || !Number.isSafeInteger(v) || !isTreeSeedId(seedId)) return
    worker.session.lastSeq = seq
    const place = { u: u as number, v: v as number, seedId }
    const result = farmer.riding ? HORSE_REFUSAL.onHorse : this.hill.plant(doc, farmer, place, this.deps.now())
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

  /** The last blow: a tree goes on the sign, a stump only costs its points (the sign counts each tree once). */
  private broughtDown(worker: Worker, stage: string): void {
    if (isTreeFrame(stage)) this.tally(worker, FOREST_TALLY.felled)
    else addReputation(worker.doc, REPUTATION_POINTS.forestStumpPulled, this.deps.now())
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

  private reader(client: SeatClient): PlayerDoc | undefined {
    const session = client.userData
    const farmer = this.state.farmers.get(client.sessionId)
    if (!session || session.traveled || session.waiting || session.replaced || farmer?.area !== MAP_ID.morro) return
    if (farmer.playerId !== session.auth.playerId) return
    const doc = this.deps.store.getPlayer(farmer.playerId)
    return doc?.location.mapId === MAP_ID.morro ? doc : undefined
  }

  /** The camera can pan away from its farmer. Check its reported view against the actual live encounter. */
  private sawVisitor(client: SeatClient, message: unknown): void {
    const doc = this.reader(client)
    const { visitorTree: tree, visitorHidden, farmers } = this.state
    if (!doc || rainSketchUnlocked(doc.story.seen) || !tree || visitorHidden) return
    if (!isRecord(message) || message.tree !== tree || !isRecord(message.view)) return
    const visit = this.hill.doc.visitor
    const stage = this.hill.doc.trees[tree]?.stage
    if (visit?.tree !== tree || visit.night !== visitorNight(this.deps.now()) || !stage || !isBigTreeFrame(stage))
      return
    const spot = this.hill.spots.get(tree)
    if (!spot || visitorHides(spot.position, farmers.values(), false)) return
    const { left, top, right, bottom } = message.view
    if (typeof left !== 'number' || typeof top !== 'number' || typeof right !== 'number' || typeof bottom !== 'number')
      return
    if (![left, top, right, bottom].every(Number.isFinite)) return
    const foot = tileToWorld(spot.position.x, spot.position.y, vec2())
    if (!visitorFaceInView(tree, foot.x, foot.y, { left, top, right, bottom })) return
    this.remember(client, doc, FOREST_VISITOR_SEEN)
  }

  private finishSketch(client: SeatClient): void {
    const doc = this.reader(client)
    if (doc) this.remember(client, doc, FOREST_RAIN_SKETCH)
  }

  /** Personal story only. No reward, tree, weather change or ranking event. */
  private remember(
    client: SeatClient,
    doc: PlayerDoc,
    beat: typeof FOREST_RAIN_SKETCH | typeof FOREST_VISITOR_SEEN,
  ): void {
    if (!advanceCauso(doc, 'bilu', beat)) return
    this.deps.store.markPlayerDirty(doc.id)
    this.sendDoc(client, doc)
  }

  private onTravel(client: SeatClient, message: unknown): void {
    const farmer = this.state.farmers.get(client.sessionId)
    const reply = answerTravel(this.deps.store, this.deps.maps, this.hill.map, client.userData, farmer, message)
    this.answerDoor(client, reply)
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
