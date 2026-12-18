/**
 * Writes the floors of A Lavra (#180, docs/design/mine.md): one map per band of five floors (maps/mina-1.tmj,
 * mina-2.tmj, mina-3.tmj), all on the dark `pedra-mina` stone. A floor is a cave block: a wall of boulders along the
 * two back edges, the bank under the two front edges (GroundBanks, as on the farm), outcrops inside that differ by
 * band, the hole the farmer came down by (the way up), and the zones where the day's rocks (#181) and the stair down
 * (#183) may stand. Deeper bands are tighter, with more outcrops and less of the miners' gear.
 * Run `pnpm art:export` first so the tilesets are current.
 * usage: pnpm map:mine
 */
import {
  DEFAULT_SPAWN,
  GROUND_TERRAIN,
  MAP_ID,
  MAP_SPAWN,
  MINE_CART_PIECE,
  MINE_MAP_FILES,
  MINE_ZONE,
  type MineMapFile,
} from '@ff2/shared'
import { cellNoise, inRect, newGround, TiledMapWriter, type CellRect, type Placed } from './lib/tiledMapWriter'

/** Every floor is this many tiles a side: room in front of the way in, so arriving shows cave, not the void past the bank. */
const MAP_SIZE_TILES = 26
/** The boulder wall along the two back edges (top left and top right on screen), never walkable. */
const WALL_TILES = 3
/** Boulders of the wall stand on a jittered grid this many tiles apart. */
const WALL_SPACING = 1.7
const WALL_PIECES: readonly string[] = ['rochedo', 'rocha_grande', 'rochedo', 'rochedo', 'rocha_grande']
/** The last row and column before the bank: the farmer never walks off the block's front edges. */
const FRONT_EDGE_TILES = 1

/** Loose stone on the floor so the slabs never read as rows (critic on #185); no footprint, never the gravel a broken rock leaves. */
const LOOSE_STONES: readonly string[] = [
  'pedrinhas_p',
  'pedrinhas_cinco',
  'pedrinhas_m',
  'pedrinhas_trio',
  'pedrinhas_dupla',
]
/** One cell in this many gets a loose stone. */
const LOOSE_STONE_ONE_IN = 9

/** What one band's floor looks like. */
interface MineFloorLayout {
  note: string
  /** The cell of the hole the farmer came down by: its door leads up to the village. */
  hole: readonly [u: number, v: number]
  /** Rock outcrops inside the cave (boulders with footprints). */
  outcrops: readonly Placed[]
  /** The miners' gear by the way in, the empty cart (#190) among it. */
  gear: readonly Placed[]
  /** Torches (`tocha`), always lit: the only light underground but floor 1's bit of daylight (Lucas 2026-12-17). */
  torches: readonly Placed[]
  /** Where the day's rocks may stand: kept clear of outcrops, gear and the way in. */
  rocks: readonly CellRect[]
  /** Where the stair down may open: apart from the rock zones, so it never opens under an ore rock. */
  stair: readonly CellRect[]
}

/** The middle rock zone every band shares (the day's rocks are drawn in all rock zones, #181). */
const TEST_ROCK_AREA: CellRect = { u0: 7, v0: 6, u1: 12, v1: 12 }

