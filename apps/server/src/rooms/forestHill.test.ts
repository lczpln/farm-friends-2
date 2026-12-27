import { createServer } from 'node:http'
import { Client, type Room } from '@colyseus/sdk'
import {
  addItem,
  DAY_MS,
  GROUND_TERRAIN,
  GROWN_WILD_FIRST_ID,
  upgradeForestDoc,
  countOf,
  findPath,
  FOREST_MSG,
  FOREST_RAIN_SKETCH,
  FOREST_VISITOR_SEEN,
  rainSketchUnlocked,
  tileToWorld,
  vec2,
  visitorNight,
  FOREST_TAKEN,
  FARM_MSG,
  FARM_REFUSAL,
  MORRO_POINT,
  seededRandom,
  MAP_ID,
  MAP_SPAWN,
  TREE_PLANT_ENERGY,
  BIG_TREE_SEED,
  PINE_SEED,
  TREE_SEED,
  TREE_SEED_GROWTH,
  type TreeSeedId,
  stumpRegrowMs,
  WILD_FRAME,
  blowsToCut,
  wildSheetOf,
  ROOMS_WS_PATH,
  type ForestResult,
  type ForestRankingReply,
  type SkyMessage,
  type WildSpot,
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
    seed!.regrowAt = now + TREE_SEED_GROWTH[TREE_SEED.id].growMs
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
  it('birds bring a big tree back where the map has one, also where a small one took its place (Lucas 2026-12-27)', () => {
    const hill = build(new GameStore(memory()), () => 0)
    const roots = [...hill.spots.all()]
    const big = roots.find((s) => s.frame === 'pinheiro')!
    const small = roots.find((s) => s.frame === WILD_FRAME.smallTree)!
    hill.doc.trees[big.id] = { stage: null, tree: WILD_FRAME.smallTree, hits: 0, regrowAt: null }
    hill.doc.trees[small.id]!.stage = null
    // Sown at the next midnight, so within a day of the longest growth.
    hill.advance(now + DAY_MS + TREE_SEED_GROWTH[BIG_TREE_SEED.id].growMs)
    expect(hill.doc.trees[big.id]!.stage).toBe('pinheiro')
    expect(hill.doc.trees[small.id]!.stage).toBe(WILD_FRAME.smallTree)
  })
  it('gives the common seed for the stump of a small tree planted where the map has a big one', () => {
    const hill = build(new GameStore(memory()), () => 0)
    const doc = samplePlayerDoc('Lua')
    const spot = [...hill.spots.all()].find((s) => s.frame === 'pinheiro')!
    hill.doc.trees[spot.id] = {
      stage: WILD_FRAME.stump,
      tree: WILD_FRAME.smallTree,
      hits: 0,
      regrowAt: now + stumpRegrowMs(WILD_FRAME.smallTree),
    }
    for (let seq = 1; seq <= wildSheetOf(WILD_FRAME.stump)!.hits; seq++)
      hill.work(doc, spot.position, { pieceId: spot.id, seq, stage: WILD_FRAME.stump }, now)
    expect(countOf(doc.inventory, TREE_SEED.id)).toBe(1)
    expect(countOf(doc.inventory, PINE_SEED.id)).toBe(0)
  })
  it('grows the tree of the seed a player plants, whatever big tree the map had in that place', () => {
    const hill = build(new GameStore(memory()), () => 0)
    const doc = samplePlayerDoc('Lua')
    const roots = [...hill.spots.all()]
    const sow = (frame: string, seedId: TreeSeedId) => {
      const spot = roots.find((s) => s.frame === frame)!
      hill.doc.trees[spot.id]!.stage = null
      addItem(doc.inventory, seedId, 1)
      expect(hill.plant(doc, spot.position, { u: spot.u, v: spot.v, seedId }, now)).toBe(spot.id)
      return hill.doc.trees[spot.id]!.tree
    }
    expect(sow(WILD_FRAME.pine, BIG_TREE_SEED.id)).toBe(WILD_FRAME.bigTree)
    expect(sow('arvore_alta', PINE_SEED.id)).toBe(WILD_FRAME.pine)
    // A seed of the kind that stood there brings that very shape back.
    expect(sow('arvore_larga', BIG_TREE_SEED.id)).toBe('arvore_larga')
  })
  it('checks distance, axe tier and seed, spends only on the vacant root and never edits the farm trees', () => {
    const doc = samplePlayerDoc('Lua')
    const original = structuredClone(doc.wilds)
    const hill = build(new GameStore(memory()), () => 0)
    const spot = [...hill.spots.all()].find((s) => s.frame === WILD_FRAME.pine)!
    const tree = hill.doc.trees[spot.id]!
    const chop = (at = spot.position) => hill.work(doc, at, { pieceId: spot.id, seq: 1, stage: tree.stage! }, now)
    expect(typeof chop({ x: 0, y: 0 })).toBe('string')
    expect(chop()).toBe(FARM_REFUSAL.toolTooWeak)
    doc.tools.tiers.machado = 1
    let seedId: TreeSeedId = TREE_SEED.id
    const plant = () => hill.plant(doc, spot.position, { u: spot.u, v: spot.v, seedId }, now)
    expect(plant()).toBe(FARM_REFUSAL.noSeed)
    for (let i = 0; i < wildSheetOf(spot.frame)!.hits; i++) expect(typeof chop()).toBe('object')
    expect(hill.treesStandingOnHill(now)).toBe(199)
    const stumpBlows = blowsToCut(wildSheetOf(WILD_FRAME.stump)!, doc.tools.tiers.machado)
    for (let i = 0; i < stumpBlows; i++) expect(typeof chop()).toBe('object')
    expect(tree.stage).toBeNull()
    // A pine's stump gives a pine's seed, which brings the very tree back.
    expect(countOf(doc.inventory, TREE_SEED.id)).toBe(0)
    expect(countOf(doc.inventory, PINE_SEED.id)).toBe(1)
    expect(plant()).toBe(FARM_REFUSAL.noSeed)
    seedId = PINE_SEED.id
    expect(plant()).toBe(spot.id)
    expect(countOf(doc.inventory, PINE_SEED.id)).toBe(0)
    expect(hill.treesStandingOnHill(now)).toBe(200)
    addItem(doc.inventory, seedId, 1)
    expect(plant()).toBe(FARM_REFUSAL.noRoomForTree)
    expect(countOf(doc.inventory, seedId)).toBe(1)
    hill.advance(now + DAY_MS)
    expect(tree.stage).toBe(WILD_FRAME.pineSapling)
    hill.advance(now + TREE_SEED_GROWTH[seedId].growMs - 1)
    expect(tree.stage).toBe(WILD_FRAME.pineSapling)
    hill.advance(now + TREE_SEED_GROWTH[seedId].growMs)
    expect(tree.stage).toBe(spot.frame)
    expect(doc.wilds).toEqual(original)
  })
  it('takes seeds on open grass too, past its 200 places, and forgets the tree once its stump is pulled', () => {
    const store = new GameStore(memory())
    const hill = build(store)
    const doc = samplePlayerDoc('Lua')
    addItem(doc.inventory, TREE_SEED.id, 2)
    const [cell] = hill.roomForTrees().cells
    const at = { x: cell!.u + 0.5, y: cell!.v + 0.5 }
    const collision = maps.morro.collision
    expect(collision.isBlockedAt(at.x, at.y)).toBe(false)
    const planted = hill.plant(doc, at, { ...cell!, seedId: TREE_SEED.id }, now)
    expect(planted).toBeTypeOf('number')
    const id = planted as number
    expect(hill.treesStandingOnHill(now)).toBe(201)
    expect(collision.isBlockedAt(at.x, at.y)).toBe(true)
    // The next cell is too close to it, and a path or another tree never takes one.
    expect(hill.plant(doc, at, { u: cell!.u + 1, v: cell!.v, seedId: TREE_SEED.id }, now)).toBe(
      FARM_REFUSAL.noRoomForTree,
    )
    expect(countOf(doc.inventory, TREE_SEED.id)).toBe(1)
    const grown = now + TREE_SEED_GROWTH[TREE_SEED.id].growMs
    hill.advance(grown)
    const tree = hill.doc.planted[id]!
    expect(tree.stage).toBe(WILD_FRAME.smallTree)
    const beside = { x: at.x - 0.9, y: at.y }
    const chop = () => hill.work(doc, beside, { pieceId: id, seq: 1, stage: tree.stage! }, grown)
    for (let i = 0; i < wildSheetOf(WILD_FRAME.smallTree)!.hits; i++) expect(typeof chop()).toBe('object')
    expect(tree.stage).toBe(WILD_FRAME.stump)
    // Left alone the stump is the tree again; pulled, the grass is as it was.
    expect(new ForestHill(store, maps.morro, maps.morroGround, grown).treesStandingOnHill(grown)).toBe(200)
    const stumpBlows = blowsToCut(wildSheetOf(WILD_FRAME.stump)!, doc.tools.tiers.machado)
    for (let i = 0; i < stumpBlows; i++) expect(typeof chop()).toBe('object')
    expect(hill.doc.planted).toEqual({})
    expect(collision.isBlockedAt(at.x, at.y)).toBe(false)
    expect(hill.roomForTrees().cells).toContainEqual(cell)
    expect(chop()).toBe(FOREST_TAKEN)
  })
  it('moves a planted tree the new map stands on to the nearest free grass, and leaves the others where they are', () => {
    const store = new GameStore(memory())
    const first = build(store)
    const free = first.roomForTrees().cells[0]!
    const yard = maps.morro.spawns.get(MAP_SPAWN.morroFromMine)!
    const grown = { stage: WILD_FRAME.smallTree, tree: WILD_FRAME.smallTree, hits: 1, regrowAt: null }
    const kept = { ...grown, u: free.u + 0.5, v: free.v + 0.5 }
    first.doc.planted = { [GROWN_WILD_FIRST_ID]: kept, [GROWN_WILD_FIRST_ID + 1]: { ...grown, u: yard.x, v: yard.y } }
    const hill = build(store)
    expect(hill.treesStandingOnHill(now)).toBe(202)
    expect(hill.doc.planted[GROWN_WILD_FIRST_ID]).toEqual(kept)
    const moved = hill.doc.planted[GROWN_WILD_FIRST_ID + 1]!
    expect(moved).toMatchObject(grown)
    expect(maps.morroGround.terrainOf(Math.floor(moved.u), Math.floor(moved.v))).toBe(GROUND_TERRAIN.grass)
    expect(maps.morro.collision.isBlockedAt(yard.x, yard.y)).toBe(false)
    // Settled: another start moves nothing.
    expect(build(store).doc.planted[GROWN_WILD_FIRST_ID + 1]).toEqual(moved)
  })
  it('a tree planted beside an empty place keeps birds from seeding it', () => {
    const hill = build(new GameStore(memory()), () => 0)
    const doc = samplePlayerDoc('Lua')
    addItem(doc.inventory, TREE_SEED.id, 1)
    const roots = [...hill.spots.all()]
    for (const root of roots) hill.doc.trees[root.id]!.stage = null
    const isRoot = (u: number, v: number) => hill.spots.inCell(u, v).length > 0
    const root = roots.find(({ u, v }) =>
      hill.roomForTrees().cells.some((c) => c.u === u + 1 && c.v === v && !isRoot(u + 1, v)),
    )!
    expect(hill.plant(doc, root.position, { u: root.u + 1, v: root.v, seedId: TREE_SEED.id }, now)).toBeTypeOf('number')
    expect(hill.roomForTrees().cells).not.toContainEqual({ u: root.u, v: root.v })
    hill.advance(now + DAY_MS)
    expect(hill.doc.trees[root.id]!.stage).toBeNull()
    expect(Object.values(hill.doc.trees).filter((t) => t.stage === WILD_FRAME.seedHole).length).toBeGreaterThan(100)
  })
  it('filled with trees, the hill can still be walked to every one of them', () => {
    const hill = build(new GameStore(memory()))
    const doc = samplePlayerDoc('Lua')
    let trees = 0
    for (let [cell] = hill.roomForTrees().cells; cell; [cell] = hill.roomForTrees().cells) {
      addItem(doc.inventory, TREE_SEED.id, 1)
      doc.energy = { ...doc.energy, current: TREE_PLANT_ENERGY }
      expect(hill.plant(doc, { x: cell.u + 0.5, y: cell.v + 0.5 }, { ...cell, seedId: TREE_SEED.id }, now)).toBeTypeOf(
        'number',
      )
      trees++
    }
    expect(trees).toBeGreaterThan(40)
    const grid = maps.morro.collision
    const entrance = maps.morro.spawns.get(MAP_SPAWN.morroFromVillage)!
    for (const { u, v } of Object.values(hill.doc.planted)) {
      const beside = { x: u + 1, y: v }
      expect(findPath(grid, entrance, beside).at(-1), `tree at ${u},${v}`).toEqual(beside)
    }
  })
  it('an old hill keeps its trees and has none planted on open grass', () => {
    const trees = { 7: { stage: null, tree: 'arvore_nova', hits: 0, regrowAt: null } }
    expect(upgradeForestDoc({ v: 1, day: 3, trees })).toEqual({
      v: 2,
      day: 3,
      trees,
      planted: {},
      nextId: GROWN_WILD_FIRST_ID,
    })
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
    hill.advance(now + stumpRegrowMs(WILD_FRAME.smallTree) - 1)
    expect(tree.stage).toBe(WILD_FRAME.stumpSapling)
    hill.advance(now + stumpRegrowMs(WILD_FRAME.smallTree))
    expect(tree.stage).toBe(WILD_FRAME.smallTree)
  })
  it('two real seats see the same stump, the losing swing costs nothing, and the tree returns after restart', async () => {
    const persistence = memory()
    const store = new GameStore(persistence)
    await store.hydrate()
    const hill = build(store)
    const spot = [...hill.spots.all()].find((s) => s.frame === WILD_FRAME.smallTree)!
    const besideOf = ({ position: { x, y } }: WildSpot) => ({ x: x - 0.9, y })
    // A stump somebody left, far from the first tree and from the evening visitor's.
    const visitorAt = hill.spots.get(95)!.position
    const left = [...hill.spots.all()].find((s) => {
      const { x, y } = besideOf(s)
      const isFar = [spot.position, visitorAt].every((p) => Math.hypot(p.x - x, p.y - y) > 6)
      return s.frame === WILD_FRAME.smallTree && isFar && !maps.morro.collision.isBlockedAt(x, y)
    })!
    Object.assign(hill.doc.trees[left.id]!, {
      stage: WILD_FRAME.stump,
      regrowAt: now + stumpRegrowMs(WILD_FRAME.smallTree),
    })
    const docs = [spot, left].map((at, i) => {
      const doc = samplePlayerDoc(['Lu', 'Ana'][i]!)
      doc.location = { mapId: MAP_ID.morro, ...besideOf(at) }
      store.addPlayer(doc)
      return doc
    })
    const server = createServer()
    // The sky as the world has it at each point: told apart here by the point's own coordinates.
    const skyAt = ({ x, y }: WorldPoint) => ({ ...CALM_SKY, rainMm: x, windU: y })
    const skies: SkyMessage[] = []
    let clock = now
    const rooms = await attachGameRooms(server, {
      weather: { hour: 7, skyAt, rainChanceAt: () => undefined, hours: async () => [], recentHours: () => [] },
      maps,
      worlds,
      store,
      now: () => clock,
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
      const ask = (room: Room, type: string, message: object) =>
        new Promise<ForestResult>((resolve) => {
          const off = room.onMessage(FOREST_MSG.result, (reply: ForestResult) => {
            off()
            resolve(reply)
          })
          room.send(type, message)
        })
      const swing = (room: Room, seq: number, pieceId = spot.id, stage = spot.frame) =>
        ask(room, FOREST_MSG.work, { pieceId, stage, seq })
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
      // A pulled stump costs its last blow's player as much as felling, whoever left it; a seed gives back twice that.
      let seq = 1
      for (let i = 1; i <= wildSheetOf(WILD_FRAME.stump)!.hits; i++) {
        expect(docs[1]!.reputation).toBe(0)
        expect((await swing(b, ++seq, left.id, WILD_FRAME.stump)).refusal).toBeNull()
      }
      expect(docs[1]!.reputation).toBe(-1)
      addItem(docs[1]!.inventory, TREE_SEED.id, 1)
      const sowing = { seq: ++seq, u: left.u, v: left.v, seedId: TREE_SEED.id }
      expect((await ask(b, FOREST_MSG.plant, sowing)).refusal).toBeNull()
      expect(docs[1]!.reputation).toBe(1)
      // The forest sign (#321): each player is listed with their farm by trees alone, a pulled stump is on no tab.
      const ranking = await new Promise<ForestRankingReply>((resolve) => {
        b.onMessage(FOREST_MSG.ranking, resolve)
        b.send(FOREST_MSG.readRanking, {})
      })
      expect(ranking.felled.rows.map((r) => [r.place, r.name, r.farm, r.count, r.own])).toEqual([
        [1, 'Lu', docs[0]!.farm.name, 1, false],
      ])
      expect(ranking.planted.rows.map((r) => [r.name, r.count, r.own])).toEqual([['Ana', 1, true]])
      expect(ranking.standing).toBe(199)
      const read = () =>
        new Promise<ForestRankingReply>((resolve) => {
          const off = b.onMessage(FOREST_MSG.ranking, (reply: ForestRankingReply) => {
            off()
            resolve(reply)
          })
          b.send(FOREST_MSG.readRanking, {})
        })
      // Neither a daytime story message nor the other player's presence grants access.
      const before = structuredClone(docs[1]!)
      const tree = 95
      const { x, y } = hill.spots.get(tree)!.position
      const foot = tileToWorld(x, y, vec2())
      const view = { left: foot.x - 120, right: foot.x + 120, top: foot.y - 130, bottom: foot.y + 130 }
      b.send(FOREST_MSG.sawVisitor, { tree, view })
      b.send(FOREST_MSG.finishSketch, {})
      expect(await read()).toEqual(ranking)
      expect(docs[1]).toEqual(before)
      clock = Date.UTC(2026, 11, 6, 23)
      hill.doc.visitor = { night: visitorNight(clock)!, tree }
      await vi.waitFor(() => expect((b.state as { visitorTree: number }).visitorTree).toBe(tree), { timeout: 3000 })
      b.send(FOREST_MSG.sawVisitor, { tree: 3, view })
      b.send(FOREST_MSG.sawVisitor, { tree, view: { ...view, left: foot.x } })
      b.send(FOREST_MSG.sawVisitor, { tree, view: {} })
      b.send(FOREST_MSG.finishSketch, {})
      expect(await read()).toEqual(ranking)
      expect(docs[1]).toEqual(before)
      b.send(FOREST_MSG.sawVisitor, { tree, view, playerId: 'Lu' })
      b.send(FOREST_MSG.sawVisitor, { tree, view })
      expect(await read()).toEqual(ranking)
      before.story.seen.push(FOREST_VISITOR_SEEN)
      expect(docs[1]).toEqual(before)
      expect(rainSketchUnlocked(docs[0]!.story.seen)).toBe(false)
      // Finishing or replaying the drawing by day keeps only the reader's souvenir, never an actual planting.
      clock = Date.UTC(2026, 11, 7, 10)
      a.send(FOREST_MSG.sawVisitor, { tree, view })
      b.send(FOREST_MSG.finishSketch, { playerId: 'Lu' })
      b.send(FOREST_MSG.finishSketch, {})
      expect(await read()).toEqual(ranking)
      before.story.seen.push(FOREST_RAIN_SKETCH)
      before.story.unreadCausos = ['bilu']
      expect(docs[1]).toEqual(before)
      a.send(FARM_MSG.readCauso, 'bilu')
      b.send(FARM_MSG.readCauso, 'cida')
      b.send(FARM_MSG.readCauso, { id: 'bilu' })
      expect(await read()).toEqual(ranking)
      expect(docs[1]).toEqual(before)
      b.send(FARM_MSG.readCauso, 'bilu')
      b.send(FOREST_MSG.finishSketch, {})
      expect(await read()).toEqual(ranking)
      before.story.unreadCausos = []
      expect(docs[1]).toEqual(before)
      expect(rainSketchUnlocked(docs[0]!.story.seen)).toBe(false)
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
    expect(restarted.getPlayer('Ana')!.story.seen).toContain(FOREST_RAIN_SKETCH)
    expect(restarted.getPlayer('Ana')!.story.seen).toContain(FOREST_VISITOR_SEEN)
    expect(rainSketchUnlocked([FOREST_RAIN_SKETCH])).toBe(true)
    expect(next.treesStandingOnHill(now + 5 * DAY_MS)).toBe(200)
  })
})
