import { describe, expect, it } from 'vitest'
import { defaultStarterLook } from '../account'
import { CollisionGrid } from '../collision/CollisionGrid'
import { INVENTORY } from '../constants/inventory'
import { DAY_MS, HOUR_MS } from '../constants/time'
import { FARM_REFUSAL } from '../farming/plots'
import { GROUND_TERRAIN } from '../ground/constants'
import { Ground } from '../ground/Ground'
import { GroundTileset } from '../ground/GroundTileset'
import { makeTestTilesetData } from '../ground/testTileset'
import { addItem, countOf } from '../inventory/inventory'
import { ORCHARD } from '../items/treeSapling'
import { MATERIAL_ID } from '../items/materials'
import { TREE_SEED } from '../items/treeSeed'
import type { GameMap } from '../maps/GameMap'
import { createPlayerDoc } from '../player/createPlayerDoc'
import { cloneDoc } from '../player/PlayerDoc'
import { FRUIT_TREE_SPACING } from '../wilds/treeRoom'
import { checkPlantTree, plantTree, TREE_PLANT_ENERGY } from '../wilds/treePlanting'
import { cutWild } from '../wilds/wilds'
import { TREE_SEED_TREE, WILD_FRAME, wildSheetOf } from '../wilds/wildSheets'
import { wildNow, wildSpotOf, wildSpotsOf } from '../wilds/wildSpots'
import { checkPlace } from './placeRules'
import { parsePlayerCommand, isVisitorCommand } from './farmCommand'
import { executeFarmCommand, replayFarmCommand } from './farmState'
import { repairsView } from '../repairs/repairPieces'
import { collectSapling, startNursery, buySapling } from './nursery'

const now = Date.UTC(2026, 11, 26, 1)
const ready = now + 6 * HOUR_MS
const map: GameMap = {
  widthTiles: 24,
  heightTiles: 24,
  collision: new CollisionGrid(24, 24),
  blockers: [],
  spawns: new Map(),
  zones: [],
  doors: [],
  pieces: [
    { id: 1, piece: 'viveiro_quebrada', position: { x: 5, y: 5 }, footprint: [] },
    {
      id: 2,
      piece: TREE_SEED_TREE,
      position: { x: 7.5, y: 7.5 },
      footprint: [
        { x: 7.3, y: 7.3 },
        { x: 7.7, y: 7.3 },
        { x: 7.7, y: 7.7 },
        { x: 7.3, y: 7.7 },
      ],
    },
  ],
}
function farm(biome: 'campo' | 'mata' = 'campo') {
  const doc = createPlayerDoc({
    id: 'owner',
    look: defaultStarterLook('mulher'),
    farm: { name: 'Sítio', biome, world: { x: 0, y: 0 } },
    spawn: { mapId: 'farm', x: 5, y: 6 },
    now,
  })
  doc.wallet.reis = 500_000
  doc.progress.level = 33
  doc.repairs.viveiro = 1
  const ground = new Ground(new GroundTileset(makeTestTilesetData(Object.values(GROUND_TERRAIN))), 24, 24)
  return { doc, ground, now, actor: doc.id, position: { x: 5, y: 6 }, map, wilds: wildSpotsOf(map) }
}

