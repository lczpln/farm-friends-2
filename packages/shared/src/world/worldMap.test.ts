import { describe, expect, it } from 'vitest'
import { BIOMES, type Biome } from '../account/biomes'
import type { FarmInfo, WorldPoint } from '../player/PlayerDoc'
import { placeFarm } from './farmPlacement'
import { relocateOldFarms } from './farmRelocation'
import { FARM_MIN_GAP_KM, VILLAGE_CELL, WORLD_COLS, WORLD_ROWS, WORLD_VERSION } from './worldConstants'
import {
  MORRO_POINT,
  RIVER_POINT,
  VILLAGE_POINT,
  WORLD_CELLS,
  blockCells,
  cellAt,
  cellAtIndex,
  hillCells,
  isInBlock,
} from './worldMap'

/** The owner's drawn world, cell for cell, as #299 pins it. */
const SNAPSHOT = [
  '................................',
  '................................',
  '................~~MMM...........',
  '................~~MMM...........',
  '.........SSS....~.MMM...........',
  '.........SSS....~.MMM...........',
  '.........SSS....~.MMM...........',
  '.........ccc...~~.MMM...........',
  '.........ccc.VVV~.MMM...........',
  '.........rrr.VVV~.MMM...........',
  '.........rrr.VVV~.MMM...........',
  '.........rrr....~.MMM...........',
  '.........mmm....~.MMM...........',
  '.........mmm....~~MMM...........',
  '................~~MMM...........',
  '................~~MMM...........',
  '................~~MMM...........',
  '................................',
  '................................',
  '................................',
]

const BLOCK_LETTER: Record<Biome, string> = { serra: 'S', campo: 'c', rio: 'r', mata: 'm' }

function letterOf(x: number, y: number): string {
  const cell = cellAtIndex(x, y)
  if (!cell) throw new Error(`no cell ${x},${y}`)
  if (cell.place === 'hill') return 'M'
  if (cell.place === 'block') return BLOCK_LETTER[cell.biome]
  if (cell.place === 'village') return 'V'
  if (cell.place === 'stream') return '~'
  return '.'
}

function minGap(points: readonly WorldPoint[]): number {
  let gap = Number.POSITIVE_INFINITY
  for (let i = 0; i < points.length; i++)
    for (let j = i + 1; j < points.length; j++) {
      const [a, b] = [points[i]!, points[j]!]
      gap = Math.min(gap, Math.hypot(a.x - b.x, a.y - b.y))
    }
  return gap
}

describe('world map', () => {
  it('is the 32 x 20 grid of the drawn world, cell for cell', () => {
    expect(WORLD_CELLS).toHaveLength(WORLD_COLS * WORLD_ROWS)
    const drawn = Array.from({ length: WORLD_ROWS }, (_, y) =>
      Array.from({ length: WORLD_COLS }, (_, x) => letterOf(x, y)).join(''),
    )
    expect(drawn).toEqual(SNAPSHOT)
  })

  it('gives each place its nature', () => {
    expect(hillCells()).toHaveLength(45)
    expect(WORLD_CELLS.filter((cell) => cell.place === 'stream')).toHaveLength(22)
    expect(blockCells('serra')[0]).toMatchObject({ elevation: 0.3, water: 0.05, f0: 0.4 })
    expect(blockCells('rio')[0]).toMatchObject({ elevation: 0, water: 0.4, f0: 0.35 })
    expect(hillCells()[0]).toMatchObject({ biome: 'mata', isHill: true, f0: 0.9 })
    expect(BIOMES.map((biome) => blockCells(biome).length)).toEqual(
      BIOMES.map((biome) => ({ serra: 9, campo: 6, rio: 9, mata: 6 })[biome]),
    )
  })

  it('puts the village point in the centre of cell (14, 9), inside the village', () => {
    expect(cellAt(VILLAGE_POINT)).toMatchObject({ ...VILLAGE_CELL, place: 'village' })
    expect(VILLAGE_POINT).toEqual({ x: 72.5, y: 47.5 })
  })

  it('puts the Rio da estrada on the stream, where its sky is read', () => {
    expect(cellAt(RIVER_POINT)?.place).toBe('stream')
  })

  it('puts the Morro de todos on the hill, where its sky is read', () => {
    expect(cellAt(MORRO_POINT)?.place).toBe('hill')
  })

  it('reads a point in km and nothing off the grid', () => {
    expect(cellAt({ x: 47, y: 22 })).toMatchObject({ x: 9, y: 4, place: 'block', biome: 'serra' })
    expect(cellAt({ x: -0.1, y: 3 })).toBeUndefined()
    expect(cellAt({ x: 160, y: 3 })).toBeUndefined()
  })
})

