/**
 * Writes the basic farm map (maps/farm.tmj): atelier's iso ground (grass, a dirt path, a tilled patch), the stone
 * house, the well, a fenced field (the plot zone), yard props, trees, things to clear later, small ground decor and
 * the gate to the village.
 *
 * The ground is laid from terrain cells through @ff2/shared's Ground, so every cell gets the tile of its corners at
 * its place in the tileset's period block (Tiled's terrain brush picks at random and would show seams). Pieces are
 * tile objects of atelier's pieces tileset (maps/tilesets/atelier/pecas.tsj), embedded as Phaser needs.
 * Run `pnpm art:export` first so both tilesets are current. Once the map is edited by hand in Tiled, stop
 * regenerating it (paint the ground with the "chao" terrain brush; the game re-lays tiles by their corners).
 * usage: pnpm map:farm
 */
import { DEFAULT_SPAWN, GROUND_TERRAIN, MAP_ID, MAP_SPAWN, TILE_HALF_WIDTH, atDensity, type Ground } from '@ff2/shared'
import {
  cellNoise,
  cellsOf,
  inRect,
  layCells,
  newGround,
  TiledMapWriter,
  type CellRect,
  type Placed,
} from './lib/tiledMapWriter'

const MAP_FILE = 'farm.tmj'

const MAP_SIZE_TILES = 36
/**
 * The dirt path: from the house door down to the farm's entrance at the map edge, and a branch to the field's
 * opening. Path and tilled soil keep two grass cells apart (atelier draws no tile where three terrains meet).
 */
const PATH: readonly CellRect[] = [
  { u0: 11, v0: 14, u1: 12, v1: MAP_SIZE_TILES - 1 },
  { u0: 13, v0: 25, u1: 22, v1: 26 },
]
/** The plot zone (cells): the field inside the fence, where the player tills, plants and waters. */
const FIELD: CellRect = { u0: 17, v0: 16, u1: 24, v1: 23 }
/** Already tilled when the farm is handed over. */
const TILLED: CellRect = { u0: 18, v0: 17, u1: 21, v1: 20 }

/**
 * A straight fence piece (atelier's fence kit: 3 posts, gap 13 at density 1) is 26 density-1 art units long, centred
 * on its middle post; a corner piece is two such runs from its corner post. A tile's side is half its width times
 * sqrt(2) art units on the ground (the 2:1 diamond seen by the iso camera), so a run covers about 1.15 tiles.
 */
const FENCE_RUN_ART_UNITS = atDensity(26)
const FENCE_RUN_TILES = FENCE_RUN_ART_UNITS / (TILE_HALF_WIDTH * Math.SQRT2)
/** Straight runs between the two corner arms of each side; the field's fence side is (n + 2) runs long. */
const FENCE_RUNS_PER_SIDE = 5
const FENCE_SIDE_TILES = (FENCE_RUNS_PER_SIDE + 2) * FENCE_RUN_TILES
/** The front side's middle run is left open: the way into the field. Its broken run waits to be fixed (M2). */
const FENCE_OPENING_RUN = 3
const FENCE_BROKEN_RUN = 1

const SPAWN_TILE = [12.5, 16.5] as const
/**
 * The farm's water (fishing, M6): the pond piece, flat on the ground, and the ellipse of water the farmer cannot walk
 * into (the stone rim stays walkable to cast from). Provisional: the pond is atelier's small biome-card pond.
 */
const POND_TILE = [7.5, 24] as const
const POND_WATER_RADIUS_TILES = 1.1
const POND_WATER_NAME = 'agua'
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
  ['caixote', 15.6, 11.4],
  ['lenha', 9.2, 12.6],
  ['balde', 17.6, 10.8],
  ['caixa-correio', 13.6, 31.5],
  // The signpost by the path reads the way to the village (painted on the piece).
  ['placa-vila', 9.8, 29.5],
  ['lagoa', POND_TILE[0], POND_TILE[1]],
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

