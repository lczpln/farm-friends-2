import {
  gardenSizes,
  FORAGE,
  FORAGE_FRAMES,
  forageFrame,
  checkCut,
  cutWild,
  FARM_REFUSAL,
  TWIGS_REGROW_MS,
  storeInChest,
  takeOutOfChest,
  shipItem,
  shippingValue,
  collectShipping,
  INVENTORY,
  GROUND_TERRAIN,
  cellsOfPiece,
  withLayout,
  MAP_ID,
  MAP_SPAWN,
  reachableCells,
  reachesNear,
  PIECE_REACH_TILES,
  usePoints,
  tileKey,
  wildNow,
  parseFarmLayout,
  protectFarmScenery,
  type MapPiece,
} from '@ff2/shared'
import { beforeAll, describe, expect, it } from 'vitest'
import { loadFarmWorlds, type FarmWorlds } from './farmWorld'
import { newLayoutFarm, groundOf } from './farmLayoutFixture'

let worlds: FarmWorlds
beforeAll(async () => {
  worlds = await loadFarmWorlds()
})
const keys = (p: MapPiece) => cellsOfPiece(p).map(({ u, v }) => tileKey(u, v))

describe.each(['campo', 'mata', 'serra', 'rio'] as const)('%s foraging', (biome) => {
  it('keeps only local finds on reachable lawn and pays once after storage and regrowth', () => {
    const world = worlds.of(biome)
    const farm = newLayoutFarm(worlds, world.file)
    const id = FORAGE[biome]
    const finds = [...farm.wilds.all()].filter((s) => FORAGE_FRAMES.has(s.frame))
    expect(finds.map((s) => s.frame)).toEqual([forageFrame(id), forageFrame(id)])
    const grid = groundOf(farm)
    const reached = reachableCells(grid, world.map.spawns.get(MAP_SPAWN.farmFromVillage)!)
    for (const spot of finds) {
      expect(farm.ground.terrainOf(spot.u, spot.v)).toBe(GROUND_TERRAIN.grass)
      expect(grid.isSquareBlocked(spot.position.x, spot.position.y, 0.1)).toBe(false)
      expect(reachesNear(grid, reached, spot.position, PIECE_REACH_TILES)).toBe(true)
    }
    const spot = finds[0]!
    const well = world.map.pieces.find((p) => p.piece === 'poco')!
    const covered = structuredClone(farm.doc)
    covered.layout.moved[well.id] = spot.position
    expect(checkCut({ ...farm, doc: covered }, spot.id)).toBe(FARM_REFUSAL.nothingToCut)
    const full = structuredClone(farm.doc)
    while (full.inventory.length < INVENTORY.bagSlots)
      full.inventory.push({ itemId: 'full-' + full.inventory.length, qty: 1, quality: 0 })
    expect(cutWild({ ...farm, doc: full }, spot.id)).toBe(FARM_REFUSAL.bagFull)
    expect(full.wilds[spot.id]).toBeUndefined()
    expect(cutWild(farm, spot.id)).toMatchObject({ drops: [{ itemId: id, qty: 1 }] })
    expect(
      storeInChest(
        farm.doc,
        farm.doc.inventory.findIndex((s) => s.itemId === id),
      ),
    ).toBeNull()
    const doc = JSON.parse(JSON.stringify(farm.doc)) as typeof farm.doc
    expect(
      takeOutOfChest(
        doc,
        doc.chest.findIndex((s) => s.itemId === id),
      ),
    ).toBeNull()
    const now = farm.now + TWIGS_REGROW_MS
    expect(checkCut({ ...farm, doc, now: now - 1 }, spot.id)).toBe(FARM_REFUSAL.nothingToCut)
    doc.layout.moved[well.id] = spot.position
    expect(checkCut({ ...farm, doc, now }, spot.id)).toBe(FARM_REFUSAL.nothingToCut)
    delete doc.layout.moved[well.id]
    expect(cutWild({ ...farm, doc, now }, spot.id)).toMatchObject({ drops: [{ itemId: id, qty: 1 }] })
    expect(doc.inventory.filter((s) => s.itemId === id)).toEqual([{ itemId: id, qty: 2, quality: 0 }])
    expect(shipItem(doc, id, 2, 0, now)).toBeNull()
    expect(shippingValue(doc)).toBe(10)
    expect(collectShipping(doc, now + TWIGS_REGROW_MS)).toBe(10)
    expect(doc.shipping.lastPayout).toMatchObject({ reis: 10, items: [{ itemId: id, qty: 2 }] })
    expect(collectShipping(doc, now + TWIGS_REGROW_MS)).toBe(0)
  })
})

