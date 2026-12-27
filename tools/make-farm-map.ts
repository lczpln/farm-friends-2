/**
 * Writes the farm maps, one per variant (@ff2/shared FARM_MAP_FILE): atelier's
 * iso ground (grass, a dirt path, a tilled patch), the stone house, the well, a fenced field (the plot zone), yard
 * props, trees, things to clear later, small ground decor and the gate to the village. The rio farm also has a
 * stream crossing the yard (Lucas, 2026-12-09): water ground, blocked, in a water zone the farmer fishes from.
 *
 * The ground is laid from terrain cells through @ff2/shared's Ground, so every cell gets the tile of its corners at
 * its place in the tileset's period block (Tiled's terrain brush picks at random and would show seams). Pieces are
 * tile objects of atelier's pieces tileset (maps/tilesets/atelier/pecas.tsj), embedded as Phaser needs.
 * Run `pnpm art:export` first so both tilesets are current. Once the map is edited by hand in Tiled, stop
 * regenerating it (paint the ground with the "chao" terrain brush; the game re-lays tiles by their corners).
 * usage: pnpm map:farm [--farms-only | --estufa-only | --coop-only | --barn-only | --house-only]
 */
import {
  ESTUFA_FILES,
  ESTUFA_SIDES,
  COOP_FLOOR,
  COOP_FILES,
  BARN_FILES,
  BARN_FLOOR,
  BARN_SIZES,
  barnStations,
  COOP_SIZES,
  DEFAULT_SPAWN,
  FARM_MAP_FILE,
  FORAGE,
  forageFrame,
  GROUND_TERRAIN,
  HOUSE_FILES,
  INTERIOR_MAP,
  MAP_ID,
  MAP_SPAWN,
  ZONE_KIND,
  fenceCellsOfEveryStep,
  type FarmMapFile,
  type Ground,
  type HouseFile,
  TRAIL_MAP,
  BRIDGE_ZONE_KIND,
  RIVER_DOOR,
  RIVER_SPAWN,
} from '@ff2/shared'
import {
  cellNoise,
  cellsOf,
  inRect,
  layCells,
  newGround,
  TiledMapWriter,
  readMapTilesets,
  type CellRect,
  type MapTilesets,
  type Placed,
} from './lib/tiledMapWriter'
import { writeRiverMap } from './lib/riverMap'

const MAP_SIZE_TILES = 36
/**
 * The dirt path: from the house door down to the farm's entrance at the map edge, and a branch to the field's
 * opening. Path and tilled soil keep two grass cells apart (atelier draws no tile where three terrains meet).
 */
const PATH: readonly CellRect[] = [
  { u0: 11, v0: 14, u1: 12, v1: MAP_SIZE_TILES - 1 },
  { u0: 13, v0: 25, u1: 22, v1: 26 },
]
/** The plot zone (cells): the field the fenced garden grows in (6x6 and its margin at most), where the player tills. */
const FIELD: CellRect = { u0: 17, v0: 16, u1: 24, v1: 23 }
/** Already tilled when the farm is handed over. */
const TILLED: CellRect = { u0: 18, v0: 17, u1: 21, v1: 20 }

const SPAWN_TILE = [12.5, 16.5] as const
/**
 * The rio farm's stream (fishing, M6; route picked by Lucas 2026-12-10): it comes in on the map's left edge beside the
 * house, bends down west of the path and leaves by the bottom edge left of the gate, with grass and trees on its far
 * side. Each point is [u, v, half width] in tiles; a cell is water when its centre lies within the half width (taken
 * along the segment) of the line. The wide point is the backwater where one fishes, near the path. Water meets only
 * grass in the ground tileset, so it keeps STREAM_GRASS_GAP_CELLS of grass from the path and the field.
 */
const STREAM_LINE: readonly (readonly [number, number, number])[] = [
  [-1, 9, 1.2],
  [2, 11, 1.2],
  [4.5, 13.5, 1.25],
  [6, 17, 1.25],
  [6.5, 21, 1.3],
  [7, 25.5, 1.8],
  [7, 29, 1.4],
  [6.5, 33, 1.3],
  [6.5, 37, 1.3],
]
/**
 * The repair targets of Tio Cedinho's carpentry (#271, #272, art #278) in their broken look, on free grass away from the
 * garden and the path; the farm swaps each to the doc's level. The fallen doghouse beside the farmhouse (the first
 * repair, Lucas 2026-12-18: mending it brings the dog), the bica along the garden's back edge (its channel grows along
 * u), the estufa south of the field road, the rest round the yard and east, clear of the rio farm's stream too. The
 * bridge stands apart (addBridgeHead, #275).
 */
