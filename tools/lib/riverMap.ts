/**
 * The Rio da estrada (#275), written by make-farm-map.ts: a small public map past the farm's bridge. Every farm's bridge
 * leaves by its top edge, so the player comes in from below: the bridge's other half, cut by the front-left edge,
 * crosses an arm of the river that runs along that edge (Lucas, 2026-12-23) and sets them down on a short dirt path to
 * a bench and a sign on the near bank. The river itself crosses the map in front of them, from the back-left edge to
 * the front-right one, and the far bank behind it is wooded scenery. Water meets grass only, so the path keeps grass
 * between it and the water.
 */
import { DEFAULT_SPAWN, GROUND_TERRAIN, MAP_ID, RIVER_HOME_DOOR, RIVER_SPAWN, ZONE_KIND } from '@ff2/shared'
import { cellNoise, cellsOf, layCells, newGround, TiledMapWriter, type CellRect, type Placed } from './tiledMapWriter'

const MAP_WIDTH = 20
const MAP_HEIGHT = 22
/** The river's centre line wanders around this v, by this much, this often along u; it is this wide either side. */
const RIVER_CENTRE_V = 8
const RIVER_SWAY_TILES = 1.2
const RIVER_SWAY_PER_TILE = 0.38
const RIVER_HALF_WIDTH = 1.9
/** The arm under the bridge: water from this v to the front-left edge, its bank straying this much, this often. */
const ARM_BANK_V = MAP_HEIGHT - 2
const ARM_SWAY_TILES = 0.9
const ARM_SWAY_PER_TILE = 0.28
/**
 * The river's half of the bridge: from its landing on the grass, over the arm, out over the front-left edge. Walking
 * back over it leads home. The piece's foot is a tile from its landing.
 */
const BRIDGE_DECK: CellRect = { u0: 9, v0: MAP_HEIGHT - 4, u1: 9, v1: MAP_HEIGHT - 1 }
const BRIDGE_FOOT = [BRIDGE_DECK.u0 + 0.5, BRIDGE_DECK.v0 + 1] as const
const ARRIVAL_TILE = [9.5, 16.8] as const
/** The cells either side of the deck: the bridge's rails, never walked. */
const BRIDGE_SIDES: readonly CellRect[] = [
  { ...BRIDGE_DECK, u0: 8, u1: 8 },
  { ...BRIDGE_DECK, u0: 10, u1: 10 },
]
/** No tuft here: it would be drawn over the bridge's posts and stones. */
const BRIDGE_CLEAR: CellRect = { u0: 7, v0: BRIDGE_DECK.v0 - 2, u1: 11, v1: BRIDGE_DECK.v1 }
const PATH: readonly CellRect[] = [
  { u0: 9, v0: 13, u1: 10, v1: BRIDGE_DECK.v0 - 1 },
  { u0: 11, v0: 13, u1: 13, v1: 14 },
]
const NEAR_BANK: readonly Placed[] = [
  ['banco', 11.4, 11.6],
  ['placa', 11.8, 16.2],
  ['arvore_larga', 2.6, 14.4],
  ['arvore', 4.4, 17],
  ['arbusto', 6.2, 15.4],
  ['pinheiro', 1.6, 17.6],
  ['arvore', 17.6, 15],
  ['arbusto', 15.4, 17.4],
  ['pinheiro', 18.4, 18.4],
]
const FAR_BANK: readonly Placed[] = [
  ['arvore_larga', 2.4, 2.6],
  ['arvore', 5.6, 1.6],
  ['pinheiro', 8, 2.8],
  ['arvore_larga', 11, 1.6],
  ['arvore', 14, 3],
  ['arvore_larga', 17.2, 1.8],
  ['pinheiro', 18.4, 4.6],
  ['arbusto', 4.2, 4.2],
  ['arbusto', 11.4, 4],
]
const TUFT_FRAMES = ['tufo_g', 'tufo_m', 'tufo_p', 'tufo_capim', 'tufo_flor', 'florzinhas_m'] as const
const STONE_FRAMES = [
  'pedra-chata_laje',
  'pedrinhas_cinco',
  'pedra-chata_dupla',
  'pedrinhas_trio',
  'pedra-chata_trio',
] as const
const REED_FRAMES = ['junco_moita', 'junco_alto', 'junco_baixo', 'junco_alto'] as const
/** Reeds grow in beds: in blocks of this many cells a side, one block in this many has them. */
const REED_BED_CELLS = 4
const REED_BEDS_ONE_IN = 2
/** In a bed, one bank cell in this many stays bare, so its line is broken. */
const REED_GAPS_ONE_IN = 4
/** Reeds stand this far toward the water: their foot is in it, past the drawn bank line. */
const REED_REACH_TILES = 0.6
/** Reeds stand closer to each other than other dressing. */
const REED_CLEARANCE_TILES = 0.75
/** No reeds here: the near bank before the path and the bench is where people cast. */
const CASTING_BANK: CellRect = { u0: 8, v0: RIVER_CENTRE_V, u1: 14, v1: 13 }
/** One bank cell in this many gets a stone half in the water, one in this many a tuft. */
const BANK_STONES_ONE_IN = 4
const BANK_TUFTS_ONE_IN = 3
/** A stone sits this far toward the water so it lies on the drawn bank line. */
const BANK_STONE_REACH_TILES = 0.25
/** The flat stones are wide: this near the water they lie on the grass at its edge, never on top of the water. */
const FLAT_STONE_REACH_TILES = 0
const isFlatStone = (frame: string) => frame.startsWith('pedra-chata')
/** A tuft stands this far back from the water, on the drawn grass. */
const BANK_TUFT_BACK_TILES = 0.3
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

