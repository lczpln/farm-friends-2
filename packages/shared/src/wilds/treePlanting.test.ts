import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { CollisionGrid } from '../collision/CollisionGrid'
import { parsePlayerCommand } from '../commands/farmCommand'
import { executeFarmCommand, type FarmState } from '../commands/farmState'
import { checkPlace, PLACE_REFUSAL } from '../commands/placeRules'
import { DAY_MS } from '../constants/time'
import { FARM_REFUSAL } from '../farming/plots'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { addItem, countOf } from '../inventory/inventory'
import { BIG_TREE_SEED, PINE_SEED, TREE_SEED, TREE_SEEDS } from '../items/treeSeed'
import type { GameMap, MapPiece } from '../maps/GameMap'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { cloneDoc } from '../player/PlayerDoc'
import { blockLaidOutGround } from '../layout/layoutGround'
import { TREE_PLANT_ENERGY } from './treePlanting'
import { GROWN_WILD_FIRST_ID } from './wildIds'
import {
  TREE_SEED_GROWTH,
  TREE_SEED_TREE,
  seedSaplingOf,
  stumpRegrowMs,
  stumpSaplingOf,
  WILD_FRAME,
} from './wildSheets'
import { wildNow, wildSpotOf, wildSpotsOf } from './wildSpots'
import { cutWild } from './wilds'

const T0 = Date.UTC(2026, 11, 17, 12)
const GROW_MS = TREE_SEED_GROWTH[TREE_SEED.id].growMs
const SIZE = 24
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))
const square = (u0: number, v0: number, u1: number, v1: number) => [
  { x: u0, y: v0 },
  { x: u1, y: v0 },
  { x: u1, y: v1 },
  { x: u0, y: v1 },
]
/** A small tree on the map: the shape of the tree a planted seed grows into. */
const MAP_TREE: MapPiece = {
  id: 1,
  piece: TREE_SEED_TREE,
  position: { x: 4.5, y: 4.5 },
  footprint: square(4.3, 4.3, 4.7, 4.7),
}
const MAP_ROCK: MapPiece = {
  id: 2,
  piece: WILD_FRAME.smallRock,
  position: { x: 21.5, y: 3.5 },
  footprint: square(21.3, 3.3, 21.7, 3.7),
}
const FIELD = square(14, 14, 20, 20)
const PATH_ROW = 10
/** Free grass, far from everything. */
const FREE = { u: 10, v: 16 }

const map: GameMap = {
  widthTiles: SIZE,
  heightTiles: SIZE,
  collision: new CollisionGrid(SIZE, SIZE),
  blockers: [],
  pieces: [MAP_TREE, MAP_ROCK],
  spawns: new Map(),
  zones: [{ name: 'field', kind: 'plot', area: FIELD }],
  doors: [],
}
const wilds = wildSpotsOf(map)

function farm(seeds = 3): FarmState {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: T0,
  })
  addItem(doc.inventory, TREE_SEED.id, seeds)
  const ground = new Ground(tileset, SIZE, SIZE)
  for (let u = 0; u < SIZE; u++) ground.setCell(u, PATH_ROW, GROUND_TERRAIN.path)
  return { doc, ground, wilds }
}

const plant = (state: FarmState, u: number, v: number, now = T0, sapling?: string) =>
  executeFarmCommand(state, { type: 'plantTree', u, v, sapling }, now).outcome

/** What the planted thing shows at `now`, read from a fresh copy of the doc (as after a server restart). */
const stageAt = (state: FarmState, id: number, now: number) => {
  const restarted = { ...state, doc: cloneDoc(state.doc) }
  const spot = wildSpotOf(restarted.doc, wilds, id, now)!
  return wildNow(restarted.doc, restarted.ground, spot, now).stage
}