const BROKEN_PIECES: readonly Placed[] = [
  ['casinha-cachorro_quebrada', 8.6, 14.8],
  ['bica_quebrada', TILLED.u0, TILLED.v0 - 1.6],
  ['estufa_quebrada', 19.5, 30],
  ['forno_quebrada', 30, 8.4],
  ['monjolo_quebrada', 13.5, 5],
  ['engenho_quebrada', 24.8, 12.6],
  ['viveiro_quebrada', 30.6, 33],
]

/** Trees on the stream's far side, so the camera sees woods beyond the water, not the map's edge (rio farms only). */
const FAR_BANK_GREENERY: readonly Placed[] = [
  ['pinheiro', 2.5, 16.5],
  ['arvore', 2, 21.5],
  ['arbusto', 3.4, 24.5],
  ['pinheiro', 2.8, 27.5],
  ['arvore', 2.2, 31.5],
  ['pinheiro', 3.4, 35],
]
/**
 * Bank decor (no footprint), to break the bank's line: clumps of tufts on about one grass cell beside the water in
 * BANK_TUFTS_ONE_IN, stones half in the water on about one in BANK_STONES_ONE_IN, and big stones at the backwater.
 */
const BANK_TUFT_FRAMES = ['tufo_g', 'tufo_m', 'tufo_p', 'tufo_m'] as const
const BANK_STONE_FRAMES = ['pedrinhas_dupla', 'pedrinhas_cinco', 'pedrinhas_trio', 'pedrinhas_m'] as const
const BANK_TUFTS_ONE_IN = 4
const BANK_STONES_ONE_IN = 5
/** How far (tiles) a bank stone moves from its grass cell's middle toward the water. */
const BANK_STONE_REACH_TILES = 0.25
/** A clump's tufts around the cell's middle (tiles). */
const TUFT_CLUMP: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.35, 0.2],
  [-0.25, 0.3],
  [0.15, -0.35],
]
/** Big stones where the backwater meets the near bank, beside where one fishes. */
const BACKWATER_STONES: readonly Placed[] = [
  ['pedrinhas_g', 9, 24.6],
  ['pedrinhas_trio', 8.9, 27.2],
]
const STREAM_GRASS_GAP_CELLS = 2
const STREAM_NAME = 'riacho'
/** Pieces whose foot comes this near water make way for the stream (trees and rocks that stood there). */
const STREAM_CLEARANCE_TILES = 1.5
/** The farm gate: the path leaves the map here, and walking through it leads to the village (M4). */
const GATE: CellRect = { u0: 11, v0: MAP_SIZE_TILES - 1, u1: 12, v1: MAP_SIZE_TILES - 1 }
/** Where a player coming back from the village appears, on the path inside the gate. */
const FROM_VILLAGE_TILE = [12, 33] as const
/** A double gate: two leaves (a run of 1.15 tiles each) across the two-cell path. */
const GATE_PIECES: readonly Placed[] = [
  ['porteira', GATE.u0 + 0.5, MAP_SIZE_TILES - 0.5],
  ['porteira', GATE.u1 + 0.5, MAP_SIZE_TILES - 0.5],
]

/** The yard: house, well and the props that make it lived in. */
const YARD: readonly Placed[] = [
  ['casa-pedra', 12, 11],
  ['poco', 19, 9.5],
  ['barril', 15.4, 10.2],
  // Lucas 2026-12-11: the mailbox by the house (letters come home) and the shipping box out by the gate, where
  // Danilo comes in at midnight.
  ['caixa-correio', 14.6, 12.2],
  // The Baú (#410): in front of the house, right of the door step, clear of the path to the door.
  ['bau', 13.5, 14.8],
  ['lenha', 9.2, 12.6],
  ['balde', 17.6, 10.8],
  ['caixote', 9.9, 31.4],
  // Tia Lurdinha's seed crate (#135): by the gate across the path from the shipping box, for night players.
  ['caixote_sementes', 14.4, 33.8],
]

/** Trees and bushes, mostly towards the map's edges so the yard stays open. */
const GREENERY: readonly Placed[] = [
  ['arvore', 5, 6],
  ['arvore', 27, 4],
  ['arvore', 5, 21],
  ['arvore', 30, 29],
  ['pinheiro', 2.5, 12],
  ['pinheiro', 7.5, 33],
  ['pinheiro', 31, 13],
  ['pinheiro', 33, 19.5],
  ['pinheiro', 25.5, 33],
  ['arbusto', 8.6, 8.4],
  ['arbusto', 16, 5.5],
  ['arbusto', 27, 10.5],
  ['arbusto', 15.5, 29.5],
  ['arbusto', 24, 29],
]