describe.each(['serra', 'mata'] as const)('%s farm (#588)', (biome) => {
  it('keeps shared ids, wild resources, doors, spawns and every grass cell on the common layout', () => {
    const plain = worlds.plain,
      variant = worlds.of(biome)
    expect(variant.file).toBe('farm-' + biome)
    const common = (p: MapPiece) => !p.scenery && !FORAGE_FRAMES.has(p.piece)
    expect(variant.map.pieces.filter(common)).toEqual(plain.map.pieces.filter(common))
    const resources = (world: typeof plain) => [...world.wilds.all()].filter((s) => !FORAGE_FRAMES.has(s.frame))
    expect(resources(variant)).toEqual(resources(plain))
    expect(variant.map.spawns).toEqual(plain.map.spawns)
    expect(variant.map.doors).toEqual(plain.map.doors)
    expect(variant.map.zones).toEqual(plain.map.zones)
    const a = plain.newGround(),
      b = variant.newGround()
    const cells = (g: typeof a) =>
      Array.from({ length: g.width * g.height }, (_, i) => g.terrainOf(i % g.width, Math.floor(i / g.width)))
    expect(cells(b)).toEqual(cells(a))
    expect(cells(b)).not.toContain(GROUND_TERRAIN.water)
  })
  it('blocks only free edge cells, with paths open at every garden size', () => {
    const variant = worlds.of(biome)
    const farm = newLayoutFarm(worlds, variant.file)
    const occupied = new Set(variant.map.pieces.filter((p) => !p.scenery && p.footprint.length).flatMap(keys))
    const scenery = variant.map.pieces.filter((p) => p.scenery)
    expect(scenery.length).toBeGreaterThan(0)
    protectFarmScenery(farm)
    expect(farm.doc.layout.hiddenScenery).toEqual([])
    const grid = groundOf(farm)
    for (const p of scenery) {
      expect(p.footprint.length).toBeGreaterThan(0)
      expect(grid.isSquareBlocked(p.position.x, p.position.y, 0.1)).toBe(true)
      for (const key of keys(p)) {
        expect(occupied.has(key), p.piece + ' ' + key).toBe(false)
        occupied.add(key)
      }
    }
    const gate = variant.map.spawns.get(MAP_SPAWN.farmFromVillage)!
    for (const size of gardenSizes()) {
      farm.doc.garden = size
      const collision = groundOf(farm)
      const reached = reachableCells(collision, gate)
      for (const point of usePoints(farm, variant.map))
        expect(reachesNear(collision, reached, point, PIECE_REACH_TILES)).toBe(true)
    }
  })
  it('preserves saved cuts, crops, moves and placements on both sides of a reload', () => {
    const farm = newLayoutFarm(worlds, worlds.of(biome).file)
    const { doc, wilds } = farm
    const map = wilds.map!
    const [a, b, c, d] = map.pieces.filter((p) => p.scenery)
    const tree = [...wilds.all()].find((s) => s.frame === 'arvore')!
    const box = map.pieces.find((p) => p.piece === 'caixote')!
    doc.wilds[tree.id] = { stage: null, hits: 0, regrowAt: null, at: null }
    doc.layout.moved[box.id] = a!.position
    doc.layout.placed.push({
      frame: 'fogueira',
      id: doc.layout.nextPlacedId++,
      position: b!.position,
      map: MAP_ID.farm,
    })
    doc.tiles[keys(c!)[0]!] = {
      tilled: true,
      wetUntil: 0,
      crop: { cropId: 'cenoura', plantedAt: farm.now, grownMs: 0, checkedAt: farm.now },
    }
    doc.location = { mapId: MAP_ID.farm, ...d!.position }
    const before = structuredClone(doc)
    protectFarmScenery(farm)
    const saved = JSON.stringify(doc)
    const reloaded = JSON.parse(saved)
    protectFarmScenery({ ...farm, doc: reloaded })
    expect(JSON.stringify(reloaded)).toBe(saved)
    expect(reloaded.tiles).toEqual(before.tiles)
    expect(reloaded.layout.placed).toEqual(before.layout.placed)
    expect(reloaded.layout.moved).toEqual(before.layout.moved)
    expect(wildNow(reloaded, farm.ground, tree, farm.now).stage).toBeNull()
    expect(reloaded.layout.hiddenScenery.length).toBeLessThan(map.pieces.filter((p) => p.scenery).length)
    const laid = withLayout(map, parseFarmLayout(JSON.stringify(reloaded.layout)))
    expect(laid.pieces.find((p) => p.id === box.id)?.position).toEqual(a!.position)
    for (const p of [a, b, c, d]) expect(laid.pieces.some((piece) => piece.id === p!.id)).toBe(false)
  })
})
