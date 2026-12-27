import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { CollisionGrid } from '../collision/CollisionGrid'
import { BIOME_PACE } from '../constants/biomePace'
import { DAY_MS } from '../constants/time'
import { FARM_REFUSAL, plantSeed, tillPlot, type FarmContext } from '../farming/plots'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { addItem, countOf } from '../inventory/inventory'
import { fillBag } from '../inventory/testBag'
import { MATERIAL_ID } from '../items/materials'
import type { GameMap } from '../maps/GameMap'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { blockFarmGround } from './wildCollision'
import { isSellableItem, itemInfo } from '../items/catalogue'
import { BIG_TREE_SEED, PINE_SEED, TREE_SEED } from '../items/treeSeed'
import { STUMP_SAPLING_LAST_MS, stumpRegrowMs, stumpSaplingOf, TWIGS_REGROW_MS, WILD_FRAME } from './wildSheets'
import { placedSpot, wildIdsTimeChanges, wildNow, wildSpotsInCell, wildSpotsOf } from './wildSpots'
import { addRockMark, rockMarkAge } from './rockMarks'
import { cutWild, type CutResult } from './wilds'

const T0 = Date.UTC(2026, 11, 10, 12)
const tileset = new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN)))
const WEEDS = 1
const TREE = 2
const STUMP = 3
const BIG_TREE = 4
const TWIGS = 5
const ROCK = 6
const BIG_ROCK = 7
const TRUNK = [
  { x: 5.6, y: 5.6 },
  { x: 6.4, y: 5.6 },
  { x: 6.4, y: 6.4 },
  { x: 5.6, y: 6.4 },
]

const map: GameMap = {
  widthTiles: 10,
  heightTiles: 10,
  collision: new CollisionGrid(10, 10),
  blockers: [],
  pieces: [
    { id: WEEDS, piece: WILD_FRAME.weeds, position: { x: 2.5, y: 2.5 }, footprint: [] },
    { id: TREE, piece: WILD_FRAME.smallTree, position: { x: 6, y: 6 }, footprint: TRUNK },
    { id: STUMP, piece: WILD_FRAME.stump, position: { x: 8.5, y: 8.5 }, footprint: [] },
    { id: BIG_TREE, piece: 'pinheiro', position: { x: 1.5, y: 8.5 }, footprint: [] },
    { id: TWIGS, piece: WILD_FRAME.twigs, position: { x: 4.5, y: 1.5 }, footprint: [] },
    { id: ROCK, piece: WILD_FRAME.smallRock, position: { x: 8.5, y: 2.5 }, footprint: [] },
    { id: BIG_ROCK, piece: WILD_FRAME.bigRock, position: { x: 8.5, y: 5.5 }, footprint: [] },
  ],
  spawns: new Map(),
  zones: [],
  doors: [],
}
const wilds = wildSpotsOf(map)

function farm(): FarmContext {
  const doc = createPlayerDoc({
    id: 'p',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome: 'campo', world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 1, y: 1 },
    now: T0,
  })
  return { doc, ground: new Ground(tileset, 10, 10), now: T0, wilds, random: () => 0 }
}
const at = (ctx: FarmContext, ms: number, random = ctx.random): FarmContext => ({ ...ctx, now: T0 + ms, random })
const result = (outcome: CutResult | string): CutResult => {
  if (typeof outcome === 'string') throw new Error(`refused: ${outcome}`)
  return outcome
}

const SMALL_STUMP_MS = stumpRegrowMs(WILD_FRAME.smallTree)
const SMALL_SAPLING_AT_MS = SMALL_STUMP_MS - STUMP_SAPLING_LAST_MS