/** Things to clear (M2): weeds, rocks, stumps, twigs and young trees, some weeds and twigs inside the field. */
const CLEARABLES: readonly Placed[] = [
  ['mato', 22.5, 21.5],
  ['mato', 23.5, 18.5],
  ['mato', 7.5, 17.5],
  ['mato', 26.5, 27.5],
  ['mato', 29.5, 22.5],
  ['rocha_pequena', 23.5, 22.5],
  ['rocha_pequena', 6.5, 26.5],
  ['rocha_grande', 28.5, 17.5],
  // More rocks for the picareta (Lucas 2026-12-11: they come back, and the farm gets more): a stony patch in the
  // south-east and one in the north-east, a few loose ones; the big ones wait for the bronze picareta.
  ['rocha_pequena', 30.5, 24.5],
  ['rocha_pequena', 31.6, 25.9],
  ['rocha_pequena', 29.3, 26.3],
  ['rocha_grande', 31.6, 23.1],
  ['rocha_pequena', 24.5, 6.5],
  ['rocha_pequena', 25.9, 7.7],
  ['rocha_grande', 21.5, 3.2],
  ['rocha_pequena', 9.5, 3.5],
  ['rocha_pequena', 14.5, 21],
  ['rocha_pequena', 33.5, 8.5],
  ['toco', 22.5, 17.5],
  ['toco', 4.5, 16.5],
  // Keep the existing twig id and its regrowth timer, clear of the garden upgrade sign (#528).
  ['gravetos', 16.5, 19.5],
  // Twigs fall under the trees (Lucas 2026-12-10: picked by hand, they fall again).
  ['gravetos', 6.8, 7.6],
  ['gravetos', 28.6, 5.4],
  ['gravetos', 29.8, 18],
  // A few young trees east of the field: the starting iron axe's first wood (Lucas 2026-12-10).
  ['arvore_nova', 27, 16],
  ['arvore_nova', 28.5, 20.5],
  ['arvore_nova', 26.5, 25],
  ['arvore_nova', 9, 24.5],
]

/** Ground decor (no footprint): drawn small, scattered by a fixed hash on free grass. */
const DECOR_FRAMES = [
  'tufo_p',
  'tufo_m',
  'tufo_g',
  'tufo_capim',
  'tufo_flor',
  'tufo_ralo',
  'florzinhas_p',
  'florzinhas_m',
  'florzinhas_g',
  'pedrinhas_p',
  'pedrinhas_m',
] as const
/**
 * A tuft on the lawn is a clump (Lucas 2026-12-10, more decorative grass; critic: clumps with open lawn between): the
 * tuft and 1 to 3 more of these forms around it, at these offsets (tiles).
 */
const GRASS_CLUMP_FORMS = ['tufo_ralo', 'tufo_capim', 'tufo_p', 'tufo_flor', 'tufo_m'] as const
const GRASS_CLUMP_OFFSETS: readonly (readonly [number, number])[] = [
  [0.45, 0.15],
  [-0.3, 0.35],
  [0.15, -0.4],
  [-0.45, -0.2],
]
/** A clump is its first tuft and this many more at least (critic: 3 to 5 tufts). */
const GRASS_CLUMP_MIN_MORE = 2
/**
 * Clumps also grow where the eye looks (critic, 2026-12-10): at the feet of trees, bushes and fence corners, this far
 * in front of the piece's foot (tiles), and on lawn beside the paths, one path-edge cell in this many.
 */
const FOOT_CLUMP_OFFSET: readonly [number, number] = [0.55, 0.45]
/** Tufts around the first one: a big clump hugs a tree root or a bush base, a small one sits by a path edge. */
const FOOT_CLUMP_MORE = { big: 3, small: 1 } as const
const BIG_CLUMP_PIECES = ['arvore', 'pinheiro', 'arbusto']
const PATH_EDGE_CLUMP_ONE_IN = 5
/** A clump at a thing's foot keeps this far (tiles) from every other piece's foot. */
const FOOT_CLUMP_CLEARANCE_TILES = 0.6
/** One decor piece on about one free grass cell in this many (open lawn stays mostly open: the weight is at things). */
const DECOR_ONE_IN = 13
/** Decor keeps this far (tiles) from any other piece's foot, so it never sits under a prop or a tree. */
const DECOR_CLEARANCE_TILES = 2.5
/**
 * The garden's fence is drawn by the game from the player's doc (#139): no piece of it is in the map, and decor keeps off
 * every cell it stands on at any step, as well as off the field.
 */
const GARDEN_FENCE_CELLS = new Set(fenceCellsOfEveryStep({ u: FIELD.u0, v: FIELD.v0 }).map(({ u, v }) => `${u},${v}`))
const isGardenGround = (u: number, v: number) => inRect(FIELD, u, v) || GARDEN_FENCE_CELLS.has(`${u},${v}`)
/** Decor stays out of the house's ground (its footprint is large and the porch reaches out). */
const HOUSE_AREA: CellRect = { u0: 6, v0: 5, u1: 17, v1: 15 }

