/**
 * The Rio da estrada (#275), written by make-farm-map.ts: a small public map past the farm's bridge. The player comes
 * off the bridge's far end at the back-left edge, follows a short dirt path to a bench and a sign on the near bank, and
 * fishes the river that crosses the map from its back-right edge to its front-left edge. The far bank is wooded
 * scenery. Water meets grass only, so the path keeps grass between it and the water.
 */
import { DEFAULT_SPAWN, GROUND_TERRAIN, MAP_ID, RIVER_HOME_DOOR, RIVER_SPAWN, ZONE_KIND } from '@ff2/shared'
import { cellNoise, cellsOf, layCells, newGround, TiledMapWriter, type CellRect, type Placed } from './tiledMapWriter'

export const RIVER_MAP_SIZE_TILES = 20
const SIZE = RIVER_MAP_SIZE_TILES
/** The river's centre line wanders around this u, by this much, this often along v; it is this wide either side. */
const RIVER_CENTRE_U = 12
const RIVER_SWAY_TILES = 1.4
const RIVER_SWAY_PER_TILE = 0.38
const RIVER_HALF_WIDTH = 1.7
/** The bridge's far end: its deck comes in over the back-left edge; walking back over it leads home. */
const BRIDGE_DECK: CellRect = { u0: 0, v0: 9, u1: 1, v1: 9 }
const BRIDGE_FOOT = [1, 9.5] as const
const ARRIVAL_TILE = [2.6, 9.5] as const
/** The cells either side of the deck: the bridge's rails, never walked. */
const BRIDGE_SIDES: readonly CellRect[] = [
  { u0: 0, v0: 8, u1: 1, v1: 8 },
  { u0: 0, v0: 10, u1: 1, v1: 10 },
]
/** No tuft here: it would be drawn over the bridge's posts. */
const BRIDGE_CLEAR: CellRect = { u0: 0, v0: 7, u1: 2, v1: 11 }
const PATH: readonly CellRect[] = [
  { u0: 2, v0: 9, u1: 6, v1: 10 },
  { u0: 5, v0: 6, u1: 6, v1: 8 },
]
const NEAR_BANK: readonly Placed[] = [
  ['banco', 8, 7.2],
  ['placa', 4.2, 8.3],
  ['arvore_larga', 3, 3.2],
  ['arvore', 5.6, 1.8],
  ['arvore', 2.4, 15.6],
  ['arvore_larga', 4.8, 17.6],
  ['arbusto', 7.4, 3.6],
  ['arbusto', 3.6, 13.2],
  ['pinheiro', 1.4, 5.8],
]
const FAR_BANK: readonly Placed[] = [
  ['arvore_larga', 17, 2.5],
  ['arvore', 18.6, 5.4],
  ['pinheiro', 16.4, 7.8],
  ['arvore_larga', 18, 10.6],
  ['arvore', 16.6, 13.8],
  ['arvore_larga', 18.4, 16.4],
  ['pinheiro', 17.6, 18.6],
  ['arbusto', 15.8, 11.2],
  ['arbusto', 16, 4.6],
]
const TUFT_FRAMES = ['tufo_g', 'tufo_m', 'tufo_p', 'tufo_capim', 'tufo_flor', 'florzinhas_m'] as const
const STONE_FRAMES = ['pedrinhas_dupla', 'pedrinhas_cinco', 'pedrinhas_trio', 'pedrinhas_m'] as const
/** One bank cell in this many gets a stone half in the water, one in this many a tuft. */
const BANK_STONES_ONE_IN = 4
const BANK_TUFTS_ONE_IN = 3
/** A stone sits this far toward the water so it lies on the drawn bank line. */
const BANK_STONE_REACH_TILES = 0.25
/** The lawn's tufts grow in clumps with bare grass between: one cell in this many starts one. */
const LAWN_CLUMPS_ONE_IN = 23
const CLUMP_GAP_TILES = 3
/** A clump's tufts around its cell's middle; it has the first 3 to 5 of them. */
const CLUMP_OFFSETS = [
  [0, 0],
  [0.55, 0.2],
  [-0.15, 0.6],
  [-0.6, -0.1],
  [0.3, -0.55],
] as const
const CLUMP_MIN_TUFTS = 3
const PIECE_CLEARANCE_TILES = 1.1

function riverCentre(v: number): number {
  return RIVER_CENTRE_U + RIVER_SWAY_TILES * Math.sin(v * RIVER_SWAY_PER_TILE)
}

function riverCells(): [number, number][] {
  const cells: [number, number][] = []
  for (let v = 0; v < SIZE; v++)
    for (let u = 0; u < SIZE; u++) if (Math.abs(u + 0.5 - riverCentre(v + 0.5)) <= RIVER_HALF_WIDTH) cells.push([u, v])
  return cells
}