describe('cutting weeds with the foice', () => {
  it('cuts weeds in one blow for 1 energy, giving capim and side-work XP', () => {
    const ctx = at(farm(), 0, () => 0.5)
    const cut = result(cutWild(ctx, WEEDS))
    expect(cut).toMatchObject({ felled: true, standing: null, drops: [{ itemId: MATERIAL_ID.capim, qty: 1 }] })
    expect(cut.xp).toBeGreaterThan(0)
    expect(ctx.doc.energy.current).toBe(99)
    expect(countOf(ctx.doc.inventory, MATERIAL_ID.capim)).toBe(1)
    expect(cutWild(ctx, WEEDS)).toBe(FARM_REFUSAL.nothingToCut)
  })

  it('strikes nothing when the Bolsa has no room for the most it could give (#410)', () => {
    const ctx = farm()
    fillBag(ctx.doc)
    expect(cutWild(ctx, TREE)).toBe(FARM_REFUSAL.bagFull)
    expect(ctx.doc.energy.current).toBe(100)
    expect(ctx.doc.wilds[TREE]).toBeUndefined()
    // One free slot holds the tree's wood, but not the weeds' capim and the seed they may hide.
    ctx.doc.inventory.pop()
    expect(cutWild(ctx, WEEDS)).toBe(FARM_REFUSAL.bagFull)
    expect(result(cutWild(ctx, TREE)).felled).toBe(false)
  })

  it('sometimes finds a seed the player has unlocked (the server rolls it)', () => {
    const ctx = at(farm(), 0, () => 0)
    // Dice: capim amount, seed odds (0 < 15 %), which seed.
    const cut = result(cutWild(ctx, WEEDS))
    expect(cut.drops[1]).toEqual({ itemId: 'semente-rabanete', qty: 1 })
  })

  it('never grows cut weeds back in place, even with a regrowth time older rules set (#148)', () => {
    const ctx = farm()
    cutWild(ctx, WEEDS)
    const spot = wilds.get(WEEDS)!
    expect(ctx.doc.wilds[WEEDS]?.regrowAt).toBeNull()
    expect(wildNow(ctx.doc, ctx.ground, spot, T0 + 365 * DAY_MS).stage).toBeNull()
    ctx.doc.wilds[WEEDS]!.regrowAt = T0 + DAY_MS
    expect(wildNow(ctx.doc, ctx.ground, spot, T0 + 2 * DAY_MS).stage).toBeNull()
  })

  it('refuses tilling or planting a cell with weeds in it (Lucas: clear it first)', () => {
    const ctx = farm()
    expect(tillPlot(ctx, 2, 2)).toBe(FARM_REFUSAL.wildInTheWay)
    // The map's own tilled cells too.
    ctx.ground.setCell(2, 2, GROUND_TERRAIN.tilled)
    addItem(ctx.doc.inventory, 'semente-rabanete', 1)
    expect(plantSeed(ctx, 2, 2, 'semente-rabanete')).toBe(FARM_REFUSAL.wildInTheWay)
    cutWild(ctx, WEEDS)
    expect(plantSeed(ctx, 2, 2, 'semente-rabanete')).toBeNull()
  })
})

describe('picking up twigs by hand', () => {
  it('needs no tool: 1 energy gives 1 lenha, and twigs fall there again later', () => {
    const ctx = farm()
    const pick = result(cutWild(ctx, TWIGS))
    expect(pick).toMatchObject({ felled: true, standing: null, drops: [{ itemId: MATERIAL_ID.lenha, qty: 1 }] })
    expect(ctx.doc.energy.current).toBe(99)
    const spot = wilds.get(TWIGS)!
    expect(wildNow(ctx.doc, ctx.ground, spot, T0 + TWIGS_REGROW_MS).stage).toBe(WILD_FRAME.twigs)
  })
})