function riverCentre(u: number): number {
  return RIVER_CENTRE_V + RIVER_SWAY_TILES * Math.sin(u * RIVER_SWAY_PER_TILE)
}

/** The arm's bank, which meets `ARM_BANK_V` under the bridge. */
function armBank(u: number): number {
  return ARM_BANK_V + ARM_SWAY_TILES * Math.sin((u - BRIDGE_FOOT[0]) * ARM_SWAY_PER_TILE)
}

/** Whether a cell's middle lies in the river or in its arm. */
function inWater(u: number, v: number): boolean {
  return Math.abs(v - riverCentre(u)) <= RIVER_HALF_WIDTH || v >= armBank(u)
}

function waterCells(): [number, number][] {
  return cellsOf({ u0: 0, v0: 0, u1: MAP_WIDTH - 1, v1: MAP_HEIGHT - 1 }).filter(([u, v]) => inWater(u + 0.5, v + 0.5))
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
    return (
      u >= 0 &&
      v >= 0 &&
      u < MAP_WIDTH &&
      v < MAP_HEIGHT &&
      !water.has(`${u},${v}`) &&
      !inAny([...PATH, BRIDGE_CLEAR], u, v)
    )
  }
  for (let v = 0; v < MAP_HEIGHT; v++)
    for (let u = 0; u < MAP_WIDTH; u++) {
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

/** Reed beds, stones and tufts along both banks, then clumps on the lawn, all picked by a fixed hash. */
function dressing(water: ReadonlySet<string>, pieces: readonly Placed[]): Placed[] {
  const decor: Placed[] = []
  const clear = (u: number, v: number, clearance: number = PIECE_CLEARANCE_TILES) =>
    [...pieces, ...decor].every(([, pu, pv]) => Math.hypot(pu - u, pv - v) >= clearance)
  const sides = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const
  for (let v = 0; v < MAP_HEIGHT; v++)
    for (let u = 0; u < MAP_WIDTH; u++) {
      if (water.has(`${u},${v}`) || inAny([...PATH, BRIDGE_CLEAR], u, v)) continue
      const noise = cellNoise(u, v)
      const waterSides = sides.filter(([du, dv]) => water.has(`${u + du},${v + dv}`))
      const toWater = waterSides[0]
      const inReedBed =
        cellNoise(Math.floor(u / REED_BED_CELLS), Math.floor(v / REED_BED_CELLS)) % REED_BEDS_ONE_IN === 0
      if (toWater && inReedBed && noise % REED_GAPS_ONE_IN !== 0 && !inAny([CASTING_BANK], u, v)) {
        const reed: Placed = [
          REED_FRAMES[Math.floor(noise / REED_GAPS_ONE_IN) % REED_FRAMES.length]!,
          u + 0.5 + toWater[0] * REED_REACH_TILES,
          v + 0.5 + toWater[1] * REED_REACH_TILES,
        ]
        if (clear(reed[1], reed[2], REED_CLEARANCE_TILES)) decor.push(reed)
        continue
      }
      let at: Placed | undefined
      if (toWater && noise % BANK_STONES_ONE_IN === 1) {
        const stone = STONE_FRAMES[Math.floor(noise / BANK_STONES_ONE_IN) % STONE_FRAMES.length]!
        const reach = isFlatStone(stone) ? FLAT_STONE_REACH_TILES : BANK_STONE_REACH_TILES
        at = [stone, u + 0.5 + toWater[0] * reach, v + 0.5 + toWater[1] * reach]
      }
      // In a bend, water on two sides of the cell, most of it is drawn as water.
      else if (toWater && waterSides.length === 1 && noise % BANK_TUFTS_ONE_IN === 0)
        at = [
          TUFT_FRAMES[noise % TUFT_FRAMES.length]!,
          u + 0.5 - toWater[0] * BANK_TUFT_BACK_TILES,
          v + 0.5 - toWater[1] * BANK_TUFT_BACK_TILES,
        ]
      if (at && clear(at[1], at[2])) decor.push(at)
    }
  return [...decor, ...lawnClumps(water, [...pieces, ...decor])]
}

export function writeRiverMap(): void {
  const water = waterCells()
  const ground = newGround(MAP_WIDTH, MAP_HEIGHT)
  for (const rect of PATH) layCells(ground, cellsOf(rect), GROUND_TERRAIN.path)
  layCells(ground, water, GROUND_TERRAIN.water)
  const map = new TiledMapWriter(ground, 'Rio da estrada (#275) written by tools/make-farm-map.ts')
  const isWater = new Set(water.map(([u, v]) => `${u},${v}`))
  if (PATH.some((rect) => cellsOf(rect).some(([u, v]) => [-1, 0, 1].some((d) => isWater.has(`${u},${v + d}`)))))
    throw new Error('the river comes too near the path')
  const trees = [...NEAR_BANK, ...FAR_BANK]
  map.addPieces([['ponte_chegada', BRIDGE_FOOT[0], BRIDGE_FOOT[1]]])
  map.addPieces(trees, { scenery: true })
  map.addPieces(dressing(isWater, [...trees, ['ponte_chegada', BRIDGE_FOOT[0], BRIDGE_FOOT[1]]]), {
    scenery: true,
  })
  // The deck stays open over the arm, and no line is cast under the bridge, where its rails would hide the float.
  const openWater = water.filter(([u, v]) => !inAny([BRIDGE_DECK, ...BRIDGE_SIDES], u, v))
  for (const run of rowRuns(openWater)) {
    map.addCollision(run)
    map.addZone('rio', ZONE_KIND.water, run)
  }
  for (const side of BRIDGE_SIDES) map.addCollision(side)
  map.addSpawn(DEFAULT_SPAWN, ARRIVAL_TILE[0], ARRIVAL_TILE[1])
  map.addSpawn(RIVER_SPAWN.fromFarm, ARRIVAL_TILE[0], ARRIVAL_TILE[1])
  map.addDoor(RIVER_HOME_DOOR, { ...BRIDGE_DECK, v0: BRIDGE_DECK.v1 }, MAP_ID.farm, RIVER_SPAWN.farmFromRiver)
  map.write(`${MAP_ID.river}.tmj`)
}