function decorPieces(ground: Ground, others: readonly Placed[]): Placed[] {
  const decor: Placed[] = []
  const inHouse = (u: number, v: number) =>
    u >= HOUSE_AREA.u0 && u <= HOUSE_AREA.u1 && v >= HOUSE_AREA.v0 && v <= HOUSE_AREA.v1
  const onLawn = (u: number, v: number) =>
    ground.terrainOf(Math.floor(u), Math.floor(v)) === GROUND_TERRAIN.grass &&
    !isGardenGround(Math.floor(u), Math.floor(v)) &&
    others.every(([, pu, pv]) => Math.hypot(pu - u, pv - v) > DECOR_CLEARANCE_TILES)
  const free = (u: number, v: number) =>
    others.every(([, pu, pv]) => Math.hypot(pu - u, pv - v) > DECOR_CLEARANCE_TILES) &&
    decor.every(([, pu, pv]) => Math.hypot(pu - u, pv - v) > 1)
  for (let v = 1; v < MAP_SIZE_TILES - 1; v++) {
    for (let u = 1; u < MAP_SIZE_TILES - 1; u++) {
      const noise = cellNoise(u, v)
      if (noise % DECOR_ONE_IN !== 0 || inHouse(u, v)) continue
      if (ground.terrainOf(u, v) !== GROUND_TERRAIN.grass || isGardenGround(u, v)) continue
      // A spot inside the cell from the same hash, so decor does not line up on the grid.
      const at: [number, number] = [
        u + 0.2 + (Math.floor(noise / 7) % 7) / 10,
        v + 0.2 + (Math.floor(noise / 49) % 5) / 7,
      ]
      if (!free(at[0], at[1])) continue
      const frame = DECOR_FRAMES[noise % DECOR_FRAMES.length]!
      decor.push([frame, at[0], at[1]])
      if (frame.startsWith('tufo_')) decor.push(...clumpAround(at, noise, (cu, cv) => onLawn(cu, cv)))
    }
  }
  return [...decor, ...footClumps(ground, others, decor)]
}

/** Clumps at the feet of trees, bushes and fence corners, and on lawn along the paths. */
function footClumps(ground: Ground, others: readonly Placed[], decor: readonly Placed[]): Placed[] {
  const clumps: Placed[] = []
  const lawn = (u: number, v: number) =>
    ground.terrainOf(Math.floor(u), Math.floor(v)) === GROUND_TERRAIN.grass &&
    !isGardenGround(Math.floor(u), Math.floor(v))
  const clear = (u: number, v: number) =>
    lawn(u, v) &&
    others.every(([, pu, pv]) => Math.hypot(pu - u, pv - v) > FOOT_CLUMP_CLEARANCE_TILES) &&
    [...decor, ...clumps].every(([, pu, pv]) => Math.hypot(pu - u, pv - v) > FOOT_CLUMP_CLEARANCE_TILES)
  // A clump's own tufts sit closer than the clearance: only the lawn and the standing pieces bound them.
  const roomy = (u: number, v: number) =>
    lawn(u, v) && others.every(([, pu, pv]) => Math.hypot(pu - u, pv - v) > FOOT_CLUMP_CLEARANCE_TILES)
  const grow = (u: number, v: number, more?: number) => {
    const noise = cellNoise(Math.floor(u * 3), Math.floor(v * 3))
    if (!clear(u, v)) return
    clumps.push([GRASS_CLUMP_FORMS[noise % GRASS_CLUMP_FORMS.length]!, u, v])
    clumps.push(...clumpAround([u, v], noise, roomy, more))
  }
  const at = (u: number, v: number): [number, number] => [u + FOOT_CLUMP_OFFSET[0], v + FOOT_CLUMP_OFFSET[1]]
  others.forEach(([piece, u, v]) => {
    if (BIG_CLUMP_PIECES.some((name) => piece.startsWith(name))) grow(...at(u, v), FOOT_CLUMP_MORE.big)
  })
  for (let v = 1; v < MAP_SIZE_TILES - 1; v++)
    for (let u = 1; u < MAP_SIZE_TILES - 1; u++) {
      const besidePath = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([du, dv]) => ground.terrainOf(u + du!, v + dv!) === GROUND_TERRAIN.path)
      if (besidePath && lawn(u, v) && cellNoise(u, v) % PATH_EDGE_CLUMP_ONE_IN === 0)
        grow(u + 0.5, v + 0.5, FOOT_CLUMP_MORE.small)
    }
  return clumps
}

/** The tufts around a clump's first one: 2 to 4, forms and count from the cell's hash, only on free lawn. */
function clumpAround(
  at: readonly [number, number],
  noise: number,
  onLawn: (u: number, v: number) => boolean,
  count?: number,
): Placed[] {
  const more = count ?? GRASS_CLUMP_MIN_MORE + ((noise >> 3) % (GRASS_CLUMP_OFFSETS.length - GRASS_CLUMP_MIN_MORE + 1))
  const clump: Placed[] = []
  for (let i = 0; i < more; i++) {
    const [du, dv] = GRASS_CLUMP_OFFSETS[i]!
    const u = at[0] + du
    const v = at[1] + dv
    if (onLawn(u, v)) clump.push([GRASS_CLUMP_FORMS[(noise >> (5 + i)) % GRASS_CLUMP_FORMS.length]!, u, v])
  }
  return clump
}