describe('chopping with the machado', () => {
  it('fells a small tree in three blows of 2 energy, leaving its stump and 2-4 lenha', () => {
    const ctx = farm()
    expect(result(cutWild(ctx, TREE))).toMatchObject({ felled: false, hitsLeft: 2, drops: [] })
    expect(result(cutWild(ctx, TREE))).toMatchObject({ felled: false, hitsLeft: 1 })
    const felled = result(cutWild(ctx, TREE))
    expect(felled).toMatchObject({ felled: true, standing: WILD_FRAME.stump })
    expect(felled.drops).toEqual([{ itemId: MATERIAL_ID.lenha, qty: 4 }])
    expect(ctx.doc.energy.current).toBe(94)
  })

  it('gives the least wood on the prediction dice (a roll of 1)', () => {
    const ctx = at(farm(), 0, () => 1)
    cutWild(ctx, TREE)
    cutWild(ctx, TREE)
    expect(result(cutWild(ctx, TREE)).drops).toEqual([{ itemId: MATERIAL_ID.lenha, qty: 2 }])
  })

  it('lets the stump resprout into the tree unless it is pulled out, which ends the tree', () => {
    const ctx = farm()
    for (let i = 0; i < 3; i++) cutWild(ctx, TREE)
    const spot = wilds.get(TREE)!
    expect(wildNow(ctx.doc, ctx.ground, spot, T0 + SMALL_STUMP_MS).stage).toBe(WILD_FRAME.smallTree)
    cutWild(ctx, TREE)
    const pulled = result(cutWild(ctx, TREE))
    expect(pulled).toMatchObject({ felled: true, stage: WILD_FRAME.stump, standing: null })
    expect(pulled.drops[0]!.itemId).toBe(MATERIAL_ID.lenha)
    expect(wildNow(ctx.doc, ctx.ground, spot, T0 + 30 * DAY_MS).stage).toBeNull()
  })
})

