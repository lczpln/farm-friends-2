import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { CollisionGrid } from '../collision/CollisionGrid'
import { executeFarmCommand } from '../commands/farmState'
import { DAY_MS, HOUR_MS } from '../constants/time'
import type { FarmContext } from '../farming/plots'
import { soilHourOf, type SoilHour } from '../farming/soilWater'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { energyAt } from '../energy/energy'
import { countOf } from '../inventory/inventory'
import { MATERIAL_ID } from '../items/materials'
import type { GameMap, MapPiece } from '../maps/GameMap'
import { createPlayerDoc } from '../player/createPlayerDoc'
import type { CellHour } from '../weather/weatherHistory'
import { FALLEN_TREES, fallenRootOf, isFallenTree } from './fallenTrees'
import { cellsOfPiece, type Cell } from './growthGround'
import { settleStorms, STORM_DROPS, stormsPassed } from './storm'
import { GROWN_WILD_FIRST_ID } from './wildIds'
import { epochHourOf } from './wildGrowth'
import { stumpRegrowMs, TREE_SEED_GROWTH, WILD_FRAME, wildSheetOf } from './wildSheets'
import { grownSpots, placedSpot, standingPieceOf, wildNow, wildSpotsOf } from './wildSpots'
import { cutWild } from './wilds'

const T0 = Date.UTC(2026, 11, 16, 12)
const SIZE = 30
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))
const square = (u0: number, v0: number, u1: number, v1: number) => [
  { x: u0, y: v0 },
  { x: u1, y: v0 },
  { x: u1, y: v1 },
  { x: u0, y: v1 },
]
const around = (u: number, v: number, half: number) => square(u - half, v - half, u + half, v + half)

/** The lying trees' footprints around their pictures' feet, about as the exported frames have them (tiles). */
const FALLEN_FOOTPRINTS: [string, ReturnType<typeof square>][] = [
  ['arvore-caida_desce-direita', square(-1.6, -0.8, 2, 1.7)],
  ['arvore-caida_desce-esquerda', square(-1.2, -1.9, 1.7, 2)],
]
const HOUSE: MapPiece = { id: 1, piece: 'casa-pedra', position: { x: 22, y: 6 }, footprint: square(20, 4, 24, 7) }
/** A big tree in the open: room to lie either way. */
const OPEN_TREE: MapPiece = { id: 2, piece: 'arvore', position: { x: 8.5, y: 8.5 }, footprint: around(8.5, 8.5, 0.35) }
/** A big tree right in front of the house: no room toward +v (the house) and +u (the field). */
const HEMMED_TREE: MapPiece = { id: 3, piece: 'pinheiro', position: { x: 21.5, y: 3 }, footprint: around(21.5, 3, 0.3) }
/** A small tree: storms never blow it down. */
const SMALL_TREE: MapPiece = {
  id: 4,
  piece: WILD_FRAME.smallTree,
  position: { x: 14.5, y: 22.5 },
  footprint: around(14.5, 22.5, 0.2),
}
const TWIGS: MapPiece = { id: 5, piece: WILD_FRAME.twigs, position: { x: 26.5, y: 26.5 }, footprint: [] }
const FIELD = square(14, 12, 20, 18)
/** Tilled plots outside the field (a farm path of soil): no trunk may lie on them. */
const TILLED_ROW = 25

const map: GameMap = {
  widthTiles: SIZE,
  heightTiles: SIZE,
  collision: new CollisionGrid(SIZE, SIZE),
  blockers: [],
  pieces: [HOUSE, OPEN_TREE, HEMMED_TREE, SMALL_TREE, TWIGS],
  spawns: new Map(),
  zones: [{ name: 'field', kind: 'plot', area: FIELD }],
  doors: [],
  footprints: new Map([...FALLEN_FOOTPRINTS, [WILD_FRAME.smallTree, around(0, 0, 0.2)]]),
}
const wilds = wildSpotsOf(map)

function farmGround(): Ground {
  const ground = new Ground(tileset, SIZE, SIZE)
  for (let u = 0; u < SIZE; u++) ground.setCell(u, TILLED_ROW, GROUND_TERRAIN.tilled)
  return ground
}