function layGround(water: readonly [number, number][]): Ground {
  const ground = newGround(MAP_SIZE_TILES, MAP_SIZE_TILES)
  for (const rect of PATH) layCells(ground, cellsOf(rect), GROUND_TERRAIN.path)
  layCells(ground, cellsOf(TILLED), GROUND_TERRAIN.tilled)
  layCells(ground, water, GROUND_TERRAIN.water)
  return ground
}

/** Whether a point lies in the stream: within the line's half width (eased between its points) of the centre line. */
function inStream(u: number, v: number): boolean {
  for (let i = 1; i < STREAM_LINE.length; i++) {
    const [au, av, aw] = STREAM_LINE[i - 1]!
    const [bu, bv, bw] = STREAM_LINE[i]!
    const du = bu - au
    const dv = bv - av
    const t = Math.max(0, Math.min(1, ((u - au) * du + (v - av) * dv) / (du * du + dv * dv)))
    const ease = t * t * (3 - 2 * t)
    if (Math.hypot(u - (au + t * du), v - (av + t * dv)) <= aw + (bw - aw) * ease) return true
  }
  return false
}

/** The stream's cells on the map. Throws if it comes nearer the path or the field than the grass gap allows. */
function streamCells(): [number, number][] {
  const cells: [number, number][] = []
  for (let v = 0; v < MAP_SIZE_TILES; v++) {
    for (let u = 0; u < MAP_SIZE_TILES; u++) {
      if (inStream(u + 0.5, v + 0.5)) cells.push([u, v])
    }
  }
  const gap = STREAM_GRASS_GAP_CELLS
  const widened = (rect: CellRect): CellRect => ({
    u0: rect.u0 - gap,
    v0: rect.v0 - gap,
    u1: rect.u1 + gap,
    v1: rect.v1 + gap,
  })
  for (const rect of [...PATH, FIELD]) {
    if (cells.some(([u, v]) => inRect(widened(rect), u, v)))
      throw new Error('the stream comes too near the path or field')
  }
  return cells
}

/** Runs of water cells in each row, as rectangles (the water's collision and zone). */
function rowRuns(cells: readonly [number, number][]): CellRect[] {
  const runs: CellRect[] = []
  const sorted = [...cells].sort((a, b) => a[1] - b[1] || a[0] - b[0])
  for (const [u, v] of sorted) {
    const last = runs[runs.length - 1]
    if (last && last.v0 === v && last.u1 === u - 1) last.u1 = u
    else runs.push({ u0: u, v0: v, u1: u, v1: v })
  }
  return runs
}

/** Whether a piece's foot stands clear of the water. */
const clearOfWater =
  (water: readonly [number, number][]) =>
  ([, u, v]: Placed): boolean =>
    water.every(([wu, wv]) => Math.hypot(wu + 0.5 - u, wv + 0.5 - v) > STREAM_CLEARANCE_TILES)

/** Clumps of tufts and stones half in the water on grass cells beside the stream, picked by a fixed hash. */
function bankDecor(water: readonly [number, number][], others: readonly Placed[]): Placed[] {
  if (!water.length) return []
  const isWater = new Set(water.map(([u, v]) => `${u},${v}`))
  const sides: readonly (readonly [number, number])[] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]
  const decor: Placed[] = [...BACKWATER_STONES]
  const clear = (u: number, v: number) => others.every(([, pu, pv]) => Math.hypot(pu - u, pv - v) >= 1)
  for (let v = 0; v < MAP_SIZE_TILES; v++) {
    for (let u = 0; u < MAP_SIZE_TILES; u++) {
      if (isWater.has(`${u},${v}`) || [...PATH, FIELD].some((rect) => inRect(rect, u, v))) continue
      const toWater = sides.find(([du, dv]) => isWater.has(`${u + du},${v + dv}`))
      if (!toWater) continue
      const noise = cellNoise(u, v)
      if (noise % BANK_STONES_ONE_IN === 1) {
        // Moved toward the water so the stone sits on the bank's line (the drawn border wanders inside the cells).
        const at: Placed = [
          BANK_STONE_FRAMES[noise % BANK_STONE_FRAMES.length]!,
          u + 0.5 + toWater[0] * BANK_STONE_REACH_TILES,
          v + 0.5 + toWater[1] * BANK_STONE_REACH_TILES,
        ]
        if (clear(at[1], at[2])) decor.push(at)
      } else if (noise % BANK_TUFTS_ONE_IN === 0) {
        const count = 3 + (noise % 2)
        for (const [du, dv] of TUFT_CLUMP.slice(0, count)) {
          const at: Placed = [
            BANK_TUFT_FRAMES[(noise + decor.length) % BANK_TUFT_FRAMES.length]!,
            u + 0.5 + du,
            v + 0.5 + dv,
          ]
          if (clear(at[1], at[2])) decor.push(at)
        }
      }
    }
  }
  return decor
}

