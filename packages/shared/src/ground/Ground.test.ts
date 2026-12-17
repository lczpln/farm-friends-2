import { describe, expect, it } from 'vitest'
import { GROUND_STATE, GROUND_TERRAIN, SOIL_WATER } from './constants'
import { Ground } from './Ground'
import { GroundTileset } from './GroundTileset'
import { makeTestTilesetData } from './testTileset'

const TERRAINS = [GROUND_TERRAIN.path, GROUND_TERRAIN.tilled, GROUND_TERRAIN.grass]
const tileset = new GroundTileset(makeTestTilesetData(TERRAINS))
const GRASS = tileset.terrainNumber(GROUND_TERRAIN.grass)
const TILLED = tileset.terrainNumber(GROUND_TERRAIN.tilled)

describe('GroundTileset', () => {
  it('picks the tile for the corners at the cell place in the period block', () => {
    const corners = [GRASS, GRASS, GRASS, GRASS]
    const atOrigin = tileset.tileFor(corners, 0, 0)
    expect(tileset.tileFor(corners, 2, 4)).toBe(atOrigin)
    expect(tileset.tileFor(corners, 1, 0)).not.toBe(atOrigin)
    expect(tileset.tileFor(corners, -1, 0)).toBe(tileset.tileFor(corners, 1, 0))
  })

  it('has no tile for three terrains in one cell', () => {
    expect(tileset.tileFor([0, 1, 2, 2], 0, 0)).toBe(-1)
  })

  it('swaps a tile for its state tile', () => {
    const corners = [TILLED, TILLED, TILLED, TILLED]
    const dry = tileset.tileFor(corners, 0, 0)
    const wet = tileset.tileFor(corners, 0, 0, 'molhada')
    expect(wet).not.toBe(dry)
    expect(tileset.tileFor([GRASS, GRASS, GRASS, GRASS], 0, 0, 'molhada')).toBe(
      tileset.tileFor([GRASS, GRASS, GRASS, GRASS], 0, 0),
    )
  })
})

