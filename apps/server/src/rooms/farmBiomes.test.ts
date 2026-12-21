import {
  gardenSizes,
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

describe.each(['serra', 'mata'] as const)('%s farm (#588)', (biome) => {
  it('keeps shared ids, wild resources, doors, spawns and every grass cell on the common layout', () => {
    const plain = worlds.plain,
      variant = worlds.of(biome)
    expect(variant.file).toBe('farm-' + biome)
    expect(variant.map.pieces.filter((p) => !p.scenery)).toEqual(plain.map.pieces)
    expect([...variant.wilds.all()]).toEqual([...plain.wilds.all()])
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
