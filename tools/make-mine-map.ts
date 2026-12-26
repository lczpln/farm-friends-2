/**
 * Writes the floors of A Lavra (#180, docs/design/mine.md): one map per band of five floors (maps/mina-1.tmj,
 * mina-2.tmj, mina-3.tmj), all on the dark `pedra-mina` stone. A floor is a cave block: a wall of slate along the
 * two back edges, the bank under the two front edges (GroundBanks, as on the farm), outcrops inside that differ by
 * band, a stone ledge back to the village, and the zones where the day's rocks (#181) and the stair down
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
import { cellNoise, newGround, TiledMapWriter, type CellRect, type Placed } from './lib/tiledMapWriter'

/** Side of the cave block, excluding the ledge. */
const MAP_SIZE_TILES = 26
/** The slate wall along the two back edges (top left and top right on screen), never walkable. */
const WALL_TILES = 3
/** The narrowest wall is 105 world pixels wide. Leave overlap for the irregular silhouettes. */
const WALL_SPACING = 1.67
const HIGH_WALL = 'zona-mina-crista'
const LOW_WALL = 'zona-mina-lajes'
const SPIRES = 'zona-mina-agulhas'
const LOW_SPIRES = 'zona-mina-agulhas-baixas'
/** One section of the cart's model is 65 world pixels along x, on a 32 px half tile. */
const RAIL_STEP = 2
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

/** A place on the map (tiles: u, v). */
type TilePoint = readonly [u: number, v: number]

/**
 * An outcrop is one tall and two low stalagmites round its middle. Brown stone is what breaks, blue-grey stone is the
 * cave (critic on PR 809): never a brown boulder here, it reads as a rock of the day.
 */
const OUTCROP_CLUSTERS: readonly (readonly Placed[])[] = [
  [
    [SPIRES, -0.35, -0.1],
    [LOW_SPIRES, 0.55, 0.05],
    [LOW_SPIRES, -0.1, 0.6],
  ],
  [
    [LOW_SPIRES, -0.6, 0.1],
    [SPIRES, 0.3, -0.15],
    [LOW_SPIRES, 0.4, 0.6],
  ],
]
/** The ground an outcrop blocks, from its middle to each side (tiles). */
const OUTCROP_HALF = { u: 0.9, v: 0.7 } as const