// The low western grass beside the yard (u 5–8, v 16–34) frames the future
// Corredeira in Serra and Lagoa in Mata. Only the banks are drawn; neither is water yet.
// Keep the expansion area east of the gate free for buildings.
const GROVES: readonly Placed[] = [
  ['arvore_larga', 3.1, 33],
  ['arvore_larga', 4.5, 34.7],
  ['arvore', 6, 32.9],
  ['arvore_larga', 5.3, 31.4],
  ['arvore', 4.1, 28.1],
  ['arvore_larga', 4.3, 26],
  ['arvore', 3.5, 19],
  ['arvore_larga', 3.5, 14.5],
  ['arvore_larga', 2, 10],
  ['arvore', 3.4, 6],
  ['arvore', 8.2, 4.7],
  ['arvore', 22, 1.4],
  ['arvore_larga', 18.5, 34.9],
  ['arvore', 31.6, 31.4],
  ['arvore_larga', 32.3, 17],
  ['arvore', 33.4, 23],
]
const BANKS: readonly [number, number][] = [
  [6, 34.7],
  [7.6, 31.4],
  [8.1, 29.4],
  [6, 29.4],
  [6, 25.4],
  [6.2, 22.7],
  [3, 17],
  [17, 35.1],
  [27, 32],
  [31, 21.4],
  [4, 7.7],
  [2, 8.4],
]

/** A pair on each farm, at the edge of a grove or on the near bank. Same two-day return as twigs. */
const FINDS: Record<FarmMapFile, Placed[]> = {
  [FARM_MAP_FILE.plain]: [
    [FORAGE.campo, 6.5, 21.5],
    [FORAGE.campo, 27.5, 17.5],
  ],
  [FARM_MAP_FILE.mountain]: [
    [FORAGE.serra, 4.5, 15.5],
    [FORAGE.serra, 32.5, 13.5],
  ],
  [FARM_MAP_FILE.forest]: [
    [FORAGE.mata, 4.5, 15.5],
    [FORAGE.mata, 5.5, 28.5],
  ],
  [FARM_MAP_FILE.river]: [
    [FORAGE.rio, 9.5, 20.5],
    [FORAGE.rio, 9.5, 29.5],
  ],
}

/**
 * The bridge to the Rio da estrada (#275; Lucas 2026-12-23: it leaves by the top, so every farm meets at the one river
 * up there): only its first half stands on the farm, cut flush by the back-right edge, on lawn that is open in every
 * variant. It stays a ruin, its deck blocked, until Tio Cedinho repairs it (#272); the door at the edge leads to the
 * river. The cells beside the deck are its rails.
 */
const BRIDGE_DECK: CellRect = { u0: 16, v0: 0, u1: 16, v1: 1 }
const BRIDGE_FOOT = [16.5, 1] as const
const FROM_RIVER_TILE = [16.5, 2.6] as const

function addBridgeHead(map: TiledMapWriter): void {
  map.addPieces([['ponte_ruina', BRIDGE_FOOT[0], BRIDGE_FOOT[1]]])
  map.addZone('ponte', BRIDGE_ZONE_KIND, BRIDGE_DECK)
  for (const du of [-1, 1]) map.addCollision({ ...BRIDGE_DECK, u0: BRIDGE_DECK.u0 + du, u1: BRIDGE_DECK.u1 + du })
  const end = { ...BRIDGE_DECK, v1: BRIDGE_DECK.v0 }
  map.addDoor(RIVER_DOOR, end, MAP_ID.river, RIVER_SPAWN.fromFarm)
  map.addSpawn(RIVER_SPAWN.farmFromRiver, FROM_RIVER_TILE[0], FROM_RIVER_TILE[1])
}

/**
 * Writes one farm map. Piece ids are kept: the doc keys wild things by them, so a piece standing today keeps its place
 * in the list and new pieces (the repairs') go last.
 */