function farm(random: () => number): FarmContext {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: T0,
  })
  doc.wildGrowth.drawnHour = epochHourOf(T0)
  return { doc, ground: farmGround(), now: T0, wilds, random }
}

/** Small, repeatable dice (mulberry32). */
function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Dice whose first rolls are fixed (0 blows a tree down), then the seeded ones. */
function startingWith(first: number[], rest: () => number): () => number {
  const queue = [...first]
  return () => queue.shift() ?? rest()
}

const EAST_STORM = { windU: 6, windV: 0.5 }
const SOUTH_STORM = { windU: 0.5, windV: 6 }

const cellKey = (cell: Cell) => `${cell.u},${cell.v}`
const cellsUnderFallen = (ctx: FarmContext, id: number): Cell[] => {
  const piece = map.pieces.find((p) => p.id === id)!
  const state = ctx.doc.wilds[id]!
  return cellsOfPiece(standingPieceOf(wilds, piece, state.at, state.stage))
}

describe('a big wild tree blown down by a storm (#305)', () => {
  it('lies downwind, as the trunk frame, never on the house, the field or tilled soil', () => {
    const blocked = new Set<string>()
    for (const piece of [HOUSE]) for (const cell of cellsOfPiece(piece)) blocked.add(cellKey(cell))
    for (let u = 14; u < 20; u++) for (let v = 12; v < 18; v++) blocked.add(cellKey({ u, v }))
    for (let u = 0; u < SIZE; u++) blocked.add(cellKey({ u, v: TILLED_ROW }))
    for (let seed = 1; seed <= 40; seed++) {
      const ctx = farm(startingWith([0], seeded(seed)))
      const wind = seed % 2 ? EAST_STORM : SOUTH_STORM
      const { fell } = settleStorms(ctx, [wind], [])
      // Only the open tree has room to lie: the hemmed one would fall on the house or into the field.
      expect(fell).toEqual([OPEN_TREE.id])
      const stage = ctx.doc.wilds[OPEN_TREE.id]!.stage!
      expect(stage).toBe(wind === EAST_STORM ? 'arvore-caida_desce-direita' : 'arvore-caida_desce-esquerda')
      for (const cell of cellsUnderFallen(ctx, OPEN_TREE.id)) expect(blocked.has(cellKey(cell))).toBe(false)
    }
  })

  it('fells at most one tree per storm, and only about one storm in three', () => {
    const twoOpen: GameMap = {
      ...map,
      pieces: [...map.pieces, { ...OPEN_TREE, id: 7, position: { x: 8.5, y: 2.5 }, footprint: around(8.5, 2.5, 0.35) }],
    }
    const twoWilds = wildSpotsOf(twoOpen)
    let storms = 0
    let fallen = 0
    for (let seed = 1; seed <= 600; seed++) {
      const ctx = { ...farm(seeded(seed)), wilds: twoWilds }
      const { fell } = settleStorms(ctx, [EAST_STORM], [])
      expect(fell.length).toBeLessThanOrEqual(1)
      storms += 1
      fallen += fell.length
    }
    expect(fallen / storms).toBeGreaterThan(STORM_DROPS.treeFallOdds - 0.06)
    expect(fallen / storms).toBeLessThan(STORM_DROPS.treeFallOdds + 0.06)
  })

  it('never blows down a tree the player planted, nor a small tree, nor one a farmer stands under', () => {
    const ctx = farm(startingWith([0], seeded(3)))
    const planted = GROWN_WILD_FIRST_ID
    ctx.doc.wilds[planted] = {
      stage: WILD_FRAME.seedHole,
      hits: 0,
      regrowAt: T0 - TREE_SEED_GROWTH['semente-arvore'].growMs,
      at: { u: 4.5, v: 4.5 },
    }
    ctx.doc.wildGrowth.nextId = planted + 1
    // The open tree is the only big one with room: a farmer where it would lie keeps it standing.
    const { fell } = settleStorms(
      ctx,
      [EAST_STORM],
      [
        { u: 10.5, v: 8.5 },
        { u: 8.5, v: 10.5 },
      ],
    )
    expect(fell).toEqual([])
    expect(ctx.doc.wilds[planted]!.stage).toBe(WILD_FRAME.seedHole)
    expect(wildNow(ctx.doc, ctx.ground, wilds.get(SMALL_TREE.id)!, ctx.now).stage).toBe(WILD_FRAME.smallTree)
  })

  it('takes 5 blows of 1 energy with any axe, gives 16 to 24 firewood and leaves the stump at its root', () => {
    for (const look of FALLEN_TREES) {
      const sheet = wildSheetOf(look.frame)!
      expect(sheet).toMatchObject({ hits: 5, energyPerHit: 1, minTier: 0 })
      for (const seed of [1, 2, 3, 4, 5, 6]) {
        const ctx = farm(seeded(seed))
        const wind = look.fall.u ? EAST_STORM : SOUTH_STORM
        ctx.random = startingWith([0], seeded(seed))
        settleStorms(ctx, [wind], [])
        expect(ctx.doc.wilds[OPEN_TREE.id]!.stage).toBe(look.frame)
        const energyBefore = energyAt(ctx.doc.energy, ctx.now)
        const wood = countOf(ctx.doc.inventory, MATERIAL_ID.lenha)
        for (let blow = 1; blow <= 5; blow++) {
          const cut = cutWild(ctx, OPEN_TREE.id)
          if (typeof cut === 'string') throw new Error(cut)
          expect(cut.felled).toBe(blow === 5)
        }
        expect(energyBefore - energyAt(ctx.doc.energy, ctx.now)).toBe(5)
        const got = countOf(ctx.doc.inventory, MATERIAL_ID.lenha) - wood
        expect(got).toBeGreaterThanOrEqual(16)
        expect(got).toBeLessThanOrEqual(24)
        const stump = ctx.doc.wilds[OPEN_TREE.id]!
        expect(stump.stage).toBe(WILD_FRAME.stump)
        // Back on the map's own spot, where the tree stood.
        expect(stump.at).toBeNull()
        expect(placedSpot(ctx.doc, wilds.get(OPEN_TREE.id)!).position).toEqual(OPEN_TREE.position)
        // It grows back into the tree as any stump does.
        const later = ctx.now + stumpRegrowMs(OPEN_TREE.piece)
        expect(wildNow(ctx.doc, ctx.ground, wilds.get(OPEN_TREE.id)!, later).stage).toBe(OPEN_TREE.piece)
      }
    }
  })

  it('the trunk lies with its root where the tree stood', () => {
    const ctx = farm(startingWith([0], seeded(9)))
    settleStorms(ctx, [EAST_STORM], [])
    const state = ctx.doc.wilds[OPEN_TREE.id]!
    const look = FALLEN_TREES.find((one) => one.frame === state.stage)!
    const root = fallenRootOf(look, state.at!)
    expect(root.u).toBeCloseTo(OPEN_TREE.position.x)
    expect(root.v).toBeCloseTo(OPEN_TREE.position.y)
    expect(isFallenTree(state.stage)).toBe(true)
  })
})