/** Runs of water cells in each row, as rectangles (the water's collision and fishing zone). */
function rowRuns(cells: readonly [number, number][]): CellRect[] {
  const runs: CellRect[] = []
  for (const [u, v] of [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
    const last = runs[runs.length - 1]
    if (last && last.v0 === v && last.u1 === u - 1) last.u1 = u
    else runs.push({ u0: u, v0: v, u1: u, v1: v })
  }
  return runs
}

const inAny = (rects: readonly CellRect[], u: number, v: number) =>
  rects.some((r) => u >= r.u0 && u <= r.u1 && v >= r.v0 && v <= r.v1)

/** Clumps of 3 to 5 tufts on the open lawn, clear of the water, the path and the pieces. */
function lawnClumps(water: ReadonlySet<string>, pieces: readonly Placed[]): Placed[] {
  const middles: [number, number][] = []
  const tufts: Placed[] = []
  const isLawn = (x: number, y: number) => {
    const [u, v] = [Math.floor(x), Math.floor(y)]
    return u >= 0 && v >= 0 && u < SIZE && v < SIZE && !water.has(`${u},${v}`) && !inAny([...PATH, BRIDGE_CLEAR], u, v)
  }
  for (let v = 0; v < SIZE; v++)
    for (let u = 0; u < SIZE; u++) {
      const noise = cellNoise(u, v)
      const [x, y] = [u + 0.5, v + 0.5]
      if (noise % LAWN_CLUMPS_ONE_IN !== 0) continue
      if (middles.some(([mx, my]) => Math.hypot(mx - x, my - y) < CLUMP_GAP_TILES)) continue
      const size = CLUMP_MIN_TUFTS + (noise % (CLUMP_OFFSETS.length - CLUMP_MIN_TUFTS + 1))
      const clump = CLUMP_OFFSETS.slice(0, size)
        .map(([dx, dy], i): Placed => [TUFT_FRAMES[(noise + i) % TUFT_FRAMES.length]!, x + dx, y + dy])
        .filter(
          ([, tx, ty]) =>
            isLawn(tx, ty) && pieces.every(([, pu, pv]) => Math.hypot(pu - tx, pv - ty) >= PIECE_CLEARANCE_TILES),
        )
      if (clump.length < CLUMP_MIN_TUFTS) continue
      middles.push([x, y])
      tufts.push(...clump)
    }
  return tufts
}

/** Stones and tufts on the grass cells along both banks, then clumps on the lawn, all picked by a fixed hash. */
function dressing(water: ReadonlySet<string>, pieces: readonly Placed[]): Placed[] {
  const decor: Placed[] = []
  const clear = (u: number, v: number) =>
    [...pieces, ...decor].every(([, pu, pv]) => Math.hypot(pu - u, pv - v) >= PIECE_CLEARANCE_TILES)
  const sides = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const
  for (let v = 0; v < SIZE; v++)
    for (let u = 0; u < SIZE; u++) {
      if (water.has(`${u},${v}`) || inAny([...PATH, BRIDGE_CLEAR], u, v)) continue
      const noise = cellNoise(u, v)
      const toWater = sides.find(([du, dv]) => water.has(`${u + du},${v + dv}`))
      let at: Placed | undefined
      if (toWater && noise % BANK_STONES_ONE_IN === 1)
        at = [
          STONE_FRAMES[noise % STONE_FRAMES.length]!,
          u + 0.5 + toWater[0] * BANK_STONE_REACH_TILES,
          v + 0.5 + toWater[1] * BANK_STONE_REACH_TILES,
        ]
      else if (toWater && noise % BANK_TUFTS_ONE_IN === 0)
        at = [TUFT_FRAMES[noise % TUFT_FRAMES.length]!, u + 0.5, v + 0.5]
      if (at && clear(at[1], at[2])) decor.push(at)
    }
  return [...decor, ...lawnClumps(water, [...pieces, ...decor])]
}

export function writeRiverMap(): void {
  const water = riverCells()
  const ground = newGround(SIZE, SIZE)
  for (const rect of PATH) layCells(ground, cellsOf(rect), GROUND_TERRAIN.path)
  layCells(ground, water, GROUND_TERRAIN.water)
  const map = new TiledMapWriter(ground, 'Rio da estrada (#275) written by tools/make-farm-map.ts')
  const isWater = new Set(water.map(([u, v]) => `${u},${v}`))
  if (PATH.some((rect) => cellsOf(rect).some(([u, v]) => [-1, 0, 1].some((d) => isWater.has(`${u + d},${v}`)))))
    throw new Error('the river comes too near the path')
  const trees = [...NEAR_BANK, ...FAR_BANK]
  map.addPieces([['ponte_restaurada', BRIDGE_FOOT[0], BRIDGE_FOOT[1]]])
  map.addPieces(trees, { scenery: true })
  map.addPieces(dressing(isWater, [...trees, ['ponte_restaurada', BRIDGE_FOOT[0], BRIDGE_FOOT[1]]]), {
    scenery: true,
  })
  for (const run of rowRuns(water)) {
    map.addCollision(run)
    map.addZone('rio', ZONE_KIND.water, run)
  }
  for (const side of BRIDGE_SIDES) map.addCollision(side)
  map.addSpawn(DEFAULT_SPAWN, ARRIVAL_TILE[0], ARRIVAL_TILE[1])
  map.addSpawn(RIVER_SPAWN.fromFarm, ARRIVAL_TILE[0], ARRIVAL_TILE[1])
  map.addDoor(
    RIVER_HOME_DOOR,
    { u0: 0, v0: BRIDGE_DECK.v0, u1: 0, v1: BRIDGE_DECK.v1 },
    MAP_ID.farm,
    RIVER_SPAWN.farmFromRiver,
  )
  map.write(`${MAP_ID.river}.tmj`)
}