describe('stumps growing back and the tree seed (#149)', () => {
  const fell = (ctx: FarmContext, id: number) => {
    while (!result(cutWild(ctx, id)).felled);
  }
  const stageAt = (ctx: FarmContext, id: number, ms: number) =>
    wildNow(ctx.doc, ctx.ground, wilds.get(id)!, T0 + ms).stage

  it('never gives a seed for felling, even on the luckiest dice', () => {
    const ctx = at(farm(), 0, () => 0)
    ctx.doc.tools.tiers.machado = 1
    for (const id of [TREE, BIG_TREE]) {
      while (true) {
        const cut = result(cutWild(ctx, id))
        if (!cut.felled) continue
        expect(cut.drops.map((drop) => drop.itemId)).toEqual([MATERIAL_ID.lenha])
        break
      }
    }
  })

  it('gives a tree seed for about half the stumps pulled out (the server rolls it)', () => {
    // Dice: lenha amount, then the seed's odds.
    const lucky = at(farm(), 0, () => 0.49)
    fell(lucky, STUMP)
    expect(countOf(lucky.doc.inventory, TREE_SEED.id)).toBe(1)
    const unlucky = at(farm(), 0, () => 0.5)
    fell(unlucky, STUMP)
    expect(countOf(unlucky.doc.inventory, TREE_SEED.id)).toBe(0)
  })

  it("gives a pine's seed for a pine's stump, with the same odds, and never another (Lucas 2026-12-27)", () => {
    const pull = (roll: number) => {
      const ctx = at(farm(), 0, () => roll)
      ctx.doc.tools.tiers.machado = 1
      fell(ctx, BIG_TREE)
      fell(ctx, BIG_TREE)
      return [PINE_SEED.id, BIG_TREE_SEED.id, TREE_SEED.id].map((id) => countOf(ctx.doc.inventory, id))
    }
    expect(pull(0.49)).toEqual([1, 0, 0])
    expect(pull(0.5)).toEqual([0, 0, 0])
  })

  it('shows the stump, then its sapling for the last 2 days, then the same tree: a big one later (Lucas 2026-12-27)', () => {
    const ctx = farm()
    ctx.doc.tools.tiers.machado = 1
    fell(ctx, TREE)
    fell(ctx, BIG_TREE)
    for (const [id, tree] of [
      [TREE, WILD_FRAME.smallTree],
      [BIG_TREE, 'pinheiro'],
    ] as const) {
      const back = stumpRegrowMs(tree)
      expect(stageAt(ctx, id, back - STUMP_SAPLING_LAST_MS - 1)).toBe(WILD_FRAME.stump)
      expect(stageAt(ctx, id, back - STUMP_SAPLING_LAST_MS)).toBe(stumpSaplingOf(tree))
      expect(stageAt(ctx, id, back - 1)).toBe(stumpSaplingOf(tree))
      expect(stageAt(ctx, id, back)).toBe(tree)
    }
    expect(stumpRegrowMs('pinheiro')).toBeGreaterThan(stumpRegrowMs(WILD_FRAME.smallTree))
  })

  it("grows the map's own stump back from the farm's first day, into a small tree", () => {
    const ctx = farm()
    expect(stageAt(ctx, STUMP, 0)).toBe(WILD_FRAME.stump)
    expect(stageAt(ctx, STUMP, SMALL_SAPLING_AT_MS)).toBe(WILD_FRAME.stumpSapling)
    expect(stageAt(ctx, STUMP, SMALL_STUMP_MS)).toBe(WILD_FRAME.smallTree)
    // Felled again, it leaves its stump, which grows back the same way.
    const later = at(ctx, SMALL_STUMP_MS)
    fell(later, STUMP)
    expect(stageAt(later, STUMP, SMALL_STUMP_MS)).toBe(WILD_FRAME.stump)
    expect(stageAt(later, STUMP, 2 * SMALL_STUMP_MS)).toBe(WILD_FRAME.smallTree)
  })

  it("brings a Mata farm's stumps back sooner, the felled ones and the map's own, the sapling 2 days before (#361)", () => {
    const ctx = farm()
    ctx.doc.farm.biome = 'mata'
    const back = stumpRegrowMs(WILD_FRAME.smallTree, BIOME_PACE.mata)
    expect(back).toBeLessThan(SMALL_STUMP_MS)
    fell(ctx, TREE)
    for (const id of [TREE, STUMP]) {
      expect(stageAt(ctx, id, back - 2 * DAY_MS - 1)).toBe(WILD_FRAME.stump)
      expect(stageAt(ctx, id, back - 2 * DAY_MS)).toBe(WILD_FRAME.stumpSapling)
      expect(stageAt(ctx, id, back)).toBe(WILD_FRAME.smallTree)
    }
  })

  it('keeps the time of a stump felled before its farm had a pace of its own (#361)', () => {
    const ctx = farm()
    ctx.doc.farm.biome = 'mata'
    ctx.doc.wilds[TREE] = { stage: WILD_FRAME.stump, hits: 0, regrowAt: T0 + SMALL_STUMP_MS, at: null }
    expect(stageAt(ctx, TREE, SMALL_SAPLING_AT_MS - 1)).toBe(WILD_FRAME.stump)
    expect(stageAt(ctx, TREE, SMALL_SAPLING_AT_MS)).toBe(WILD_FRAME.stumpSapling)
    expect(stageAt(ctx, TREE, SMALL_STUMP_MS)).toBe(WILD_FRAME.smallTree)
  })

  it("lets the room follow the map's untouched stumps as they grow", () => {
    expect(wildIdsTimeChanges(farm().doc, wilds)).toContain(STUMP)
  })

  it('keeps growing a stump struck once and left, and keeps its sapling in the doc as the stump', () => {
    const ctx = farm()
    fell(ctx, TREE)
    const sapling = at(ctx, SMALL_SAPLING_AT_MS)
    expect(result(cutWild(sapling, TREE))).toMatchObject({ felled: false, stage: WILD_FRAME.stumpSapling })
    expect(ctx.doc.wilds[TREE]).toMatchObject({ stage: WILD_FRAME.stump, hits: 1, regrowAt: T0 + SMALL_STUMP_MS })
    expect(stageAt(ctx, TREE, SMALL_STUMP_MS)).toBe(WILD_FRAME.smallTree)
    // The tree that grew back starts with no blows, and a blow on it does not bring the stump back.
    const grown = at(ctx, SMALL_STUMP_MS)
    expect(result(cutWild(grown, TREE))).toMatchObject({ felled: false, hitsLeft: 2 })
    expect(stageAt(ctx, TREE, 2 * SMALL_STUMP_MS)).toBe(WILD_FRAME.smallTree)
  })

  it('pulls a stump with its sapling like a stump, and nothing grows there again', () => {
    const ctx = at(farm(), SMALL_SAPLING_AT_MS)
    const first = result(cutWild(ctx, STUMP))
    expect(first.stage).toBe(WILD_FRAME.stumpSapling)
    expect(result(cutWild(ctx, STUMP))).toMatchObject({ felled: true, standing: null })
    expect(stageAt(ctx, STUMP, 30 * DAY_MS)).toBeNull()
  })

  it('sells the tree seed at the box for 5 réis', () => {
    expect(itemInfo(TREE_SEED.id)).toMatchObject({ name: 'Semente de aroeira', sellPrice: 5 })
    expect(isSellableItem(TREE_SEED.id)).toBe(true)
  })

  it('refuses big trees until the bronze axe', () => {
    const ctx = farm()
    expect(cutWild(ctx, BIG_TREE)).toBe(FARM_REFUSAL.toolTooWeak)
    ctx.doc.tools.tiers.machado = 1
    expect(result(cutWild(ctx, BIG_TREE)).felled).toBe(false)
  })

  it('fells sooner with a better axe: a blow less per tier above the weakest that cuts it, never under one', () => {
    const blows = (id: number, tier: number) => {
      const ctx = farm()
      ctx.doc.tools.tiers.machado = tier
      let count = 1
      while (!result(cutWild(ctx, id)).felled) count++
      return count
    }
    expect([1, 2, 3, 4].map((tier) => blows(BIG_TREE, tier))).toEqual([5, 4, 3, 2])
    expect([0, 1, 2, 3, 4].map((tier) => blows(TREE, tier))).toEqual([3, 2, 1, 1, 1])
    expect([0, 1, 4].map((tier) => blows(STUMP, tier))).toEqual([2, 1, 1])
  })

  it('brings down at the next blow a tree already struck more than the better axe needs', () => {
    const ctx = farm()
    ctx.doc.tools.tiers.machado = 1
    for (let i = 0; i < 4; i++) cutWild(ctx, BIG_TREE)
    ctx.doc.tools.tiers.machado = 4
    expect(result(cutWild(ctx, BIG_TREE)).felled).toBe(true)
  })

  it('refuses a blow without the energy for it, and pieces that are not wild', () => {
    const ctx = farm()
    ctx.doc.energy.current = 1
    expect(cutWild(ctx, TREE)).toBe(FARM_REFUSAL.noEnergy)
    expect(cutWild(ctx, 99)).toBe(FARM_REFUSAL.notWild)
  })

  it("frees the ground only when the tree's stump is pulled out", () => {
    const ctx = farm()
    const grid = new CollisionGrid(10, 10)
    const blocked = () => {
      blockFarmGround(grid, map, (piece) => {
        const spot = wilds.get(piece.id)
        const cleared = spot !== undefined && wildNow(ctx.doc, ctx.ground, spot, ctx.now).stage === null
        return cleared ? { cleared: true } : { cleared: false, at: null }
      })
      return grid.isBlockedAt(6, 6)
    }
    expect(blocked()).toBe(true)
    for (let i = 0; i < 3; i++) cutWild(ctx, TREE)
    expect(blocked()).toBe(true)
    cutWild(ctx, TREE)
    cutWild(ctx, TREE)
    expect(blocked()).toBe(false)
  })
})

