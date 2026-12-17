import type { Biome } from '../account/biomes'
import type { WorldPoint } from '../player/PlayerDoc'
import { FARM_FALLBACK_STEP_KM, FARM_MIN_GAP_KM, WORLD_CELL_KM } from './worldConstants'
import { blockCells, cellCentre, isInBlock } from './worldMap'

/** Rows of a triangular lattice are this far apart for a spacing of 1: the densest way to keep a gap. */
const LATTICE_ROW_SHARE = Math.sqrt(3) / 2
/** Rounding slack when comparing distances to the gap. */
const GAP_EPSILON_KM = 1e-9

/**
 * Where a new farm of this biome stands: the free lattice point of the biome's block nearest the block's centroid,
 * at least `FARM_MIN_GAP_KM` from every farm in `taken`, so farms fill the block from its middle outwards and
 * friends of one biome end up neighbours (#299). Pure: the same farms give the same point.
 * When no point keeps the gap (a full block), the farm takes the block's point farthest from every other farm.
 */
export function placeFarm(biome: Biome, taken: readonly WorldPoint[]): WorldPoint {
  for (const candidate of spiralOf(biome)) {
    if (nearestDistance(candidate, taken) >= FARM_MIN_GAP_KM - GAP_EPSILON_KM) return { ...candidate }
  }
  return roomiestPoint(biome, taken)
}

/** The centroid of a biome's block (the mean of its cell centres), in km. */
export function blockCentroid(biome: Biome): WorldPoint {
  const cells = blockCells(biome)
  const sum = cells.reduce(
    (acc, cell) => {
      const centre = cellCentre(cell)
      return { x: acc.x + centre.x, y: acc.y + centre.y }
    },
    { x: 0, y: 0 },
  )
  return { x: sum.x / cells.length, y: sum.y / cells.length }
}

const spirals = new Map<Biome, readonly WorldPoint[]>()

/** The block's lattice points (gap apart, anchored on the centroid), nearest the centroid first. */
function spiralOf(biome: Biome): readonly WorldPoint[] {
  let spiral = spirals.get(biome)
  if (!spiral) {
    const centroid = blockCentroid(biome)
    spiral = latticeIn(biome, centroid, FARM_MIN_GAP_KM, true).sort((a, b) => byDistanceThenAngle(a, b, centroid))
    spirals.set(biome, spiral)
  }
  return spiral
}

/** Points of a lattice of this spacing anchored on `anchor` that lie in the biome's block. */
function latticeIn(biome: Biome, anchor: WorldPoint, spacing: number, triangular: boolean): WorldPoint[] {
  const box = blockBox(biome)
  const rowStep = triangular ? spacing * LATTICE_ROW_SHARE : spacing
  const points: WorldPoint[] = []
  const firstRow = Math.ceil((box.minY - anchor.y) / rowStep)
  const lastRow = Math.floor((box.maxY - anchor.y) / rowStep)
  for (let row = firstRow; row <= lastRow; row++) {
    const shift = triangular && row % 2 !== 0 ? spacing / 2 : 0
    const y = anchor.y + row * rowStep
    const firstCol = Math.ceil((box.minX - anchor.x - shift) / spacing)
    const lastCol = Math.floor((box.maxX - anchor.x - shift) / spacing)
    for (let col = firstCol; col <= lastCol; col++) {
      const point = { x: anchor.x + shift + col * spacing, y }
      if (isInBlock(point, biome)) points.push(point)
    }
  }
  return points
}

/** The block's bounding box in km (cell edges). */
function blockBox(biome: Biome): { minX: number; minY: number; maxX: number; maxY: number } {
  const cells = blockCells(biome)
  return {
    minX: Math.min(...cells.map((cell) => cell.x)) * WORLD_CELL_KM,
    minY: Math.min(...cells.map((cell) => cell.y)) * WORLD_CELL_KM,
    maxX: (Math.max(...cells.map((cell) => cell.x)) + 1) * WORLD_CELL_KM,
    maxY: (Math.max(...cells.map((cell) => cell.y)) + 1) * WORLD_CELL_KM,
  }
}

/** A full block: the point of a fine grid over the block that is farthest from its nearest farm. */
function roomiestPoint(biome: Biome, taken: readonly WorldPoint[]): WorldPoint {
  const centroid = blockCentroid(biome)
  let best = centroid
  let bestDistance = -1
  for (const point of latticeIn(biome, centroid, FARM_FALLBACK_STEP_KM, false)) {
    const distance = nearestDistance(point, taken)
    if (distance > bestDistance + GAP_EPSILON_KM) {
      best = point
      bestDistance = distance
    }
  }
  return { ...best }
}

function nearestDistance(point: WorldPoint, others: readonly WorldPoint[]): number {
  let nearest = Number.POSITIVE_INFINITY
  for (const other of others) nearest = Math.min(nearest, Math.hypot(point.x - other.x, point.y - other.y))
  return nearest
}

function byDistanceThenAngle(a: WorldPoint, b: WorldPoint, centre: WorldPoint): number {
  const da = Math.hypot(a.x - centre.x, a.y - centre.y)
  const db = Math.hypot(b.x - centre.x, b.y - centre.y)
  if (Math.abs(da - db) > GAP_EPSILON_KM) return da - db
  return Math.atan2(a.y - centre.y, a.x - centre.x) - Math.atan2(b.y - centre.y, b.x - centre.x)
}
