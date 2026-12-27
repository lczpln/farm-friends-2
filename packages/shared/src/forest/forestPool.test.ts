import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { CollisionGrid } from '../collision/CollisionGrid'
import { DAY_MS } from '../constants/time'
import type { FarmContext } from '../farming/plots'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import type { GameMap } from '../maps/GameMap'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { stumpRegrowMs, TREE_SEED_GROWTH, WILD_FRAME } from '../wilds/wildSheets'

const SMALL_STUMP_MS = stumpRegrowMs(WILD_FRAME.smallTree)
import { wildSpotsOf } from '../wilds/wildSpots'
import { cutWild } from '../wilds/wilds'
import {
  BARE_HILL_COVER,
  FARM_POOL_CAP,
  FOREST_FULL_POOL,
  farmTreeBalance,
  forestPool,
  forestShare,
  hillCover,
  startingTrees,
} from './forestPool'

const T0 = Date.UTC(2026, 11, 10, 12)
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))
const TREE_IDS = [1, 2, 3]
const STUMP = 4
/** The map`s stump is a tree again by the time a seed is (5 days against 8). */
const MAP_STUMP_TREES = 1

const map: GameMap = {
  widthTiles: 20,
  heightTiles: 20,
  collision: new CollisionGrid(20, 20),
  blockers: [],
  pieces: [
    ...TREE_IDS.map((id) => ({
      id,
      piece: WILD_FRAME.smallTree,
      position: { x: id * 4 + 0.5, y: 2.5 },
      footprint: [],
    })),
    { id: STUMP, piece: WILD_FRAME.stump, position: { x: 2.5, y: 10.5 }, footprint: [] },
  ],
  spawns: new Map(),
  zones: [],
  doors: [],
}
const wilds = wildSpotsOf(map)
const ground = new Ground(tileset, 20, 20)

function farm(): FarmContext {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: T0,
  })
  return { doc, ground, now: T0, wilds, random: () => 0.5 }
}

const balance = (ctx: FarmContext, now = ctx.now) => farmTreeBalance(ctx.doc, ground, wilds, now)

function fell(ctx: FarmContext, id: number): void {
  const hits = 3
  for (let hit = 0; hit < hits; hit++) cutWild({ ...ctx, doc: ctx.doc }, id)
}

function plantSeedAt(ctx: FarmContext, now: number): number {
  const id = ctx.doc.wildGrowth.nextId++
  ctx.doc.wilds[id] = {
    stage: WILD_FRAME.seedHole,
    hits: 0,
    regrowAt: now + TREE_SEED_GROWTH['semente-arvore'].growMs,
    at: { u: 15.5, v: 15.5 },
  }
  return id
}

describe('the forest share and the hill cover', () => {
  it('is whole at 200 or more, bare at 0 or less, and linear in between', () => {
    expect(forestShare(FOREST_FULL_POOL)).toBe(1)
    expect(forestShare(FOREST_FULL_POOL + 50)).toBe(1)
    expect(forestShare(0)).toBe(0)
    expect(forestShare(-30)).toBe(0)
    expect(forestShare(FOREST_FULL_POOL / 2)).toBe(0.5)
  })

  it('gives the bare cover at share 0 and the cell`s own cover at share 1', () => {
    const f0 = 0.9
    expect(hillCover(f0, 0)).toBe(BARE_HILL_COVER)
    expect(hillCover(f0, 1)).toBe(f0)
    expect(hillCover(f0, 0.5)).toBeCloseTo((f0 + BARE_HILL_COVER) / 2)
  })
})

describe('a farm`s part of the pool', () => {
  it('starts at zero with the map`s own trees and counts them without the stump', () => {
    expect(startingTrees(wilds)).toBe(TREE_IDS.length)
    expect(balance(farm())).toBe(0)
  })

  it('counts a planted seed from the day it is planted, and felling it brings the pool back', () => {
    const ctx = farm()
    const seed = plantSeedAt(ctx, T0)
    expect(balance(ctx)).toBe(1)
    expect(balance(ctx, T0 + 3 * DAY_MS)).toBe(1)
    // Once it is a tree, felling it leaves a stump: nothing planted stands.
    const grown = { ...ctx, now: T0 + TREE_SEED_GROWTH['semente-arvore'].growMs }
    expect(balance(grown)).toBe(1 + MAP_STUMP_TREES)
    ctx.doc.wilds[seed] = {
      stage: WILD_FRAME.stump,
      hits: 0,
      regrowAt: grown.now + SMALL_STUMP_MS,
      at: { u: 15.5, v: 15.5 },
    }
    expect(balance(grown)).toBe(MAP_STUMP_TREES)
  })

  it('takes one off for each starting tree felled, and gives it back when its stump grows again', () => {
    const ctx = farm()
    fell(ctx, TREE_IDS[0]!)
    expect(balance(ctx)).toBe(-1)
    expect(balance(ctx, T0 + SMALL_STUMP_MS - 1)).toBe(-1)
    // The map`s own stump grows on the same day: the felled tree is back (0) and the stump adds one.
    expect(balance(ctx, T0 + SMALL_STUMP_MS)).toBe(1)
  })

  it('adds one when a stump the map starts with grows into a tree', () => {
    const ctx = farm()
    expect(balance(ctx, ctx.doc.createdAt + SMALL_STUMP_MS - 1)).toBe(0)
    expect(balance(ctx, ctx.doc.createdAt + SMALL_STUMP_MS)).toBe(1)
  })

  it('a farm that fells every starting tree takes all of them off, but the pool takes at most the cap', () => {
    const ctx = farm()
    for (const id of TREE_IDS) fell(ctx, id)
    expect(balance(ctx)).toBe(-TREE_IDS.length)
  })
})

describe('the pool', () => {
  it('adds the hill and each farm capped at the farm cap', () => {
    expect(forestPool(200, [3, -4])).toBe(199)
    expect(forestPool(200, [30])).toBe(200 + FARM_POOL_CAP)
    expect(forestPool(200, [-30])).toBe(200 - FARM_POOL_CAP)
  })

  it('a farm that plants 30 adds 10 and one that fells 30 takes 10 off', () => {
    const planter = farm()
    for (let index = 0; index < 30; index++) plantSeedAt(planter, T0)
    const planted = balance(planter)
    expect(planted).toBe(30)
    expect(forestPool(0, [planted])).toBe(FARM_POOL_CAP)
    expect(forestPool(0, [-30])).toBe(-FARM_POOL_CAP)
  })
})