describe('planting a tree seed (#150)', () => {
  it('takes a seed and energy and leaves the hole with the seed where it was planted', () => {
    const state = farm()
    const energy = state.doc.energy.current
    const outcome = plant(state, FREE.u, FREE.v)
    expect(outcome.refusal).toBeNull()
    expect(outcome.planted).toBe(GROWN_WILD_FIRST_ID)
    expect(countOf(state.doc.inventory, TREE_SEED.id)).toBe(2)
    expect(state.doc.energy.current).toBe(energy - TREE_PLANT_ENERGY)
    expect(state.doc.wilds[GROWN_WILD_FIRST_ID]).toMatchObject({
      stage: WILD_FRAME.seedHole,
      at: { u: FREE.u + 0.5, v: FREE.v + 0.5 },
    })
  })

  it.each(TREE_SEEDS)(
    'grows $id by the steps of its kind into its own tree, also from a reloaded doc',
    ({ id: seed }) => {
      const state = farm()
      addItem(state.doc.inventory, seed, 1)
      const { sproutAtMs, saplingAtMs, growMs, tree } = TREE_SEED_GROWTH[seed]
      const id = plant(state, FREE.u, FREE.v, T0, seed).planted!
      expect(stageAt(state, id, T0 + sproutAtMs - 1)).toBe(WILD_FRAME.seedHole)
      expect(stageAt(state, id, T0 + sproutAtMs)).toBe(WILD_FRAME.seedSprout)
      expect(stageAt(state, id, T0 + saplingAtMs - 1)).toBe(WILD_FRAME.seedSprout)
      expect(stageAt(state, id, T0 + saplingAtMs)).toBe(seedSaplingOf(tree))
      expect(stageAt(state, id, T0 + growMs - 1)).toBe(seedSaplingOf(tree))
      expect(stageAt(state, id, T0 + growMs)).toBe(tree)
    },
  )

  it.each([BIG_TREE_SEED, PINE_SEED])(
    'keeps the tree of $id: its stump grows back into it, and pulled gives its seed (Lucas 2026-12-27)',
    ({ id: seed }) => {
      const { tree, growMs } = TREE_SEED_GROWTH[seed]
      const state = farm(0)
      addItem(state.doc.inventory, seed, 1)
      state.doc.tools.tiers.machado = 1
      const id = plant(state, FREE.u, FREE.v, T0, seed).planted!
      const chop = (now: number) => {
        for (;;) {
          const cut = cutWild({ ...state, now, random: () => 0 }, id)
          if (typeof cut === 'string') throw new Error(cut)
          if (cut.felled) return cut
        }
      }
      const grown = T0 + growMs
      expect(chop(grown)).toMatchObject({ stage: tree, standing: WILD_FRAME.stump })
      const back = grown + stumpRegrowMs(tree)
      expect(stageAt(state, id, back - 1)).toBe(stumpSaplingOf(tree))
      expect(stageAt(state, id, back)).toBe(tree)
      // The screen, the collision and the forest's count read the spot itself.
      const frameAt = (now: number) => wildSpotOf(state.doc, wilds, id, now)!.frame
      expect([grown, back - 1, back].map(frameAt)).toEqual([WILD_FRAME.stump, stumpSaplingOf(tree), tree])
      chop(back)
      state.doc.energy.current = 100
      expect(chop(back).drops).toContainEqual({ itemId: seed, qty: 1 })
      expect(state.doc.wilds[id]).toBeUndefined()
    },
  )

  it('blocks the ground only once it is a tree', () => {
    const state = farm()
    plant(state, FREE.u, FREE.v)
    const blocked = (now: number) => {
      const grid = new CollisionGrid(SIZE, SIZE)
      blockLaidOutGround(grid, { ...state, wilds, now }, map)
      return grid.isBlockedAt(FREE.u + 0.5, FREE.v + 0.5)
    }
    expect(blocked(T0 + GROW_MS - 1)).toBe(false)
    expect(blocked(T0 + GROW_MS)).toBe(true)
  })

  it('grows into a tree that is felled like the others, leaving its stump', () => {
    const state = farm()
    const id = plant(state, FREE.u, FREE.v).planted!
    const now = T0 + GROW_MS
    const ctx = { ...state, now, random: () => 0 }
    expect(wildNow(state.doc, state.ground, wildSpotOf(state.doc, wilds, id, now)!, now).stage).toBe(TREE_SEED_TREE)
    let felled = false
    for (let blow = 0; blow < 10 && !felled; blow++) {
      const cut = cutWild(ctx, id)
      if (typeof cut === 'string') throw new Error(cut)
      felled = cut.felled
    }
    expect(felled).toBe(true)
    expect(wildNow(state.doc, state.ground, wildSpotOf(state.doc, wilds, id, now)!, now).stage).toBe(WILD_FRAME.stump)
  })

  it('cannot be cut, nor planted over, while it grows', () => {
    const state = farm()
    const id = plant(state, FREE.u, FREE.v).planted!
    expect(cutWild({ ...state, now: T0 + DAY_MS, random: () => 0 }, id)).toBe(FARM_REFUSAL.nothingToCut)
    expect(plant(state, FREE.u, FREE.v).refusal).toBe(FARM_REFUSAL.noRoomForTree)
  })

  it('needs a seed in the bag', () => {
    expect(plant(farm(0), FREE.u, FREE.v).refusal).toBe(FARM_REFUSAL.noSeed)
  })

  it('needs grass all round: not on or beside a path, nor in the field', () => {
    const state = farm()
    expect(plant(state, 8, PATH_ROW).refusal).toBe(FARM_REFUSAL.noRoomForTree)
    expect(plant(state, 8, PATH_ROW + 1).refusal).toBe(FARM_REFUSAL.noRoomForTree)
    expect(plant(state, 16, 16).refusal).toBe(FARM_REFUSAL.noRoomForTree)
    expect(plant(state, 8, PATH_ROW + 3).refusal).toBeNull()
  })

  it('never goes side by side with another tree, grown or planted, but may touch it corner to corner', () => {
    const state = farm(5)
    expect(plant(state, 5, 4).refusal).toBe(FARM_REFUSAL.noRoomForTree)
    expect(plant(state, 5, 5).refusal).toBeNull()
    expect(plant(state, FREE.u, FREE.v).refusal).toBeNull()
    expect(plant(state, FREE.u, FREE.v + 1).refusal).toBe(FARM_REFUSAL.noRoomForTree)
    expect(plant(state, FREE.u + 1, FREE.v + 1).refusal).toBeNull()
  })

  it('never shuts a part of the ground off (Lucas 2026-12-25)', () => {
    const state = farm(10)
    // Three corner to corner round a cell leave one way in; the fourth would close it, until one of them is gone.
    const { u, v } = FREE
    for (const [du, dv] of [
      [1, 0],
      [0, 1],
      [-1, 0],
    ] as const)
      expect(plant(state, u + du, v + dv).refusal).toBeNull()
    expect(plant(state, u, v - 1).refusal).toBe(FARM_REFUSAL.closesTheWay)
    state.doc.wilds[GROWN_WILD_FIRST_ID]!.stage = null
    expect(plant(state, u, v - 1).refusal).toBeNull()
  })

  it('goes beside weeds, but not on them nor beside a rock (Lucas 2026-12-24)', () => {
    const state = farm()
    const at = { u: FREE.u + 0.5, v: FREE.v + 0.5 }
    const standing = (stage: string) => ({ stage, hits: 0, regrowAt: null, at })
    state.doc.wilds[GROWN_WILD_FIRST_ID] = standing(WILD_FRAME.smallRock)
    state.doc.wildGrowth.nextId = GROWN_WILD_FIRST_ID + 1
    expect(plant(state, FREE.u + 1, FREE.v).refusal).toBe(FARM_REFUSAL.noRoomForTree)
    state.doc.wilds[GROWN_WILD_FIRST_ID] = standing(WILD_FRAME.weeds)
    expect(plant(state, FREE.u, FREE.v).refusal).toBe(FARM_REFUSAL.noRoomForTree)
    expect(plant(state, FREE.u + 1, FREE.v).refusal).toBeNull()
  })

  it('is a command the server reads and only takes within reach of the cell', () => {
    expect(parsePlayerCommand({ type: 'plantTree', u: 3, v: 4, extra: 1 })).toEqual({ type: 'plantTree', u: 3, v: 4 })
    const big = { type: 'plantTree', u: 3, v: 4, sapling: BIG_TREE_SEED.id }
    expect(parsePlayerCommand(big)).toEqual(big)
    expect(parsePlayerCommand({ ...big, sapling: 'semente-milho' })).toBeNull()
    expect(parsePlayerCommand({ type: 'plantTree', u: -1, v: 4 })).toBeNull()
    const command = { type: 'plantTree', u: FREE.u, v: FREE.v } as const
    expect(checkPlace(map, { x: FREE.u + 0.5, y: FREE.v + 1.2 }, command)).toBeNull()
    expect(checkPlace(map, { x: FREE.u + 0.5, y: FREE.v + 4 }, command)).toBe(PLACE_REFUSAL.tooFar)
  })
})