function writeMap(file: FarmMapFile, water: readonly [number, number][]): void {
  const ground = layGround(water)
  const map = new TiledMapWriter(ground, `farm (${file}) written by tools/make-farm-map.ts`)
  const greenery = water.length ? [...GREENERY, ...FAR_BANK_GREENERY] : GREENERY
  const yard = YARD.filter(clearOfWater(water))
  const outskirts = [...greenery, ...CLEARABLES].filter(clearOfWater(water))
  const standing = [...yard, ...outskirts]
  const bank = bankDecor(water, standing)
  // Moving the bica must not reshuffle the lawn decoration and renumber the repair pieces in old saves.
  const decorAnchors = BROKEN_PIECES.map((piece): Placed =>
    piece[0] === 'bica_quebrada' ? ['bica_quebrada', 17, 14.4] : piece,
  )
  const decor = decorPieces(ground, [...standing, ...bank, ...decorAnchors])
  map.addPieces(yard)
  map.reserveObjectId() // Retired village sign. Existing saves still refer to all later ids.
  map.addPieces([...outskirts, ...GATE_PIECES, ...bank, ...decor, ...BROKEN_PIECES])
  for (const run of rowRuns(water)) {
    map.addCollision(run)
    map.addZone(STREAM_NAME, ZONE_KIND.water, run)
  }
  map.addSpawn(DEFAULT_SPAWN, SPAWN_TILE[0], SPAWN_TILE[1])
  map.addSpawn(MAP_SPAWN.farmFromVillage, FROM_VILLAGE_TILE[0], FROM_VILLAGE_TILE[1])
  map.addZone('field', 'plot', FIELD)
  map.addDoor('porteira', GATE, MAP_ID.trail, TRAIL_MAP.fromFarmSpawn)
  map.addSpawn(MAP_SPAWN.farmFromHouse, 11.5, 15)
  map.addDoor('casa', { u0: 11, v0: 14, u1: 11, v1: 14 }, INTERIOR_MAP.house, MAP_SPAWN.houseFromFarm, {
    interior: true,
    private: true,
  })
  // Append after all shared object ids. Saves address trees and moved pieces by Tiled id.
  if (file === FARM_MAP_FILE.mountain || file === FARM_MAP_FILE.forest) {
    const mountain = file === FARM_MAP_FILE.mountain
    map.addPieces(
      BANKS.map(([u, v]) => [mountain ? 'rochedo' : 'arbusto', u, v]),
      { scenery: true },
    )
    map.addPieces(
      GROVES.map(([frame, u, v]) => [mountain ? 'pinheiro' : frame, u, v]),
      { scenery: true },
    )
  }
  map.addPieces(FINDS[file].map(([id, u, v]) => [forageFrame(id), u, v]))
  // Append the instruments after all persisted piece ids. The station starts as an empty plot.
  if (file === FARM_MAP_FILE.plain) for (let i = 0; i < BANKS.length + GROVES.length; i++) map.reserveObjectId()
  map.addPieces([
    ['termometro', 10.55, 11.25],
    ['estacao', 18.15, 12.75],
  ])
  addBridgeHead(map)
  map.write(`${file}.tmj`)
}

/** The maps of one `--<name>-only` flag, or every map without one. */
const only = process.argv.map((arg) => /^--(\w+)-only$/.exec(arg)?.[1]).find(Boolean)
const writes = (maps: 'farms' | 'estufa' | 'coop' | 'barn' | 'house') => !only || only === maps

/**
 * The tilesets of a building's inside, which embeds only the pieces it shows: a machine or a decoration standing there
 * borrows its footprint from the yard's map.
 */
function roomTilesets(frames: readonly string[]): MapTilesets {
  const tilesets = readMapTilesets()
  const { pieces } = tilesets
  pieces.tiles = pieces.tiles
    ?.filter(({ properties }) => properties.some(({ value }) => frames.includes(value)))
    .map((tile, id) => ({ ...tile, id }))
  pieces.tilecount = pieces.tiles?.length
  return tilesets
}

if (writes('farms')) {
  writeMap(FARM_MAP_FILE.plain, [])
  writeMap(FARM_MAP_FILE.river, streamCells())
  writeMap(FARM_MAP_FILE.mountain, [])
  writeMap(FARM_MAP_FILE.forest, [])
  writeRiverMap()
}

if (writes('estufa')) {
  for (const side of ESTUFA_SIDES) {
    const width = side + 2
    const sill = Math.floor((width - 1) / 2)
    const frame = 'estufa-sala_' + side
    const ground = newGround(width, width + 1)
    const room = new TiledMapWriter(ground, 'Estufa with a one-cell walk and threshold', roomTilesets([frame]))
    room.addPieces([[frame, width / 2, width / 2]])
    room.addZone('field', ZONE_KIND.plot, { u0: 1, v0: 1, u1: side, v1: side })
    room.addCollision({ u0: 0, v0: width, u1: sill - 1, v1: width })
    room.addCollision({ u0: sill + 1, v0: width, u1: width - 1, v1: width })
    room.addSpawn(DEFAULT_SPAWN, sill + 0.5, width - 0.5)
    room.addSpawn(MAP_SPAWN.houseFromFarm, sill + 0.5, width - 0.5)
    room.addDoor('sair', { u0: sill, v0: width, u1: sill, v1: width }, MAP_ID.farm, MAP_SPAWN.farmFromEstufa, {
      interior: true,
    })
    room.write(ESTUFA_FILES[side] + '.tmj')
  }
}