describe('twigs a storm drops (#305)', () => {
  const twigsOf = (ctx: FarmContext) => grownSpots(ctx.doc, ctx.now).filter((spot) => spot.frame === WILD_FRAME.twigs)

  it('drops 3 to 6 twigs on free grass, mostly near the trees, a couple around each planted tree', () => {
    let nearTrees = 0
    let total = 0
    for (let seed = 1; seed <= 60; seed++) {
      // A first roll of 0.99 keeps every tree standing.
      const ctx = farm(startingWith([0.99], seeded(seed)))
      const planted = GROWN_WILD_FIRST_ID
      ctx.doc.wilds[planted] = {
        stage: WILD_FRAME.seedHole,
        hits: 0,
        regrowAt: T0 - TREE_SEED_GROWTH['semente-arvore'].growMs,
        at: { u: 4.5, v: 12.5 },
      }
      ctx.doc.wildGrowth.nextId = planted + 1
      const { grown, fell } = settleStorms(ctx, [EAST_STORM], [])
      expect(fell).toEqual([])
      const twigs = twigsOf(ctx)
      expect(twigs.map((twig) => twig.id)).toEqual(grown)
      expect(twigs.length).toBeGreaterThanOrEqual(STORM_DROPS.twigsMin + STORM_DROPS.plantedTwigsMin)
      expect(twigs.length).toBeLessThanOrEqual(STORM_DROPS.twigsMax + STORM_DROPS.plantedTwigsMax)
      const aroundPlanted = twigs.filter((twig) => Math.max(Math.abs(twig.u - 4), Math.abs(twig.v - 12)) <= 2)
      expect(aroundPlanted.length).toBeGreaterThanOrEqual(STORM_DROPS.plantedTwigsMin)
      for (const twig of twigs) {
        expect(ctx.ground.terrainOf(twig.u, twig.v)).toBe(GROUND_TERRAIN.grass)
        const trees = [OPEN_TREE, HEMMED_TREE, SMALL_TREE].map((tree) => tree.position)
        if (
          trees.some(
            (tree) => Math.max(Math.abs(Math.floor(tree.x) - twig.u), Math.abs(Math.floor(tree.y) - twig.v)) <= 3,
          )
        )
          nearTrees += 1
        total += 1
      }
    }
    // Within 3 tiles of the map's trees lies under a sixth of the free grass, yet far more twigs land there.
    expect(nearTrees / total).toBeGreaterThan(0.3)
  })

  it('stops dropping twigs while the cap lie about', () => {
    const ctx = farm(startingWith([0.99], seeded(5)))
    for (let storm = 0; storm < 10; storm++) settleStorms(ctx, [EAST_STORM], [])
    const lying = twigsOf(ctx).length + 1 // the map's own
    expect(lying).toBeLessThanOrEqual(STORM_DROPS.twigsCap)
    expect(lying).toBeGreaterThanOrEqual(STORM_DROPS.twigsCap - STORM_DROPS.twigsMax)
  })
})