/** What one band's floor looks like. */
interface MineFloorLayout {
  note: string
  /** Middles of the outcrops inside the cave: clusters of slate stalagmites that block the way (outcropPieces). */
  outcrops: readonly TilePoint[]
  /** The miners' gear by the way in, the empty cart (#190) among it. */
  gear: readonly Placed[]
  spires: readonly Placed[]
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
    outcrops: [
      [5.2, 17.4],
      [4.8, 19.6],
      [18.6, 6.2],
    ],
    gear: [
      ['caixote', 16.4, 13.3],
      ['barril', 17.3, 14.3],
      ['lenha', 13.4, 16.8],
      ['tora', 12.6, 17.4],
      ['balde', 15.9, 16.3],
      [MINE_CART_PIECE, 11.6, 14.6],
    ],
    spires: [
      [SPIRES, 5.3, 22.2],
      [LOW_SPIRES, 6.2, 22.35],
      [LOW_SPIRES, 6.3, 4.45],
      [LOW_SPIRES, 12.4, 4.2],
      [SPIRES, 21.8, 17.4],
      [LOW_SPIRES, 21, 6.2],
      [LOW_SPIRES, 23.8, 12.9],
    ],
    torches: [
      ['tocha', 12.9, 13.4],
      ['tocha', 3.55, 13.5],
      ['tocha', 11.8, 21.5],
      ['tocha', 6.5, 16.6],
      ['tocha', 19, 15.25],
      ['tocha', 10, 4.8],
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
    outcrops: [
      [5.4, 15.2],
      [17.0, 13.4],
      [18.6, 7.4],
      [4.8, 6.0],
      [10.4, 19.6],
    ],
    gear: [
      ['caixote', 15.4, 16.6],
      ['lenha', 11.2, 15.6],
      [MINE_CART_PIECE, 13.6, 13.6],
    ],
    spires: [
      [SPIRES, 4.7, 7.6],
      [LOW_SPIRES, 7.5, 5.2],
      [LOW_SPIRES, 8.5, 4.1],
      [LOW_SPIRES, 11.5, 16.8],
      [SPIRES, 20.6, 5.5],
      [LOW_SPIRES, 21.6, 5.6],
      [LOW_SPIRES, 23.5, 13.7],
      [LOW_SPIRES, 22.4, 20.3],
    ],
    torches: [
      ['tocha', 14.75, 12.6],
      ['tocha', 3.55, 14.6],
      ['tocha', 12.3, 18.5],
      ['tocha', 7.8, 16.3],
      ['tocha', 19.2, 15.1],
      ['tocha', 9, 4.1],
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
    outcrops: [
      [4.6, 14.8],
      [6.2, 17.6],
      [17.8, 14.2],
      [13.4, 4.8],
      [18.8, 6.6],
      [19.4, 10.6],
      [10.6, 19.4],
      [4.4, 5.4],
    ],
    gear: [
      ['barril', 16.4, 16.8],
      [MINE_CART_PIECE, 13.5, 20.9],
    ],
    spires: [
      [SPIRES, 6.6, 19.3],
      [LOW_SPIRES, 7.3, 19.5],
      [LOW_SPIRES, 12.8, 17.6],
      [LOW_SPIRES, 15.4, 6.2],
      [SPIRES, 18.5, 5.2],
      [LOW_SPIRES, 19.45, 5.5],
      [LOW_SPIRES, 16.8, 13.5],
      [LOW_SPIRES, 23.7, 18.2],
      [SPIRES, 5.8, 7.7],
      [LOW_SPIRES, 17.2, 23.7],
    ],
    torches: [
      ['tocha', 14.4, 20.1],
      ['tocha', 3.6, 19.8],
      ['tocha', 13.1, 14.1],
      ['tocha', 9.7, 14.15],
      ['tocha', 19.5, 16.2],
      ['tocha', 8.4, 4.2],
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

/** Three stone tiles beyond the front bank, shared by all floors. */
const EXIT: CellRect = { u0: 11, v0: MAP_SIZE_TILES, u1: 13, v1: MAP_SIZE_TILES }
const ARRIVAL = [(EXIT.u0 + EXIT.u1 + 1) / 2, EXIT.v0 - 1.5] as const
/** A cart ride (#184) ends with the farmer stepping out this far in front of the cart (towards the camera, tiles). */
const CART_ARRIVAL_IN_FRONT_TILES = 1.4

/** Only the existing wall band blocks movement. Stalagmites hug the walls and frame the opening. */
function caveEdges(cart: Placed): Placed[] {
  const edges: Placed[] = [
    [SPIRES, 8, 25.4],
    [LOW_SPIRES, 9, 25.3],
    [SPIRES, 10.35, 25.6],
    [SPIRES, 15.7, 25.2],
    [LOW_SPIRES, 16.5, 25.35],
    [LOW_SPIRES, 19.8, 25.25],
    [SPIRES, 20.7, 25.5],
    [SPIRES, 25.4, 11.4],
    [LOW_SPIRES, 25.4, 12.1],
    [SPIRES, 25.35, 19.6],
  ]
  for (let i = 0; i < 15; i++) {
    const along = 1.1 + i * WALL_SPACING
    const inset = 1.4 + ((cellNoise(i, 1) % 7) - 3) / 10
    edges.push([i % 3 === 0 ? HIGH_WALL : LOW_WALL, along, inset])
    if (i > 0) edges.push([i % 3 === 1 ? HIGH_WALL : LOW_WALL, inset, along])
    if (i % 2 === 1) {
      edges.push([LOW_SPIRES, along + 0.5, 2.6])
      if (Math.abs(along - cart[2]) > RAIL_STEP) edges.push([LOW_SPIRES, 2.65, along - 0.4])
    }
  }
  return edges
}

/** The stalagmites of every outcrop, the clusters taken in turn. */
function outcropPieces(outcrops: readonly TilePoint[]): Placed[] {
  return outcrops.flatMap(([u, v], i) =>
    OUTCROP_CLUSTERS[i % OUTCROP_CLUSTERS.length]!.map(([frame, du, dv]): Placed => [frame, u + du, v + dv]),
  )
}

/** The ground an outcrop blocks: its pieces have no footprint of their own. */
function outcropBlocker([u, v]: TilePoint): CellRect {
  // A cell rect counts its last cell in, so its far side is one tile less.
  return { u0: u - OUTCROP_HALF.u, v0: v - OUTCROP_HALF.v, u1: u + OUTCROP_HALF.u - 1, v1: v + OUTCROP_HALF.v - 1 }
}

/** Keep the track under the wheels when the cart leaves in the -u direction (MineCart.roll). */
function track([, u, v]: Placed): Placed[] {
  const rails: Placed[] = []
  for (let x = u; x >= RAIL_STEP / 2; x -= RAIL_STEP) rails.push(['zona-mina-trilhos', x, v])
  return rails
}

/** Loose stones scattered over the open floor. */
function looseStones(cart: Placed): Placed[] {
  const stones: Placed[] = []
  for (let v = WALL_TILES; v < MAP_SIZE_TILES - FRONT_EDGE_TILES; v++) {
    for (let u = WALL_TILES; u < MAP_SIZE_TILES - FRONT_EDGE_TILES; u++) {
      if (u <= cart[1] + 1 && Math.abs(v + 0.5 - cart[2]) < 1) continue
      const noise = cellNoise(u, v)
      if (noise % LOOSE_STONE_ONE_IN !== 0) continue
      stones.push([LOOSE_STONES[noise % LOOSE_STONES.length]!, u + (noise % 10) / 10, v + ((noise >> 3) % 10) / 10])
    }
  }
  return stones
}

/** The blockers round the block: the wall band on the back edges, one row and column on the front edges. */
const EDGE_BLOCKERS: readonly CellRect[] = [
  { u0: 0, v0: 0, u1: MAP_SIZE_TILES - 1, v1: WALL_TILES - 1 },
  { u0: 0, v0: WALL_TILES, u1: WALL_TILES - 1, v1: EXIT.v1 },
  { u0: MAP_SIZE_TILES - FRONT_EDGE_TILES, v0: WALL_TILES, u1: MAP_SIZE_TILES - 1, v1: EXIT.v1 },
  { u0: WALL_TILES, v0: MAP_SIZE_TILES - FRONT_EDGE_TILES, u1: EXIT.u0 - 1, v1: EXIT.v1 },
  { u0: EXIT.u1 + 1, v0: MAP_SIZE_TILES - FRONT_EDGE_TILES, u1: MAP_SIZE_TILES - FRONT_EDGE_TILES - 1, v1: EXIT.v1 },
]

function writeFloor(file: MineMapFile): void {
  const layout = LAYOUTS[file]
  const cart = layout.gear.find(([frame]) => frame === MINE_CART_PIECE)
  if (!cart) throw new Error(`${file}: every band has the cart (#184)`)
  for (const zone of [...layout.rocks, ...layout.stair]) {
    if (zone.v1 >= Math.floor(ARRIVAL[1]) && zone.u0 <= EXIT.u1 && zone.u1 >= EXIT.u0)
      throw new Error(`${file}: a mine zone covers the way up`)
    // The track goes west from the cart to the wall. Neither an ore nor the passage rock can spawn on it.
    if (zone.u0 < cart[1] + RAIL_STEP / 2 && zone.v0 <= cart[2] && zone.v1 + 1 > cart[2])
      throw new Error(`${file}: a mine zone covers the cart track`)
  }
  const map = new TiledMapWriter(
    newGround(MAP_SIZE_TILES, EXIT.v1 + 1, GROUND_TERRAIN.mineStone),
    `${layout.note}; written by tools/make-mine-map.ts (docs/design/mine.md)`,
  )
  const decorativeGear = layout.gear.filter(([frame]) => frame !== MINE_CART_PIECE)
  map.addPieces([
    ['tocha', EXIT.u1 + 1.5, EXIT.v0 - 0.5],
    ...caveEdges(cart),
    ...track(cart),
    ...layout.spires,
    ...outcropPieces(layout.outcrops),
    cart,
    ...layout.torches,
    ...looseStones(cart),
  ])
  // The miners' leftover gear (including decorative caixote) is scenery, never farm props.
  map.addPieces(decorativeGear, { scenery: true })
  for (const rect of EDGE_BLOCKERS) map.addCollision(rect)
  for (const outcrop of layout.outcrops) map.addCollision(outcropBlocker(outcrop))
  map.addSpawn(DEFAULT_SPAWN, ...ARRIVAL)
  map.addSpawn(MAP_SPAWN.mineFromMouth, ...ARRIVAL)
  map.addSpawn(MAP_SPAWN.mineFromCart, cart[1], cart[2] + CART_ARRIVAL_IN_FRONT_TILES)
  layout.rocks.forEach((rect, i) => map.addZone(`${MINE_ZONE.rocks}-${i + 1}`, MINE_ZONE.rocks, rect))
  layout.stair.forEach((rect, i) => map.addZone(`${MINE_ZONE.stair}-${i + 1}`, MINE_ZONE.stair, rect))
  map.addDoor('para-morro', EXIT, MAP_ID.morro, MAP_SPAWN.morroFromMine)
  map.write(`${file}.tmj`)
}

for (const file of MINE_MAP_FILES) writeFloor(file)
