/**
 * Writes the basic farm map (maps/farm.tmj): atelier's iso ground (grass, a dirt path, a tilled patch), the stone
 * house, the well, a fenced field (the plot zone), yard props, trees, things to clear later and small ground decor.
 *
 * The ground is laid from terrain cells through @ff2/shared's Ground, so every cell gets the tile of its corners at
 * its place in the tileset's period block (Tiled's terrain brush picks at random and would show seams). Pieces are
 * tile objects of atelier's pieces tileset (maps/tilesets/atelier/pecas.tsj), embedded as Phaser needs.
 * Run `pnpm art:export` first so both tilesets are current. Once the map is edited by hand in Tiled, stop
 * regenerating it (paint the ground with the "chao" terrain brush; the game re-lays tiles by their corners).
 * usage: pnpm map:farm
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  DEFAULT_SPAWN,
  Ground,
  GROUND_TERRAIN,
  GroundTileset,
  MAP_LAYER,
  MAP_OBJECT_CLASS,
  MAP_PROPERTY,
  TILE_HALF_WIDTH,
  atDensity,
  TILE_HEIGHT,
  TILE_WIDTH,
  type GroundTilesetData,
} from '@ff2/shared'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const MAPS_DIR = join(ROOT, 'maps')
const TILESET_DIR = 'tilesets/atelier'
const PIECES_TILESET_FILE = join(MAPS_DIR, TILESET_DIR, 'pecas.tsj')
const GROUND_TILESET_FILE = join(MAPS_DIR, TILESET_DIR, 'chao.tsj')
const GROUND_INFO_FILE = join(ROOT, 'apps/client/public/assets/atelier/tiles/chao.json')
const MAP_FILE = 'farm.tmj'

const MAP_SIZE_TILES = 36
const GROUND_FIRST_GID = 1

/** A rectangle of cells, inclusive. */
interface CellRect {
  u0: number
  v0: number
  u1: number
  v1: number
}
const cellsOf = ({ u0, v0, u1, v1 }: CellRect): [number, number][] => {
  const cells: [number, number][] = []
  for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) cells.push([u, v])
  return cells
}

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

type Placed = readonly [frame: string, u: number, v: number]

/** The yard: house, well and the props that make it lived in. */
const YARD: readonly Placed[] = [
  ['casa-pedra', 12, 11],
  ['poco', 19, 9.5],
  ['barril', 15.4, 10.2],
  ['caixote', 15.6, 11.4],
  ['lenha', 9.2, 12.6],
  ['balde', 17.6, 10.8],
  ['caixa-correio', 13.6, 31.5],
  ['placa', 9.8, 29.5],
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
  'florzinhas_p',
  'florzinhas_m',
  'florzinhas_g',
  'pedrinhas_p',
  'pedrinhas_m',
] as const
/** One decor piece on about one free grass cell in this many. */
const DECOR_ONE_IN = 7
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

/** A cheap deterministic hash so the decor lands the same on every run. */
const cellNoise = (u: number, v: number) => (((u * 73856093) ^ (v * 19349663)) >>> 0) % 1000

function decorPieces(ground: Ground, others: readonly Placed[]): Placed[] {
  const decor: Placed[] = []
  const inHouse = (u: number, v: number) =>
    u >= HOUSE_AREA.u0 && u <= HOUSE_AREA.u1 && v >= HOUSE_AREA.v0 && v <= HOUSE_AREA.v1
  const free = (u: number, v: number) =>
    others.every(([, pu, pv]) => Math.hypot(pu - u, pv - v) > DECOR_CLEARANCE_TILES) &&
    decor.every(([, pu, pv]) => Math.hypot(pu - u, pv - v) > 1)
  for (let v = 1; v < MAP_SIZE_TILES - 1; v++) {
    for (let u = 1; u < MAP_SIZE_TILES - 1; u++) {
      const noise = cellNoise(u, v)
      if (noise % DECOR_ONE_IN !== 0 || inHouse(u, v)) continue
      if (ground.terrainOf(u, v) !== GROUND_TERRAIN.grass || inRect(FIELD, u, v)) continue
      // A spot inside the cell from the same hash, so decor does not line up on the grid.
      const at: [number, number] = [u + 0.2 + (noise % 7) / 10, v + 0.2 + (noise % 5) / 7]
      if (!free(at[0], at[1])) continue
      decor.push([DECOR_FRAMES[noise % DECOR_FRAMES.length]!, at[0], at[1]])
    }
  }
  return decor
}

const inRect = (rect: CellRect, u: number, v: number) => u >= rect.u0 && u <= rect.u1 && v >= rect.v0 && v <= rect.v1

function layGround(): Ground {
  const info = JSON.parse(readFileSync(GROUND_INFO_FILE, 'utf8')) as GroundTilesetData
  const ground = new Ground(new GroundTileset(info), MAP_SIZE_TILES, MAP_SIZE_TILES)
  const lay = (cells: [number, number][], terrain: string) => {
    for (const [u, v] of cells) {
      if (!ground.setCell(u, v, terrain)) throw new Error(`cannot lay ${terrain} at ${u},${v}: three terrains meet`)
    }
  }
  for (const rect of PATH) lay(cellsOf(rect), GROUND_TERRAIN.path)
  lay(cellsOf(TILLED), GROUND_TERRAIN.tilled)
  return ground
}

function groundData(ground: Ground): number[] {
  const data: number[] = []
  for (let v = 0; v < MAP_SIZE_TILES; v++) {
    for (let u = 0; u < MAP_SIZE_TILES; u++) {
      const tile = ground.tileAt(u, v)
      if (tile < 0) throw new Error(`no ground tile for cell ${u},${v}`)
      data.push(GROUND_FIRST_GID + tile)
    }
  }
  return data
}