describe('placeFarm', () => {
  it('puts a new farm inside its block, at least 1 km from the others', () => {
    for (const biome of BIOMES) {
      const taken: WorldPoint[] = [placeFarm('campo', [])]
      for (let i = 0; i < 20; i++) taken.push(placeFarm(biome, taken))
      for (const point of taken.slice(1)) expect(isInBlock(point, biome)).toBe(true)
      expect(minGap(taken)).toBeGreaterThanOrEqual(FARM_MIN_GAP_KM - 1e-9)
    }
  })

  it('starts in the middle of the block, so friends of one biome are neighbours', () => {
    const first = placeFarm('rio', [])
    const second = placeFarm('rio', [first])
    expect(cellAt(first)).toMatchObject({ x: 10, y: 10 })
    expect(Math.hypot(first.x - second.x, first.y - second.y)).toBeCloseTo(FARM_MIN_GAP_KM)
  })

  it('fits 200 farms in each block, 1 km apart while the block has room', () => {
    for (const biome of BIOMES) {
      const taken: WorldPoint[] = []
      for (let i = 0; i < 200; i++) taken.push(placeFarm(biome, taken))
      expect(taken.every((point) => isInBlock(point, biome))).toBe(true)
      expect(new Set(taken.map((point) => `${point.x},${point.y}`)).size).toBe(200)
      expect(minGap(taken.slice(0, 150))).toBeGreaterThanOrEqual(FARM_MIN_GAP_KM - 1e-9)
    }
  })
})

describe('relocateOldFarms', () => {
  const farm = (biome: Biome, world: WorldPoint, worldVersion?: number): FarmInfo => ({
    name: 'Sítio',
    biome,
    world,
    ...(worldVersion === undefined ? {} : { worldVersion }),
  })

  it('moves an old farm outside its block once, and keeps its new point on a second load', () => {
    const old = { key: 'a', farm: farm('mata', { x: 10, y: -20 }) }
    expect(relocateOldFarms([old])).toEqual(['a'])
    expect(isInBlock(old.farm.world, 'mata')).toBe(true)
    expect(old.farm.worldVersion).toBe(WORLD_VERSION)

    const moved = { ...old.farm.world }
    expect(relocateOldFarms([old])).toEqual([])
    expect(old.farm.world).toEqual(moved)
  })

  it('keeps an old farm already in its block and moves the others around it', () => {
    const staying = { key: 'b', farm: farm('rio', placeFarm('rio', [])) }
    const kept = { ...staying.farm.world }
    const lost = { key: 'a', farm: farm('rio', { x: -30, y: 12 }) }
    expect(relocateOldFarms([lost, staying]).sort()).toEqual(['a', 'b'])
    expect(staying.farm.world).toEqual(kept)
    expect(minGap([staying.farm.world, lost.farm.world])).toBeGreaterThanOrEqual(FARM_MIN_GAP_KM - 1e-9)
  })

  it('leaves a farm of the current layout alone', () => {
    const current = { key: 'c', farm: farm('serra', { x: 1, y: 1 }, WORLD_VERSION) }
    expect(relocateOldFarms([current])).toEqual([])
    expect(current.farm.world).toEqual({ x: 1, y: 1 })
  })
})