describe('Ground', () => {
  it('shows the upper terrain of a lower side corners, as the map edge bank draws it', () => {
    const ground = new Ground(tileset, 4, 4)
    // cell (1, 3) tilled shows tilled soil; its left neighbour shares one corner of that side: grass lies over it
    expect(ground.setCell(1, 3, GROUND_TERRAIN.tilled)).toBe(true)
    expect(ground.sideTerrain(1, 3, 'left')).toBe(GROUND_TERRAIN.tilled)
    expect(ground.sideTerrain(0, 3, 'left')).toBe(GROUND_TERRAIN.grass)
    const path = new Ground(tileset, 4, 4, GROUND_TERRAIN.path)
    expect(path.sideTerrain(3, 3, 'right')).toBe(GROUND_TERRAIN.path)
  })

  it('tills a cell: its four corners change, so the neighbours get borders', () => {
    const ground = new Ground(tileset, 5, 5)
    expect(ground.setCell(2, 2, GROUND_TERRAIN.tilled)).toBe(true)
    expect(ground.terrainOf(2, 2)).toBe(GROUND_TERRAIN.tilled)
    expect(ground.terrainOf(1, 2)).toBeUndefined()
    expect(ground.terrainOf(0, 0)).toBe(GROUND_TERRAIN.grass)
    for (let v = 0; v < 5; v++) for (let u = 0; u < 5; u++) expect(ground.tileAt(u, v)).toBeGreaterThanOrEqual(0)
  })

  it('refuses a change that would put three terrains in one cell', () => {
    const ground = new Ground(tileset, 5, 5)
    ground.setCell(1, 2, GROUND_TERRAIN.path)
    expect(ground.canSetCell(2, 2, GROUND_TERRAIN.tilled)).toBe(false)
    expect(ground.setCell(2, 2, GROUND_TERRAIN.tilled)).toBe(false)
    expect(ground.terrainOf(2, 2)).toBeUndefined()
    // One grass cell between them is not enough (the diagonal neighbours meet all three); two are.
    expect(ground.setCell(3, 2, GROUND_TERRAIN.tilled)).toBe(false)
    expect(ground.setCell(4, 2, GROUND_TERRAIN.tilled)).toBe(true)
  })

  it('waters only tilled cells, and the wet look spreads to the border tiles touching them', () => {
    const ground = new Ground(tileset, 5, 5)
    ground.setCell(2, 2, GROUND_TERRAIN.tilled)
    const dryBorder = ground.tileAt(1, 2)
    expect(ground.setWater(0, 0, SOIL_WATER.wet)).toBe(false)
    expect(ground.setWater(2, 2, SOIL_WATER.wet)).toBe(true)
    expect(ground.isWet(2, 2)).toBe(true)
    expect(ground.tileAt(1, 2)).not.toBe(dryBorder)
    expect(ground.tileAt(0, 0)).toBe(new Ground(tileset, 5, 5).tileAt(0, 0))
  })

  it('keeps neighbouring dry plots dry when an adjacent or diagonal plot is watered, while keeping grass fringes wet', () => {
    const ground = new Ground(tileset, 6, 6)
    ground.setCell(2, 2, GROUND_TERRAIN.tilled)
    ground.setCell(3, 2, GROUND_TERRAIN.tilled)
    ground.setCell(3, 3, GROUND_TERRAIN.tilled)

    const dryWatered = ground.tileAt(2, 2)
    const drySidePlot = ground.tileAt(3, 2)
    const dryDiagonalPlot = ground.tileAt(3, 3)
    const dryGrassSide = ground.tileAt(1, 2)
    const dryGrassCorner = ground.tileAt(1, 1)
    const dryFarBorder = ground.tileAt(4, 2)

    expect(ground.setWater(2, 2, SOIL_WATER.wet)).toBe(true)

    expect(ground.tileAt(2, 2)).not.toBe(dryWatered)
    expect(ground.tileAt(3, 2)).toBe(drySidePlot)
    expect(ground.tileAt(3, 3)).toBe(dryDiagonalPlot)
    expect(ground.tileAt(1, 2)).not.toBe(dryGrassSide)
    expect(ground.tileAt(1, 1)).not.toBe(dryGrassCorner)
    expect(ground.tileAt(4, 2)).toBe(dryFarBorder)
  })

  it('shows a drying plot in its own tile, its grass border drying, and the wetter plot on a shared border', () => {
    const ground = new Ground(tileset, 8, 6)
    ground.setCell(2, 2, GROUND_TERRAIN.tilled)
    ground.setCell(3, 2, GROUND_TERRAIN.tilled)
    const tilled = [TILLED, TILLED, TILLED, TILLED]
    const dryBorder = ground.tileAt(1, 2)

    expect(ground.setWater(2, 2, SOIL_WATER.drying)).toBe(true)
    expect(ground.waterAt(2, 2)).toBe(SOIL_WATER.drying)
    expect(ground.isWet(2, 2)).toBe(false)
    expect(ground.tileAt(2, 2)).toBe(tileset.tileFor(tilled, 2, 2, GROUND_STATE.drying))
    expect(ground.tileAt(2, 2)).not.toBe(tileset.tileFor(tilled, 2, 2))
    expect(ground.tileAt(2, 2)).not.toBe(tileset.tileFor(tilled, 2, 2, GROUND_STATE.wet))
    // The grass cell on its left: its right and bottom corners are the plot's.
    expect(ground.tileAt(1, 2)).toBe(tileset.tileFor([GRASS, TILLED, GRASS, TILLED], 1, 2, GROUND_STATE.drying))
    expect(ground.tileAt(1, 2)).not.toBe(dryBorder)

    // The grass row above touches both plots: it shows the wetter one.
    ground.setWater(3, 2, SOIL_WATER.wet)
    const above = ground.tileAt(2, 1)
    ground.setWater(3, 2, SOIL_WATER.dry)
    expect(above).not.toBe(ground.tileAt(2, 1))
  })

  it('gives a neighbouring plot neither the drying nor the wet look (#119 holds for drying)', () => {
    const ground = new Ground(tileset, 6, 6)
    ground.setCell(2, 2, GROUND_TERRAIN.tilled)
    ground.setCell(3, 2, GROUND_TERRAIN.tilled)
    ground.setCell(3, 3, GROUND_TERRAIN.tilled)
    const drySide = ground.tileAt(3, 2)
    const dryDiagonal = ground.tileAt(3, 3)
    for (const water of [SOIL_WATER.drying, SOIL_WATER.wet]) {
      ground.setWater(2, 2, water)
      expect(ground.tileAt(3, 2)).toBe(drySide)
      expect(ground.tileAt(3, 3)).toBe(dryDiagonal)
    }
    // A drying plot beside a wet one keeps its own drying look.
    ground.setWater(3, 2, SOIL_WATER.drying)
    expect(ground.tileAt(3, 2)).toBe(tileset.tileFor([TILLED, TILLED, TILLED, TILLED], 3, 2, GROUND_STATE.drying))
  })

  it('reads corners back from laid tiles and reports cells that disagree', () => {
    const source = new Ground(tileset, 4, 3)
    source.setCell(1, 1, GROUND_TERRAIN.tilled)
    const tiles = Array.from({ length: 12 }, (_, i) => source.tileAt(i % 4, Math.floor(i / 4)))
    const problems: string[] = []
    const copy = Ground.fromTiles(tileset, 4, 3, tiles, problems)
    expect(problems).toEqual([])
    expect(copy.terrainOf(1, 1)).toBe(GROUND_TERRAIN.tilled)
    expect(copy.terrainOf(0, 0)).toBeUndefined()

    tiles[0] = tileset.tileFor([TILLED, TILLED, TILLED, TILLED], 0, 0)
    Ground.fromTiles(tileset, 4, 3, tiles, problems)
    expect(problems.length).toBeGreaterThan(0)
  })
})