const LAYOUTS: Readonly<Record<MineMapFile, MineFloorLayout>> = {
  // Floors 1-5: a worked gallery, roomy, with the miners' gear by the way in.
  'mina-1': {
    note: 'A Lavra, floors 1-5 (band 1): a roomy gallery',
    hole: [14, 14],
    outcrops: [
      ['rochedo', 5.2, 17.4],
      ['rocha_grande', 4.8, 19.6],
      ['rochedo', 18.6, 6.2],
    ],
    gear: [
      ['caixote', 16.4, 13.3],
      ['barril', 17.3, 14.3],
      ['lenha', 13.4, 16.8],
      ['tora', 12.6, 17.4],
      ['balde', 15.9, 16.3],
      [MINE_CART_PIECE, 11.6, 14.6],
    ],
    torches: [
      ['tocha', 13.5, 12.8],
      ['tocha', 3.6, 15.4],
      ['tocha', 21.4, 15.0],
      ['tocha', 12.4, 21.4],
    ],
    rocks: [
      TEST_ROCK_AREA,
      { u0: 13, v0: 7, u1: 17, v1: 11 },
      { u0: 4, v0: 8, u1: 6, v1: 13 },
      { u0: 14, v0: 20, u1: 20, v1: 23 },
    ],
    stair: [
      { u0: 7, v0: 17, u1: 11, v1: 19 },
      { u0: 18, v0: 16, u1: 20, v1: 19 },
    ],
  },
  // Floors 6-10: rougher, outcrops break the floor into bays.
  'mina-2': {
    note: 'A Lavra, floors 6-10 (band 2): bays between outcrops',
    hole: [13, 15],
    outcrops: [
      ['rochedo', 5.4, 15.2],
      ['rochedo', 17.0, 13.4],
      ['rocha_grande', 18.6, 7.4],
      ['rochedo', 4.8, 6.0],
      ['rocha_grande', 10.4, 19.6],
    ],
    gear: [
      ['caixote', 15.4, 16.6],
      ['lenha', 11.2, 15.6],
      [MINE_CART_PIECE, 15.6, 20.6],
    ],
    torches: [
      ['tocha', 12.2, 14.3],
      ['tocha', 9.0, 3.6],
      ['tocha', 3.6, 16.8],
      ['tocha', 20.5, 13.0],
      ['tocha', 19.0, 21.0],
    ],
    rocks: [
      TEST_ROCK_AREA,
      { u0: 14, v0: 8, u1: 17, v1: 11 },
      { u0: 4, v0: 9, u1: 6, v1: 12 },
      { u0: 9, v0: 21, u1: 15, v1: 23 },
    ],
    stair: [
      { u0: 5, v0: 17, u1: 8, v1: 19 },
      { u0: 18, v0: 16, u1: 20, v1: 19 },
    ],
  },
  // Floors 11-15: deep and tight, boulders everywhere, nothing left behind by miners but a barrel.
  'mina-3': {
    note: 'A Lavra, floors 11-15 (band 3): deep and tight',
    hole: [14, 15],
    outcrops: [
      ['rochedo', 4.6, 14.8],
      ['rochedo', 6.2, 17.6],
      ['rochedo', 17.8, 14.2],
      ['rocha_grande', 13.4, 4.8],
      ['rochedo', 18.8, 6.6],
      ['rochedo', 19.4, 10.6],
      ['rocha_grande', 10.6, 19.4],
      ['rochedo', 4.4, 5.4],
    ],
    gear: [
      ['barril', 16.4, 16.8],
      [MINE_CART_PIECE, 13.0, 18.2],
    ],
    torches: [
      ['tocha', 13.2, 14.3],
      ['tocha', 9.4, 3.6],
      ['tocha', 20.6, 16.0],
      ['tocha', 8.4, 21.0],
    ],
    rocks: [
      TEST_ROCK_AREA,
      { u0: 13, v0: 8, u1: 17, v1: 11 },
      { u0: 4, v0: 9, u1: 6, v1: 12 },
      { u0: 21, v0: 9, u1: 23, v1: 14 },
    ],
    stair: [
      { u0: 7, v0: 15, u1: 10, v1: 17 },
      { u0: 18, v0: 17, u1: 20, v1: 19 },
    ],
  },
}

/** The farmer comes up out of the hole and stands this far in front of it (towards the camera, tiles). */
const ARRIVAL_IN_FRONT_TILES = 1.5
/** A cart ride (#184) ends with the farmer stepping out this far in front of the cart (towards the camera, tiles). */
const CART_ARRIVAL_IN_FRONT_TILES = 1.4

/** The wall along the back edges: boulders on a jittered grid inside the wall band. */
function wallBoulders(): Placed[] {
  const boulders: Placed[] = []
  for (let v = 0.9; v < MAP_SIZE_TILES; v += WALL_SPACING) {
    for (let u = 0.9; u < MAP_SIZE_TILES; u += WALL_SPACING) {
      if (u > WALL_TILES - 0.5 && v > WALL_TILES - 0.5) continue
      const noise = cellNoise(Math.round(u * 10), Math.round(v * 10))
      boulders.push([WALL_PIECES[noise % WALL_PIECES.length]!, u + ((noise % 7) - 3) / 10, v + ((noise % 5) - 2) / 10])
    }
  }
  return boulders
}