let nextObjectId = 1
/** In an isometric Tiled map, object coordinates measure both ground axes in tile-height pixels. */
const toPixels = (tiles: number) => tiles * TILE_HEIGHT
const property = (name: string, value: string) => ({ name, type: 'string', value })

interface TilesetFile {
  tilecount?: number
  tiles?: {
    id: number
    image: string
    imagewidth: number
    imageheight: number
    properties: { name: string; value: string }[]
  }[]
  image?: string
  [key: string]: unknown
}

const readTileset = (file: string) => JSON.parse(readFileSync(file, 'utf8')) as TilesetFile
const groundTileset = readTileset(GROUND_TILESET_FILE)
const piecesTileset = readTileset(PIECES_TILESET_FILE)
const PIECES_FIRST_GID = GROUND_FIRST_GID + (groundTileset.tilecount ?? 0)

/** Image paths in a tileset are relative to it; in the map they are relative to the map. */
const embeddedGroundTileset = {
  ...groundTileset,
  firstgid: GROUND_FIRST_GID,
  image: `${TILESET_DIR}/${groundTileset.image}`,
}
const embeddedPiecesTileset = {
  ...piecesTileset,
  firstgid: PIECES_FIRST_GID,
  tiles: piecesTileset.tiles?.map((tile) => ({ ...tile, image: `${TILESET_DIR}/${tile.image}` })),
}

function pieceTile(frame: string) {
  const tile = piecesTileset.tiles?.find((candidate) =>
    candidate.properties.some((entry) => entry.name === MAP_PROPERTY.frame && entry.value === frame),
  )
  if (!tile) throw new Error(`piece "${frame}" is not in atelier's pieces tileset; run pnpm art:export`)
  return tile
}

function pieceObject([frame, u, v]: Placed) {
  const tile = pieceTile(frame)
  return {
    id: nextObjectId++,
    name: '',
    type: MAP_OBJECT_CLASS.piece,
    gid: PIECES_FIRST_GID + tile.id,
    x: toPixels(u),
    y: toPixels(v),
    width: tile.imagewidth,
    height: tile.imageheight,
    rotation: 0,
    visible: true,
  }
}

function objectLayer(id: number, name: string, objects: object[]) {
  return { id, name, type: 'objectgroup', draworder: 'topdown', objects, opacity: 1, visible: true, x: 0, y: 0 }
}

function writeMap(): void {
  const ground = layGround()
  const standing = [...YARD, ...fencePieces(), ...GREENERY, ...CLEARABLES]
  const pieces = [...standing, ...decorPieces(ground, standing)].map(pieceObject)
  const spawn = {
    id: nextObjectId++,
    name: DEFAULT_SPAWN,
    type: MAP_OBJECT_CLASS.spawn,
    x: toPixels(SPAWN_TILE[0]),
    y: toPixels(SPAWN_TILE[1]),
    width: 0,
    height: 0,
    point: true,
    rotation: 0,
    visible: true,
  }
  const pondWater = {
    id: nextObjectId++,
    name: 'agua',
    type: '',
    x: toPixels(POND_TILE[0] - POND_WATER_RADIUS_TILES),
    y: toPixels(POND_TILE[1] - POND_WATER_RADIUS_TILES),
    width: toPixels(2 * POND_WATER_RADIUS_TILES),
    height: toPixels(2 * POND_WATER_RADIUS_TILES),
    ellipse: true,
    rotation: 0,
    visible: true,
  }
  const field = {
    id: nextObjectId++,
    name: 'field',
    type: MAP_OBJECT_CLASS.zone,
    x: toPixels(FIELD.u0),
    y: toPixels(FIELD.v0),
    width: toPixels(FIELD.u1 - FIELD.u0 + 1),
    height: toPixels(FIELD.v1 - FIELD.v0 + 1),
    rotation: 0,
    visible: true,
    properties: [property(MAP_PROPERTY.zoneKind, 'plot')],
  }
  const map = {
    type: 'map',
    version: '1.10',
    tiledversion: '1.11.0',
    orientation: 'isometric',
    renderorder: 'right-down',
    infinite: false,
    width: MAP_SIZE_TILES,
    height: MAP_SIZE_TILES,
    tilewidth: TILE_WIDTH,
    tileheight: TILE_HEIGHT,
    nextlayerid: 7,
    nextobjectid: nextObjectId,
    properties: [property('note', 'basic farm written by tools/make-farm-map.ts')],
    tilesets: [embeddedGroundTileset, embeddedPiecesTileset],
    layers: [
      {
        id: 1,
        name: MAP_LAYER.ground,
        type: 'tilelayer',
        width: MAP_SIZE_TILES,
        height: MAP_SIZE_TILES,
        data: groundData(ground),
        opacity: 1,
        visible: true,
        x: 0,
        y: 0,
      },
      objectLayer(2, MAP_LAYER.pieces, pieces),
      objectLayer(3, MAP_LAYER.collision, [pondWater]),
      objectLayer(4, MAP_LAYER.spawns, [spawn]),
      objectLayer(5, MAP_LAYER.zones, [field]),
      objectLayer(6, MAP_LAYER.doors, []),
    ],
  }
  writeFileSync(join(MAPS_DIR, MAP_FILE), `${JSON.stringify(map)}\n`)
  console.log(`wrote ${join(MAPS_DIR, MAP_FILE)}: ${pieces.length} pieces`)
}

writeMap()
