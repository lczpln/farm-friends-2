import {
  createPlayerDoc,
  defaultStarterLook,
  FARM_POOL_CAP,
  FOREST_FULL_POOL,
  hillCover,
  startingTrees,
  TREE_SEED_GROWTH,
  WILD_FRAME,
  WEATHER_DOC_KEY,
  WORLD_CELLS,
  type Biome,
  type PlayerDoc,
  type WeatherDoc,
} from '@ff2/shared'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadFarmWorlds, type FarmWorlds } from '../rooms/farmWorld'
import { GameStore, type StorePersistence } from '../store/GameStore'
import { ForestFeed } from './forestFeed'
import { createMemoryWeatherHistory } from './weatherHistoryStore'
import { WeatherService } from './WeatherService'

const NOW = Date.UTC(2026, 11, 10, 15)
/** The trees the farm maps start with (#319: 13 on the plain farm, 14 on the river one). */
const PLAIN_TREES = 13
const RIVER_TREES = 14

let worlds: FarmWorlds
beforeAll(async () => {
  worlds = await loadFarmWorlds()
})

function farmDoc(id: string, biome: Biome): PlayerDoc {
  return createPlayerDoc({
    id,
    look: defaultStarterLook('mulher'),
    farm: { name: id, biome, world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: NOW,
  })
}

function storeOf(docs: PlayerDoc[], saved?: WeatherDoc): GameStore {
  const persistence: StorePersistence = {
    loadAll: async () => ({
      players: docs,
      worldDocs: saved ? { [WEATHER_DOC_KEY]: saved } : ({} as Record<string, WeatherDoc>),
    }),
    save: async () => undefined,
  }
  return new GameStore(persistence)
}

/** Plants `count` seeds in the doc's own way (a grown-style wild thing from `nextId`). */
function plantSeeds(doc: PlayerDoc, count: number, now: number): void {
  for (let index = 0; index < count; index++) {
    doc.wilds[doc.wildGrowth.nextId++] = {
      stage: WILD_FRAME.seedHole,
      hits: 0,
      regrowAt: now + TREE_SEED_GROWTH['semente-arvore'].growMs,
      at: { u: 5.5 + index, v: 5.5 },
    }
  }
}

describe('the farm maps` starting trees', () => {
  it('are 13 on the plain farm and 14 on the river farm', () => {
    expect(startingTrees(worlds.of('campo').wilds)).toBe(PLAIN_TREES)
    expect(startingTrees(worlds.of('rio').wilds)).toBe(RIVER_TREES)
  })
})

describe('ForestFeed', () => {
  async function feedOf(docs: PlayerDoc[]) {
    const store = storeOf(docs)
    await store.hydrate()
    return new ForestFeed({ store, worlds, now: () => NOW })
  }

  it('is the whole hill when every farm keeps its starting trees', async () => {
    const feed = await feedOf([farmDoc('a', 'campo'), farmDoc('b', 'rio')])
    expect(feed.pool()).toBe(FOREST_FULL_POOL)
    expect(feed.share()).toBe(1)
  })

  it('counts each farm capped, the same after a restart (it reads the docs)', async () => {
    const planter = farmDoc('a', 'campo')
    plantSeeds(planter, 30, NOW)
    const cutter = farmDoc('b', 'campo')
    let felled = 0
    for (const spot of worlds.of('campo').wilds.all()) {
      if (spot.frame !== WILD_FRAME.smallTree) continue
      cutter.wilds[spot.id] = {
        stage: WILD_FRAME.stump,
        hits: 0,
        regrowAt: NOW + TREE_SEED_GROWTH['semente-arvore'].growMs,
        at: null,
      }
      felled++
    }
    expect(felled).toBeGreaterThan(0)
    expect(felled).toBeLessThanOrEqual(FARM_POOL_CAP)
    const feed = await feedOf([planter, cutter])
    const pool = feed.pool()
    // The planter's 30 seeds add the cap; the cutter's felled trees take off what they were.
    expect(pool).toBe(FOREST_FULL_POOL + FARM_POOL_CAP - felled)
    const reloaded = await feedOf([structuredClone(planter), structuredClone(cutter)])
    expect(reloaded.pool()).toBe(pool)
  })

  it('takes the hill`s standing trees from its own count', async () => {
    const store = storeOf([farmDoc('a', 'campo')])
    await store.hydrate()
    const feed = new ForestFeed({ store, worlds, now: () => NOW, hillStanding: () => 50 })
    expect(feed.pool()).toBe(50)
    expect(feed.share()).toBe(0.25)
  })
})

describe('the Morro`s cover in the sky', () => {
  async function coverAfter(share: number) {
    const store = storeOf([])
    await store.hydrate()
    const service = new WeatherService({
      store,
      history: createMemoryWeatherHistory(),
      now: () => NOW,
      forestShare: () => share,
    })
    await service.start()
    return service
  }
  const hillIndex = WORLD_CELLS.findIndex((cell) => cell.isHill)

  it('holds the hill at its own cover when the forest is whole and at the bare cover when it is gone', async () => {
    const cell = WORLD_CELLS[hillIndex]!
    expect(hillIndex).toBeGreaterThanOrEqual(0)
    const whole = await coverAfter(1)
    expect(whole.state.cells[hillIndex]!.f).toBeCloseTo(cell.f0, 1)
    const bare = await coverAfter(0)
    expect(bare.state.cells[hillIndex]!.f).toBeCloseTo(hillCover(cell.f0, 0), 1)
    expect(bare.state.cells[hillIndex]!.held).toBe(true)
  })

  it('leaves every cell off the hill alone', async () => {
    const bare = await coverAfter(0)
    const whole = await coverAfter(1)
    const off = WORLD_CELLS.findIndex((cell) => !cell.isHill)
    expect(bare.state.cells[off]!.held).toBeFalsy()
    expect(Math.abs(bare.state.cells[off]!.f - whole.state.cells[off]!.f)).toBeLessThan(0.2)
  })
})
