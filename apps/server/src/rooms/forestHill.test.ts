import { createServer } from 'node:http'
import { Client, type Room } from '@colyseus/sdk'
import {
  DAY_MS,
  countOf,
  FOREST_MSG,
  FOREST_TAKEN,
  FARM_MSG,
  FARM_REFUSAL,
  MORRO_POINT,
  seededRandom,
  MAP_ID,
  TREE_SEED,
  TREE_STUMP_REGROW_MS,
  WILD_FRAME,
  wildSheetOf,
  ROOMS_WS_PATH,
  type ForestResult,
  type ForestRankingReply,
  type SkyMessage,
  type WorldPoint,
} from '@ff2/shared'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { GameStore, type StoreSnapshot, type StorePersistence } from '../store/GameStore'
import { FIXED_NOW as now, samplePlayerDoc } from '../testing/fixtures'
import { PlayerNotices } from '../social/PlayerNotices'
import { ForestHill } from './ForestHill'
import { forestRankingOf } from './forestRanking'
import { attachGameRooms } from './attachGameRooms'
import { loadFarmWorlds, type FarmWorlds } from './farmWorld'
import { loadTrailMapBuilder } from './trailMaps'
import { loadWorldMaps, type WorldMaps } from './worldMaps'

const CALM_SKY = { cloud: 0, temperature: 20, humidity: 0.5, windV: 0, fog: 0, storm: 0, dew: 0, frost: 0 }
let maps: WorldMaps
let worlds: FarmWorlds
beforeAll(async () => {
  worlds = await loadFarmWorlds()
  maps = await loadWorldMaps(worlds.plain.map)
})
const build = (store: GameStore, roll = () => 0.99) => new ForestHill(store, maps.morro, maps.morroGround, now, roll)
function memory() {
  const snapshot: StoreSnapshot = { players: [], worldDocs: {} }
  const persistence: StorePersistence = {
    loadAll: async () => structuredClone(snapshot),
    save: async (changes) => {
      Object.assign(snapshot.worldDocs, structuredClone(changes.worldDocs))
      snapshot.players = structuredClone(changes.players)
    },
  }
  return persistence
}
describe('Morro de todos (#320)', () => {
  it.each([1, 2, 3])('birds restore a bare hill offline within four weeks, seed %i', (seed) => {
    const hill = build(new GameStore(memory()), seededRandom(seed))
    const roots = Object.values(hill.doc.trees)
    expect(roots).toHaveLength(200)
    expect(roots.filter((t) => t.stage === WILD_FRAME.smallTree)).toHaveLength(140)
    for (const tree of roots) tree.stage = null
    const count = hill.treesStandingOnHill(now + 28 * DAY_MS)
    expect(count).toBeGreaterThanOrEqual(80)
    expect(count).toBeLessThanOrEqual(200)
  })
  it('only free spots receive a seed, including on days missed while offline', () => {
    const hill = build(new GameStore(memory()), () => 0)
    const [free, seed, stump] = Object.values(hill.doc.trees)
    free!.stage = null
    seed!.stage = WILD_FRAME.seedHole
    seed!.regrowAt = now + 8 * DAY_MS
    stump!.stage = WILD_FRAME.stump
    stump!.regrowAt = now + 5 * DAY_MS
    expect(hill.treesStandingOnHill(now)).toBe(198)
    expect(hill.treesStandingOnHill(now + DAY_MS)).toBe(199)
    expect(free!.stage).toBe(WILD_FRAME.seedHole)
    expect(seed!.stage).toBe(WILD_FRAME.seedSapling)
    expect(stump!.stage).toBe(WILD_FRAME.stump)
    expect(hill.treesStandingOnHill(now + 5 * DAY_MS)).toBe(200)
    expect(hill.treesStandingOnHill(now + 9 * DAY_MS)).toBe(200)
    expect(free!.stage).toBe(WILD_FRAME.smallTree)
  })
  it('checks distance, axe tier and seed, spends only on the vacant root and never edits the farm trees', () => {
    const doc = samplePlayerDoc('Lua')
    const original = structuredClone(doc.wilds)
    const hill = build(new GameStore(memory()), () => 0)
    const spot = [...hill.spots.all()].find((s) => s.frame !== WILD_FRAME.smallTree)!
    const tree = hill.doc.trees[spot.id]!
    const chop = (at = spot.position) => hill.work(doc, at, { pieceId: spot.id, seq: 1, stage: tree.stage }, now)
    expect(typeof chop({ x: 0, y: 0 })).toBe('string')
    expect(chop()).toBe(FARM_REFUSAL.toolTooWeak)
    doc.tools.tiers.machado = 1
    const plant = (pieceId: number) => hill.work(doc, spot.position, { pieceId, seq: 2, stage: null }, now)
    expect(typeof plant(999999)).toBe('string')
    expect(plant(spot.id)).toBe(FOREST_TAKEN)
    for (let i = 0; i < wildSheetOf(spot.frame)!.hits; i++) expect(typeof chop()).toBe('object')
    expect(hill.treesStandingOnHill(now)).toBe(199)
    for (let i = 0; i < wildSheetOf(WILD_FRAME.stump)!.hits; i++) expect(typeof chop()).toBe('object')
    expect(tree.stage).toBeNull()
    expect(countOf(doc.inventory, TREE_SEED.id)).toBe(1)
    expect(plant(spot.id)).toBeNull()
    expect(countOf(doc.inventory, TREE_SEED.id)).toBe(0)
    expect(hill.treesStandingOnHill(now)).toBe(200)
    expect(plant(spot.id)).toBe(FOREST_TAKEN)
    hill.advance(now + DAY_MS)
    expect(tree.stage).toBe(WILD_FRAME.seedSapling)
    hill.advance(now + 8 * DAY_MS)
    expect(tree.stage).toBe(WILD_FRAME.smallTree)
    expect(doc.wilds).toEqual(original)
  })
  it("gives its stumps everyone's time, whatever the pace of the farm of who felled the tree (#361)", () => {
    const hill = build(new GameStore(memory()))
    const doc = samplePlayerDoc('Lua')
    doc.farm.biome = 'mata'
    const spot = [...hill.spots.all()].find((s) => s.frame === WILD_FRAME.smallTree)!
    const tree = hill.doc.trees[spot.id]!
    for (let seq = 1; seq <= wildSheetOf(spot.frame)!.hits; seq++) {
      hill.work(doc, spot.position, { pieceId: spot.id, seq, stage: spot.frame }, now)
    }
    expect(tree.stage).toBe(WILD_FRAME.stump)
    hill.advance(now + TREE_STUMP_REGROW_MS - 1)
    expect(tree.stage).toBe(WILD_FRAME.stumpSapling)
    hill.advance(now + TREE_STUMP_REGROW_MS)
    expect(tree.stage).toBe(WILD_FRAME.smallTree)
  })
  it('two real seats see the same stump, the losing swing costs nothing, and the tree returns after restart', async () => {
    const persistence = memory()
    const store = new GameStore(persistence)
    await store.hydrate()
    const hill = build(store)
    const spot = [...hill.spots.all()].find((s) => s.frame === WILD_FRAME.smallTree)!
    const docs = ['Lu', 'Ana'].map((id) => {
      const doc = samplePlayerDoc(id)
      doc.location = { mapId: MAP_ID.morro, x: spot.position.x - 0.9, y: spot.position.y }
      store.addPlayer(doc)
      return doc
    })
    const server = createServer()
    // The sky as the world has it at each point: told apart here by the point's own coordinates.
    const skyAt = ({ x, y }: WorldPoint) => ({ ...CALM_SKY, rainMm: x, windU: y })
    const skies: SkyMessage[] = []
    const rooms = await attachGameRooms(server, {
      weather: { hour: 7, skyAt, rainChanceAt: () => undefined, hours: async () => [], recentHours: () => [] },
      maps,
      worlds,
      store,
      now: () => now,
      random: () => 0.7,
      notices: new PlayerNotices(),
      friends: { nameOf: async () => null, areFriends: async () => false },
      buildTrailMap: await loadTrailMapBuilder(),
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    try {
      const address = server.address()
      if (!address || typeof address === 'string') throw new Error('No test port')
      const connect = async (playerId: string) => {
        const seat = await rooms.seatInForest({ playerId, name: playerId })
        const client = new Client('http://127.0.0.1:' + address.port + ROOMS_WS_PATH)
        const room = await client.consumeSeatReservation(seat)
        room.onMessage('*', () => {})
        room.onMessage(FARM_MSG.sky, (message: SkyMessage) => skies.push(message))
        return room
      }
      const [a, b] = await Promise.all([connect('Lu'), connect('Ana')])
      expect(a.roomId).toBe(b.roomId)
      // Everyone on the hill is told the world's sky at the hill's own point.
      await vi.waitFor(() => expect(skies.length).toBeGreaterThanOrEqual(2))
      for (const told of skies) expect(told).toEqual({ hour: 7, sky: skyAt(MORRO_POINT) })
      const swing = (room: Room, seq: number) =>
        new Promise<ForestResult>((resolve) => {
          const off = room.onMessage(FOREST_MSG.result, (reply: ForestResult) => {
            off()
            resolve(reply)
          })
          room.send(FOREST_MSG.work, { pieceId: spot.id, stage: spot.frame, seq })
        })
      for (let i = 1; i <= wildSheetOf(spot.frame)!.hits; i++) expect((await swing(a, i)).refusal).toBeNull()
      await vi.waitFor(() =>
        expect((b.state as { trees: Map<string, { stage: string }> }).trees.get(String(spot.id))?.stage).toBe(
          WILD_FRAME.stump,
        ),
      )
      expect(docs.map((doc) => doc.reputation)).toEqual([-1, 0])
      const energy = docs[1]!.energy.current
      expect((await swing(b, 1)).refusal).toBe(FOREST_TAKEN)
      expect(docs[1]!.energy.current).toBe(energy)
      expect(countOf(docs[0]!.inventory, 'lenha')).toBeGreaterThan(0)
      // The forest sign (#321): the feller is listed with their farm, the player who did nothing is not.
      const ranking = await new Promise<ForestRankingReply>((resolve) => {
        b.onMessage(FOREST_MSG.ranking, resolve)
        b.send(FOREST_MSG.readRanking, {})
      })
      expect(ranking.felled.rows.map((r) => [r.place, r.name, r.farm, r.count, r.own])).toEqual([
        [1, 'Lu', docs[0]!.farm.name, 1, false],
      ])
      expect(ranking.planted.rows).toEqual([])
      expect(ranking.standing).toBe(199)
      await Promise.all([a.leave(), b.leave()])
    } finally {
      await rooms.close()
      server.close()
    }
    await store.flush()
    const restarted = new GameStore(persistence)
    await restarted.hydrate()
    const next = build(restarted)
    expect(next.treesStandingOnHill(now + 3 * DAY_MS)).toBe(199)
    expect(next.doc.trees[spot.id]!.stage).toBe(WILD_FRAME.stumpSapling)
    expect(forestRankingOf(restarted).players['Lu']?.felled).toBe(1)
    expect(next.treesStandingOnHill(now + 5 * DAY_MS)).toBe(200)
  })
})