/** Things to clear (M2): weeds, rocks, a stump and twigs, some inside the field. */
const CLEARABLES: readonly Placed[] = [
  ['mato', 22.5, 21.5],
  ['mato', 23.5, 18.5],
  ['mato', 7.5, 17.5],
  ['mato', 26.5, 27.5],
  ['mato', 29.5, 22.5],
  ['rocha_pequena', 23.5, 22.5],
  ['rocha_pequena', 6.5, 26.5],
  ['rocha_grande', 28.5, 17.5],
  ['toco', 22.5, 17.5],
  ['toco', 4.5, 16.5],
  ['gravetos', 18.5, 22.5],
  ['gravetos', 15.5, 20.5],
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
/** Tufts around the first one: a big clump hugs a tree root or a bush base, a small one sits by a fence post. */
const FOOT_CLUMP_MORE = { big: 3, small: 1 } as const
const BIG_CLUMP_PIECES = ['arvore', 'pinheiro', 'arbusto']
const SMALL_CLUMP_PIECES = ['cerca-canto', 'cerca-curta', 'cerca-lado']
/** One fence run in this many gets a clump at its post. */
const FENCE_CLUMP_ONE_IN = 3
const PATH_EDGE_CLUMP_ONE_IN = 5
/** A clump at a thing's foot keeps this far (tiles) from every other piece's foot. */
const FOOT_CLUMP_CLEARANCE_TILES = 0.6
/** One decor piece on about one free grass cell in this many (open lawn stays mostly open: the weight is at things). */
const DECOR_ONE_IN = 13
/** Decor keeps this far (tiles) from any other piece's foot, so it never sits under a prop or a tree. */
const DECOR_CLEARANCE_TILES = 2.5
/** Decor stays out of the house's ground (its footprint is large and the porch reaches out). */
const HOUSE_AREA: CellRect = { u0: 6, v0: 5, u1: 17, v1: 15 }

/** The fence round the field: corner pieces at the four corners, straight runs between them. */
function fencePieces(): Placed[] {
  const u0 = FIELD.u0
  const v0 = FIELD.v0
  const u1 = u0 + FENCE_SIDE_TILES
  const v1 = v0 + FENCE_SIDE_TILES
  const runCentre = (run: number) => FENCE_RUN_TILES * (1.5 + run)
  const pieces: Placed[] = [
    ['cerca-canto_fundo', u0, v0],
    ['cerca-canto_direita', u1, v0],
    ['cerca-canto_frente', u1, v1],
    ['cerca-canto_esquerda', u0, v1],
  ]
  for (let run = 0; run < FENCE_RUNS_PER_SIDE; run++) {
    const along = runCentre(run)
    pieces.push([run === FENCE_BROKEN_RUN ? 'cerca-quebrada' : 'cerca-curta', u0 + along, v0])
    if (run !== FENCE_OPENING_RUN) pieces.push(['cerca-curta', u0 + along, v1])
    pieces.push(['cerca-lado_desce-esquerda', u0, v0 + along])
    pieces.push(['cerca-lado_desce-esquerda', u1, v0 + along])
  }
  return pieces
}

function decorPieces(ground: Ground, others: readonly Placed[]): Placed[] {
  const decor: Placed[] = []
  const inHouse = (u: number, v: number) =>
    u >= HOUSE_AREA.u0 && u <= HOUSE_AREA.u1 && v >= HOUSE_AREA.v0 && v <= HOUSE_AREA.v1
  const onLawn = (u: number, v: number) =>
    ground.terrainOf(Math.floor(u), Math.floor(v)) === GROUND_TERRAIN.grass &&
    !inRect(FIELD, Math.floor(u), Math.floor(v)) &&
    others.every(([, pu, pv]) => Math.hypot(pu - u, pv - v) > DECOR_CLEARANCE_TILES)
  const free = (u: number, v: number) =>
    others.every(([, pu, pv]) => Math.hypot(pu - u, pv - v) > DECOR_CLEARANCE_TILES) &&
    decor.every(([, pu, pv]) => Math.hypot(pu - u, pv - v) > 1)
  for (let v = 1; v < MAP_SIZE_TILES - 1; v++) {
    for (let u = 1; u < MAP_SIZE_TILES - 1; u++) {
      const noise = cellNoise(u, v)
      if (noise % DECOR_ONE_IN !== 0 || inHouse(u, v)) continue
      if (ground.terrainOf(u, v) !== GROUND_TERRAIN.grass || inRect(FIELD, u, v)) continue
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
    !inRect(FIELD, Math.floor(u), Math.floor(v))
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
  others.forEach(([piece, u, v], n) => {
    if (BIG_CLUMP_PIECES.some((name) => piece.startsWith(name))) grow(...at(u, v), FOOT_CLUMP_MORE.big)
    else if (SMALL_CLUMP_PIECES.some((name) => piece.startsWith(name)) && n % FENCE_CLUMP_ONE_IN === 0)
      grow(...at(u, v), FOOT_CLUMP_MORE.small)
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

function layGround(): Ground {
  const ground = newGround(MAP_SIZE_TILES, MAP_SIZE_TILES)
  for (const rect of PATH) layCells(ground, cellsOf(rect), GROUND_TERRAIN.path)
  layCells(ground, cellsOf(TILLED), GROUND_TERRAIN.tilled)
  return ground
}

function writeMap(): void {
  const ground = layGround()
  const map = new TiledMapWriter(ground, 'basic farm written by tools/make-farm-map.ts')
  const standing = [...YARD, ...fencePieces(), ...GREENERY, ...CLEARABLES]
  map.addPieces([...standing, ...GATE_PIECES, ...decorPieces(ground, standing)])
  map.addCollisionEllipse(POND_WATER_NAME, POND_TILE[0], POND_TILE[1], POND_WATER_RADIUS_TILES)
  map.addSpawn(DEFAULT_SPAWN, SPAWN_TILE[0], SPAWN_TILE[1])
  map.addSpawn(MAP_SPAWN.farmFromVillage, FROM_VILLAGE_TILE[0], FROM_VILLAGE_TILE[1])
  map.addZone('field', 'plot', FIELD)
  map.addDoor('porteira', GATE, MAP_ID.village, MAP_SPAWN.villageFromFarm)
  map.write(MAP_FILE)
}

writeMap()