/** Loose stones scattered over the open floor (off the hole and its door). */
function looseStones(hole: readonly [number, number]): Placed[] {
  const stones: Placed[] = []
  for (let v = WALL_TILES; v < MAP_SIZE_TILES - FRONT_EDGE_TILES; v++) {
    for (let u = WALL_TILES; u < MAP_SIZE_TILES - FRONT_EDGE_TILES; u++) {
      const noise = cellNoise(u, v)
      if (noise % LOOSE_STONE_ONE_IN !== 0 || (u === hole[0] && v === hole[1])) continue
      stones.push([LOOSE_STONES[noise % LOOSE_STONES.length]!, u + (noise % 10) / 10, v + ((noise >> 3) % 10) / 10])
    }
  }
  return stones
}

/** The blockers round the block: the wall band on the back edges, one row and column on the front edges. */
const EDGE_BLOCKERS: readonly CellRect[] = [
  { u0: 0, v0: 0, u1: MAP_SIZE_TILES - 1, v1: WALL_TILES - 1 },
  { u0: 0, v0: WALL_TILES, u1: WALL_TILES - 1, v1: MAP_SIZE_TILES - 1 },
  { u0: MAP_SIZE_TILES - FRONT_EDGE_TILES, v0: WALL_TILES, u1: MAP_SIZE_TILES - 1, v1: MAP_SIZE_TILES - 1 },
  {
    u0: WALL_TILES,
    v0: MAP_SIZE_TILES - FRONT_EDGE_TILES,
    u1: MAP_SIZE_TILES - FRONT_EDGE_TILES - 1,
    v1: MAP_SIZE_TILES - 1,
  },
]

function writeFloor(file: MineMapFile): void {
  const layout = LAYOUTS[file]
  const [holeU, holeV] = layout.hole
  const holeCell: CellRect = { u0: holeU, v0: holeV, u1: holeU, v1: holeV }
  for (const zone of [...layout.rocks, ...layout.stair]) {
    if (inRect(zone, holeU, holeV)) throw new Error(`${file}: a mine zone covers the way up`)
  }
  const map = new TiledMapWriter(
    newGround(MAP_SIZE_TILES, MAP_SIZE_TILES, GROUND_TERRAIN.mineStone),
    `${layout.note}; written by tools/make-mine-map.ts (docs/design/mine.md)`,
  )
  map.addPieces([
    ['mina-escada_buraco', holeU + 0.5, holeV + 0.5],
    ...wallBoulders(),
    ...layout.outcrops,
    ...layout.gear,
    ...layout.torches,
    ...looseStones(layout.hole),
  ])
  for (const rect of EDGE_BLOCKERS) map.addCollision(rect)
  const arrival = [holeU + 0.5, holeV + 0.5 + ARRIVAL_IN_FRONT_TILES] as const
  map.addSpawn(DEFAULT_SPAWN, ...arrival)
  map.addSpawn(MAP_SPAWN.mineFromVillage, ...arrival)
  const cart = layout.gear.find(([frame]) => frame === MINE_CART_PIECE)
  if (!cart) throw new Error(`${file}: every band has the cart (#184)`)
  map.addSpawn(MAP_SPAWN.mineFromCart, cart[1], cart[2] + CART_ARRIVAL_IN_FRONT_TILES)
  layout.rocks.forEach((rect, i) => map.addZone(`${MINE_ZONE.rocks}-${i + 1}`, MINE_ZONE.rocks, rect))
  layout.stair.forEach((rect, i) => map.addZone(`${MINE_ZONE.stair}-${i + 1}`, MINE_ZONE.stair, rect))
  map.addDoor('para-vila', holeCell, MAP_ID.village, MAP_SPAWN.villageFromMine)
  map.write(`${file}.tmj`)
}

for (const file of MINE_MAP_FILES) writeFloor(file)