// Share the farm writer and tilesets. A barn or coop upgrade keeps a single logical map id.
for (const barn of [false, true])
  for (const size of barn ? BARN_SIZES : COOP_SIZES) {
    if (!writes(barn ? 'barn' : 'coop')) continue
    const frame = barn ? ({ 4: 8, 8: 12, 12: 'celeiro' } as const)[size] : size,
      sill = barn ? 'galinheiro-soleira_celeiro' : 'galinheiro-soleira'
    const [w, h] = (barn ? BARN_FLOOR : COOP_FLOOR)[size],
      x = w / 2 - 1
    const fixtures: readonly Placed[] = [
      ['galinheiro-chao_' + frame, w / 2, h / 2],
      ['galinheiro-parede_' + frame, w / 2, h / 2],
      [sill, x + (barn ? 1 : 0.5), h + 0.5],
    ]
    const room = new TiledMapWriter(
      newGround(w, h + 1),
      barn ? 'Barn with a double door' : 'Coop with a walkable threshold',
      roomTilesets(fixtures.map(([name]) => name)),
    )
    room.addPieces(fixtures)
    if (barn) {
      for (const { side, feeder } of barnStations(size)) {
        const u0 = Math.floor(feeder.x),
          v0 = Math.floor(feeder.y)
        room.addCollision({ u0, v0, u1: u0 + Number(side), v1: v0 + Number(!side) })
      }
    } else {
      room.addCollision({ u0: 0, v0: 0, u1: w - 1, v1: 0 })
      room.addCollision({ u0: 0, v0: 1, u1: 0, v1: h - 1 })
    }
    room.addCollision({ u0: 0, v0: h, u1: x - 1, v1: h })
    room.addCollision({ u0: x + (barn ? 2 : 1), v0: h, u1: w - 1, v1: h })
    room.addSpawn(DEFAULT_SPAWN, x + (barn ? 1 : 0.5), h - 0.5)
    room.addSpawn(MAP_SPAWN.houseFromFarm, x + (barn ? 1 : 0.5), h - 0.5)
    room.addDoor(
      'sair',
      { u0: x, v0: h, u1: x + Number(barn), v1: h },
      MAP_ID.farm,
      barn ? MAP_SPAWN.farmFromBarn : MAP_SPAWN.farmFromCoop,
      { interior: true },
    )
    room.write((barn ? BARN_FILES : COOP_FILES)[size] + '.tmj')
  }

/** The farmhouse's floor without the row of its sill, by renovation: the kitchen joins the bedroom on its right (#803). */
const HOUSE_FLOOR = { 'casa-quarto': [6, 6], 'casa-cozinha': [10, 6] } as const satisfies Record<HouseFile, unknown>
const BEDROOM: readonly Placed[] = [
  ['quarto-assoalho', 3, 3],
  ['quarto-soleira', 2.5, 6.5],
  ['quarto-parede', 3, 3],
  ['janela', 1, 3],
  ['esteira', 1, 2],
  ['esteira-cobertor_recolhido', 1, 2],
  ['mesinha', 4.75, 3.125],
  ['banquinho', 4.25, 3.75],
]
/** In the order they are drawn. */
const KITCHEN: readonly Placed[] = [
  ['cozinha-piso', 8, 3],
  ['cozinha-tapete', 7.934, 1.42],
  ['cozinha-parede', 8, 3],
  ['cozinha-armario', 6.475, 0.238],
  ['fogao', 7.934, 0.459],
  ['cozinha-pia', 9.414, 0.359],
]
/** Every size keeps the bedroom, its door and the spawn in the same place, so nothing standing in it moves. */
if (writes('house'))
  for (const file of HOUSE_FILES) {
    const [w, h] = HOUSE_FLOOR[file]
    const furniture = file === INTERIOR_MAP.house ? BEDROOM : [...BEDROOM, ...KITCHEN]
    const tilesets = roomTilesets(furniture.map(([frame]) => frame))
    const room = new TiledMapWriter(newGround(w, h + 1), 'Farmhouse with one walkable threshold', tilesets)
    room.addPieces(furniture)
    room.addCollision({ u0: 0, v0: h, u1: 1, v1: h })
    room.addCollision({ u0: 3, v0: h, u1: w - 1, v1: h })
    room.addZone('cama', 'cama', { u0: 0, v0: 1, u1: 1, v1: 2 })
    room.addSpawn(DEFAULT_SPAWN, 2.5, h - 0.5)
    room.addSpawn(MAP_SPAWN.houseFromFarm, 2.5, h - 0.5)
    room.addDoor('sair', { u0: 2, v0: h, u1: 2, v1: h }, MAP_ID.farm, MAP_SPAWN.farmFromHouse, { interior: true })
    room.write(file + '.tmj')
  }