describe('storms passing a farm, as the weather history has them (#305)', () => {
  const hour = (storm: boolean, windU = 0, windV = 0): CellHour => ({
    temperature: 24,
    humidity: 0.9,
    rainMm: storm ? 20 : 0,
    cloud: 1,
    wind: Math.hypot(windU, windV),
    windU,
    windV,
    dew: false,
    frost: false,
    storm,
  })

  it('marks the first hour after a storm, with the wind of its last hour', () => {
    expect(soilHourOf(hour(false), hour(true, 5, 1), 14, 'campo').stormPassed).toEqual({ windU: 5, windV: 1 })
    expect(soilHourOf(hour(true), hour(true), 14, 'campo').stormPassed).toBeUndefined()
    expect(soilHourOf(hour(true), hour(false), 14, 'campo').stormPassed).toBeUndefined()
  })

  it('leaves its things on a farm nobody opened, on its next tick, and nothing on the very first settle', () => {
    const passed: SoilHour = { rain: false, dew: false, stretch: 0, stormPassed: EAST_STORM }
    const quiet: SoilHour = { rain: false, dew: false, stretch: 0 }
    const first = farm(seeded(1))
    expect(stormsPassed(first, { fromHour: 100, hours: [quiet, passed] })).toEqual([])

    const ctx = farm(seeded(1))
    ctx.doc.soilHour = 100
    const state = { doc: ctx.doc, ground: ctx.ground, wilds }
    const later = T0 + 3 * DAY_MS
    const soil = { fromHour: 100, hours: [quiet, passed, quiet, passed] }
    const { outcome } = executeFarmCommand(
      state,
      { type: 'tick', soil },
      later,
      undefined,
      startingWith([0], seeded(2)),
    )
    expect(outcome.fell).toEqual([OPEN_TREE.id])
    expect(outcome.grown!.length).toBeGreaterThanOrEqual(2 * STORM_DROPS.twigsMin)
    // The same hours are never felt twice.
    const again = executeFarmCommand(state, { type: 'tick', soil }, later + HOUR_MS, undefined, () => 0)
    expect(again.outcome.fell).toBeUndefined()
  })
})