describe('a wild thing the doc has moved (#146)', () => {
  const MOVED = { u: 4.5, v: 7.5 }
  const movedFarm = (): FarmContext => {
    const ctx = farm()
    ctx.doc.wilds[TREE] = { stage: WILD_FRAME.smallTree, hits: 0, regrowAt: null, at: MOVED }
    return ctx
  }

  it('stands, works and keeps its place at the new spot, and leaves the map spot', () => {
    const ctx = movedFarm()
    const spot = wilds.get(TREE)!
    expect(placedSpot(ctx.doc, spot)).toMatchObject({ position: { x: 4.5, y: 7.5 }, u: 4, v: 7 })
    expect(wildSpotsInCell(ctx.doc, wilds, 4, 7, ctx.now).map((s) => s.id)).toEqual([TREE])
    expect(wildSpotsInCell(ctx.doc, wilds, 6, 6, ctx.now)).toEqual([])
    result(cutWild(ctx, TREE))
    expect(ctx.doc.wilds[TREE]).toMatchObject({ hits: 1, at: MOVED })
  })

  it('refuses tilling the cell it stands in, not the cell the map has it in', () => {
    const ctx = movedFarm()
    expect(tillPlot(ctx, 4, 7)).toBe(FARM_REFUSAL.wildInTheWay)
    expect(tillPlot(ctx, 6, 6)).toBeNull()
  })

  it('blocks the ground where it stands now, with its footprint moved by the same step', () => {
    const ctx = movedFarm()
    const grid = new CollisionGrid(10, 10)
    blockFarmGround(grid, map, (piece) => ({ cleared: false, at: piece.id === TREE ? MOVED : null }))
    expect(grid.isBlockedAt(6, 6)).toBe(false)
    expect(grid.isBlockedAt(MOVED.u, MOVED.v)).toBe(true)
    expect(ctx.doc.wilds[TREE]?.at).toEqual(MOVED)
  })
})