const orange = ORCHARD[2]
const noon = Date.UTC(2026, 11, 26, 15)
describe('fruit nursery (#269)', () => {
  it('checks village hours, proximity, level and fair price', () => {
    const ctx = farm()
    const { doc } = ctx
    const { sapling, fair } = orange
    const buy = () => buySapling(doc, sapling, noon, true)
    expect(buySapling(doc, sapling, noon, false)).toBe(FARM_REFUSAL.locked)
    expect(buySapling(doc, sapling, now, true)).toBe(FARM_REFUSAL.locked)
    doc.progress.level = 21
    expect(buy()).toBe(FARM_REFUSAL.locked)
    doc.progress.level = 33
    doc.wallet.reis = fair - 1
    expect(buy()).toBe(FARM_REFUSAL.notEnoughMoney)
    doc.wallet.reis = fair
    expect(buy()).toBeNull()
    expect(doc.wallet.reis).toBe(0)
  })
  it.each(ORCHARD)('buys, propagates and plants $tree past the former species and combined limits', (t) => {
    const ctx = farm()
    const { doc } = ctx
    const { sapling, fruit, fair } = t
    addItem(doc.chest, sapling, 25)
    addItem(doc.inventory, fruit, 2, 1)
    expect(startNursery(ctx, fruit, 1)).toBeNull()
    const count = 8
    doc.wallet.reis = count * fair
    for (let i = 0; i < count; i++) expect(buySapling(doc, sapling, noon, true)).toBeNull()
    expect(doc.wallet.reis).toBe(0)
    ctx.now = ready
    expect(collectSapling(ctx, sapling)).toBeNull()
    for (const u of [3, 9, 15]) {
      for (const v of [3, 9, 15]) expect(typeof plantTree(ctx, u, v, sapling)).toBe('number')
    }
    expect(countOf(doc.inventory, sapling)).toBe(0)
    expect(startNursery(ctx, fruit, 1)).toBeNull()
    expect(countOf(doc.inventory, fruit, 1)).toBe(0)
    expect(doc.wallet.reis).toBe(0)
  })
  it('requires repair, matching ingredients, owner, proximity and a known species', () => {
    const ctx = farm()
    const { doc } = ctx
    const { fruit, sapling } = orange
    const begin = () => startNursery(ctx, fruit, 1)
    addItem(doc.inventory, fruit, 1)
    expect(begin()).toBe(FARM_REFUSAL.notEnoughItems)
    addItem(doc.inventory, fruit, 1, 1)
    delete doc.repairs.viveiro
    expect(begin()).toBe(FARM_REFUSAL.locked)
    doc.repairs.viveiro = 1
    doc.progress.level = 32
    expect(begin()).toBe(FARM_REFUSAL.locked)
    doc.progress.level = 33
    for (const cmd of [
      { type: 'fazerMuda', fruit, quality: 1 },
      { type: 'pegarMuda', sapling },
    ] as const) {
      expect(parsePlayerCommand(cmd)).toEqual(cmd)
      expect(isVisitorCommand(cmd)).toBe(false)
      expect(checkPlace(map, { x: 16, y: 16 }, cmd)).toBe('too-far')
      expect(checkPlace(map, ctx.position, cmd)).toBeNull()
    }
    for (const cmd of [
      { type: 'plantTree', sapling: true, u: 13, v: 13 },
      { type: 'fazerMuda', fruit: TREE_SEED.id, quality: 0 },
      { type: 'pegarMuda', sapling: 'muda-arvore' },
    ])
      expect(parsePlayerCommand(cmd)).toBeNull()
    doc.wallet.reis = 0
    expect(begin()).toBeNull()
    expect(countOf(doc.inventory, fruit, 1)).toBe(0)
    expect(countOf(doc.inventory, fruit)).toBe(1)
    expect(doc.wallet.reis).toBe(0)
  })
  it('finishes offline, keeps the job on full bags and consumes and claims only once', () => {
    const ctx = farm()
    const { fruit, sapling } = orange
    addItem(ctx.doc.inventory, fruit, 2, 1)
    expect(startNursery(ctx, fruit, 1)).toBeNull()
    expect(repairsView(ctx.doc, now).nursery).toEqual({ startedAt: now, readyAt: ready, sapling })
    const loaded = { ...ctx, doc: cloneDoc(ctx.doc), now: ready }
    expect(startNursery(loaded, fruit, 1)).toBe(FARM_REFUSAL.workBusy)
    expect(countOf(loaded.doc.inventory, fruit, 1)).toBe(1)
    expect(collectSapling({ ...loaded, now: ready - 1 }, sapling)).toBe(FARM_REFUSAL.tooSoon)
    expect(collectSapling(loaded, ORCHARD[0].sapling)).toBe(FARM_REFUSAL.locked)
    while (loaded.doc.inventory.length < INVENTORY.bagSlots) addItem(loaded.doc.inventory, 'pedra', INVENTORY.stackMax)
    expect(collectSapling(loaded, sapling)).toBe(FARM_REFUSAL.bagFull)
    expect(buySapling(loaded.doc, ORCHARD[0].sapling, noon, true)).toBe(FARM_REFUSAL.bagFull)
    loaded.doc.inventory.pop()
    expect(collectSapling(loaded, sapling)).toBeNull()
    expect(collectSapling(loaded, sapling)).toBe(FARM_REFUSAL.locked)
    expect(countOf(loaded.doc.inventory, sapling)).toBe(1)
    expect(loaded.doc.wallet.reis).toBe(500_000)
  })
  it('rejects absent saplings, blocked ground, queued neighbours and empty energy without loss', () => {
    const ctx = farm()
    addItem(ctx.doc.inventory, TREE_SEED.id, 1)
    expect(plantTree(ctx, 13, 13, orange.sapling)).toBe(FARM_REFUSAL.noSeed)
    addItem(ctx.doc.inventory, orange.sapling, 1)
    const before = cloneDoc(ctx.doc)
    expect(plantTree(ctx, 7, 7, orange.sapling)).toBe(FARM_REFUSAL.noRoomForTree)
    expect(checkPlantTree(ctx, 13, 13, [{ u: 13, v: 14 }], orange.sapling)).toBe(FARM_REFUSAL.noRoomForTree)
    expect(ctx.doc).toEqual(before)
    ctx.doc.energy.current = 0
    expect(plantTree(ctx, 13, 13, orange.sapling)).toBe(FARM_REFUSAL.noEnergy)
    expect(ctx.doc.inventory).toEqual(before.inventory)
    expect(ctx.doc.wilds).toEqual(before.wilds)
  })

  it('checks queued, growing, mature and harvested fruit trees across species, but allows common trees nearby', () => {
    const ctx = farm()
    const { doc } = ctx
    const grape = ORCHARD[0]
    addItem(doc.inventory, orange.sapling, 1)
    addItem(doc.inventory, grape.sapling, 2)
    addItem(doc.inventory, TREE_SEED.id, 1)
    const p = { u: 12, v: 12, seedId: orange.sapling }
    const far = p.u + FRUIT_TREE_SPACING
    const near = far - 1
    expect(checkPlantTree(ctx, near, near, [p], grape.sapling)).toBe(FARM_REFUSAL.fruitTreesTooClose)
    expect(checkPlantTree(ctx, far, p.v, [p], grape.sapling)).toBeNull()
    expect(checkPlantTree(ctx, near, near, [{ ...p, seedId: TREE_SEED.id }], grape.sapling)).toBeNull()
    const id = plantTree(ctx, p.u, p.v, orange.sapling)
    if (typeof id !== 'number') throw Error('expected tree')
    const denied = () => {
      const before = cloneDoc(doc)
      expect(plantTree(ctx, near, near, grape.sapling)).toBe(FARM_REFUSAL.fruitTreesTooClose)
      expect(doc).toEqual(before)
    }
    denied()
    expect(plantTree(ctx, p.u + 1, p.v)).toBe(FARM_REFUSAL.noRoomForTree)
    expect(typeof plantTree(ctx, p.u + 1, p.v + 1)).toBe('number')
    ctx.now += orange.first * DAY_MS
    denied()
    const before = doc.energy.current
    expect(cutWild(ctx, id)).toMatchObject({ drops: [{ itemId: orange.fruit, qty: orange.units }] })
    expect(doc.energy.current).toBe(before)
    denied()
    expect(typeof plantTree(ctx, far, p.v, grape.sapling)).toBe('number')
  })

  it('keeps the adult footprint off occupied ground, including its edges in a queued preview', () => {
    const ctx = farm()
    const t = ORCHARD[0]
    const footprints = new Map([
      [
        t.tree,
        [
          { x: -0.6, y: -0.1 },
          { x: 0.6, y: -0.1 },
          { x: 0.6, y: 0.1 },
          { x: -0.6, y: 0.1 },
        ],
      ],
    ])
    ctx.wilds = wildSpotsOf({ ...map, footprints })
    addItem(ctx.doc.inventory, t.sapling, 1)
    addItem(ctx.doc.inventory, TREE_SEED.id, 1)
    expect(plantTree(ctx, 1, 12, t.sapling)).toBe(FARM_REFUSAL.noRoomForTree)
    expect(checkPlantTree(ctx, 13, 12, [{ u: 12, v: 12, seedId: t.sapling }])).toBe(FARM_REFUSAL.noRoomForTree)
    const corridor = cloneDoc(ctx.doc)
    // A line of mature trunks leaves the three central squares open.
    for (let u = 0; u < map.widthTiles; u++) {
      if (Math.abs(u - 12) <= 1) continue
      corridor.wilds[corridor.wildGrowth.nextId++] = {
        stage: TREE_SEED_TREE,
        hits: 0,
        regrowAt: null,
        at: { u: u + 0.5, v: 12.5 },
      }
    }
    expect(checkPlantTree({ ...ctx, doc: corridor }, 12, 12)).toBeNull()
    expect(plantTree({ ...ctx, doc: corridor }, 12, 12, t.sapling)).toBe(FARM_REFUSAL.closesTheWay)
    expect(typeof plantTree(ctx, 12, 12, t.sapling)).toBe('number')
    expect(plantTree(ctx, 13, 12)).toBe(FARM_REFUSAL.noRoomForTree)
    expect(countOf(ctx.doc.inventory, TREE_SEED.id)).toBe(1)
  })

  it('normal seeds remain unchanged', () => {
    const ctx = farm()
    addItem(ctx.doc.inventory, TREE_SEED.id, 1)
    const id = plantTree(ctx, 13, 13)
    expect(ctx.doc.wilds[id]?.stage).toBe(WILD_FRAME.seedHole)
  })
  it('keeps the ripening season for quality, uses pickup date for regrowth and replays one lot', () => {
    const ctx = farm()
    const ripe = Date.UTC(2027, 0, 31, 15)
    const pickup = ripe + DAY_MS
    ctx.now = ripe - orange.first * DAY_MS
    addItem(ctx.doc.inventory, orange.sapling, 1)
    const pieceId = plantTree(ctx, 13, 13, orange.sapling)
    if (typeof pieceId !== 'number') throw Error('expected tree')
    const client = { ...farm(), doc: cloneDoc(ctx.doc) }
    const { applied, outcome } = executeFarmCommand(ctx, { type: 'cut', pieceId }, pickup, undefined, () => 0)
    expect(applied.rolls).toEqual([0])
    expect(countOf(ctx.doc.inventory, orange.fruit, 2)).toBe(orange.units)
    expect(ctx.doc.wilds[pieceId]?.regrowAt).toBe(pickup + orange.interval * DAY_MS)
    expect(replayFarmCommand(client, JSON.parse(JSON.stringify(applied)))).toEqual(outcome)
    expect(client.doc).toEqual(ctx.doc)
  })

  it.each(ORCHARD)('collects $tree once, no reseeding or rerolling on a full bag, no lost quality on reload', (t) => {
    for (const slow of [false, true]) {
      const ctx = farm()
      const target = Array.from({ length: 12 }, (_, m) => m + 1).find(
        (m) => (t.months as readonly number[]).includes(m) !== slow,
      )!
      const ripe = Date.UTC(2027, target - 1, 15, 12)
      ctx.now = ripe - t.first * DAY_MS
      addItem(ctx.doc.inventory, t.sapling, 1)
      const energy = ctx.doc.energy.current
      const command = { type: 'plantTree', u: 13, v: 13, sapling: t.sapling } as const
      expect(parsePlayerCommand(command)).toEqual(command)
      const id = executeFarmCommand(ctx, command, ctx.now).outcome.planted
      if (typeof id !== 'number') throw Error('expected id')
      expect(ctx.doc.energy.current).toBe(energy - TREE_PLANT_ENERGY)
      const stage = (at: number) => wildNow(ctx.doc, ctx.ground, wildSpotOf(ctx.doc, ctx.wilds, id, at)!, at).stage
      expect(stage(ctx.now)).toBe(t.tree + '_muda')
      expect(stage(ripe - 1)).not.toBe(t.tree)
      expect(stage(ripe)).toBe(t.tree)
      let rolls = 0
      const pick = () =>
        cutWild(
          {
            ...ctx,
            random: () => {
              rolls++
              return 0
            },
          },
          id,
        )
      ctx.now = ripe - 1
      expect(pick()).toBe(FARM_REFUSAL.notRipe)
      ctx.now = ripe
      while (ctx.doc.inventory.length < INVENTORY.bagSlots) addItem(ctx.doc.inventory, 'pedra', INVENTORY.stackMax)
      expect(pick()).toBe(FARM_REFUSAL.bagFull)
      expect(rolls).toBe(0)
      ctx.doc = cloneDoc(ctx.doc)
      ctx.doc.inventory.pop()
      expect(pick()).toMatchObject({ drops: [{ itemId: t.fruit, qty: t.units }] })
      expect(countOf(ctx.doc.inventory, t.fruit, slow ? 2 : 3)).toBe(t.units)
      expect(ctx.doc.wilds[id]?.regrowAt).toBe(ripe + t.interval * DAY_MS * (slow ? 3 : 1))
      expect(pick()).toBe(FARM_REFUSAL.notRipe)
      expect(rolls).toBe(1)
    }
  })

  describe('cutting one down (Lucas 2026-12-28)', () => {
    const fell = (ctx: ReturnType<typeof farm>, pieceId: number) =>
      executeFarmCommand(ctx, { type: 'cut', pieceId, fells: true }, ctx.now, undefined, () => 0).outcome
    const planted = (t: (typeof ORCHARD)[number]) => {
      const ctx = farm()
      addItem(ctx.doc.inventory, t.sapling, 1)
      const id = plantTree(ctx, 13, 13, t.sapling)
      if (typeof id !== 'number') throw Error('expected tree')
      return { ctx, id, ripe: ctx.now + t.first * DAY_MS }
    }

    it.each(ORCHARD)('gives the $tree sapling back at one blow while it is young, with no wood', (t) => {
      const { ctx, id } = planted(t)
      const energy = ctx.doc.energy.current
      const { cut } = fell(ctx, id)
      expect(cut).toMatchObject({ felled: true, standing: null, drops: [{ itemId: t.sapling, qty: 1 }] })
      expect(countOf(ctx.doc.inventory, t.sapling)).toBe(1)
      expect(ctx.doc.energy.current).toBe(energy - wildSheetOf(TREE_SEED_TREE)!.energyPerHit)
      expect(ctx.doc.wilds[id]).toBeUndefined()
      expect(plantTree(ctx, 13, 13, t.sapling)).toEqual(expect.any(Number))
    })

    it.each(ORCHARD)('fells a grown $tree as a small tree, by the root, growing on between blows', (t) => {
      const { ctx, id, ripe } = planted(t)
      ctx.now = ripe - 1
      const first = fell(ctx, id)
      expect(first.cut).toMatchObject({ felled: false, hitsLeft: 2, drops: [] })
      expect(ctx.doc.wilds[id]?.regrowAt).toBe(ripe)
      fell(ctx, id)
      expect(fell(ctx, id).cut).toMatchObject({
        felled: true,
        standing: null,
        drops: [
          { itemId: MATERIAL_ID.lenha, qty: expect.any(Number) },
          { itemId: t.sapling, qty: 1 },
        ],
      })
      expect(ctx.doc.wilds[id]).toBeUndefined()
    })

    it('never takes a tree with ripe fruit on it, and picking heals the blows', () => {
      const { ctx, id, ripe } = planted(orange)
      ctx.now = ripe - 1
      fell(ctx, id)
      ctx.now = ripe
      expect(fell(ctx, id).refusal).toBe(FARM_REFUSAL.fruitOnTree)
      cutWild(ctx, id)
      expect(ctx.doc.wilds[id]?.hits).toBe(0)
    })

    it('leaves the tree alone when the Bolsa has no room for its sapling', () => {
      const { ctx, id } = planted(orange)
      while (ctx.doc.inventory.length < INVENTORY.bagSlots) addItem(ctx.doc.inventory, 'pedra', INVENTORY.stackMax)
      const energy = ctx.doc.energy.current
      expect(fell(ctx, id).refusal).toBe(FARM_REFUSAL.bagFull)
      expect(ctx.doc.energy.current).toBe(energy)
    })

    it('reads the axe off the message, and only a plain yes', () => {
      expect(parsePlayerCommand({ type: 'cut', pieceId: 7, fells: true })).toEqual({
        type: 'cut',
        pieceId: 7,
        fells: true,
      })
      expect(parsePlayerCommand({ type: 'cut', pieceId: 7, fells: 'yes' })).toEqual({ type: 'cut', pieceId: 7 })
    })
  })
})