describe('breaking rocks with the picareta', () => {
  it('breaks a small rock in two blows of 2 energy into 1-3 pedra, and it never comes back in place', () => {
    const ctx = farm()
    expect(result(cutWild(ctx, ROCK))).toMatchObject({ felled: false, hitsLeft: 1, drops: [] })
    const broken = result(cutWild(ctx, ROCK))
    expect(broken).toMatchObject({ felled: true, standing: null, drops: [{ itemId: MATERIAL_ID.pedra, qty: 3 }] })
    expect(ctx.doc.energy.current).toBe(96)
    const spot = wilds.get(ROCK)!
    expect(ctx.doc.wilds[ROCK]?.regrowAt).toBeNull()
    expect(ctx.doc.rockMarks).toEqual([{ id: ROCK, u: 8.5, v: 2.5, brokenAt: ctx.now }])
    expect(wildNow(ctx.doc, ctx.ground, spot, T0 + 365 * DAY_MS).stage).toBeNull()
  })

  it('ignores a regrowth time older rules set on a broken rock (#147)', () => {
    const ctx = farm()
    ctx.doc.wilds[ROCK] = { stage: null, hits: 0, regrowAt: T0 + DAY_MS, at: null }
    expect(wildNow(ctx.doc, ctx.ground, wilds.get(ROCK)!, T0 + 2 * DAY_MS).stage).toBeNull()
  })

  it('refuses big rocks until the bronze picareta (Lucas 2026-12-11: like the axe)', () => {
    const ctx = farm()
    expect(cutWild(ctx, BIG_ROCK)).toBe(FARM_REFUSAL.toolTooWeak)
    ctx.doc.tools.tiers.picareta = 1
    for (let i = 0; i < 3; i++) expect(result(cutWild(ctx, BIG_ROCK)).felled).toBe(false)
    expect(result(cutWild(ctx, BIG_ROCK)).drops).toEqual([{ itemId: MATERIAL_ID.pedra, qty: 6 }])
  })
})

describe('the mark of a broken rock', () => {
  it('lasts a day, and the next rock broken takes the old marks out of the doc', () => {
    const { doc } = farm()
    addRockMark(doc, wilds.get(ROCK)!, T0)
    expect(rockMarkAge(doc.rockMarks[0]!, T0 + DAY_MS / 2)).toBe(0.5)
    expect(rockMarkAge(doc.rockMarks[0]!, T0 + DAY_MS)).toBe(1)
    addRockMark(doc, wilds.get(BIG_ROCK)!, T0 + DAY_MS - 1)
    expect(doc.rockMarks.map((mark) => mark.id)).toEqual([ROCK, BIG_ROCK])
    addRockMark(doc, wilds.get(BIG_ROCK)!, T0 + DAY_MS)
    expect(doc.rockMarks.map((mark) => mark.id)).toEqual([BIG_ROCK, BIG_ROCK])
  })

  it('is left by rocks only, never by weeds', () => {
    const ctx = farm()
    result(cutWild(ctx, WEEDS))
    expect(ctx.doc.rockMarks).toEqual([])
  })
})
