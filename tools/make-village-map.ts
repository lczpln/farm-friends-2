/**
 * Writes the Vila do Sino map (maps/vila.tmj), layout B "ladeira" of docs/design/village.md: a street that climbs
 * the portrait screen from the farms' gate, the fair square halfway up, the chapel square at the top.
 *
 * Buildings are atelier pieces (Blender models; their footprints block the ground). The landmarks (capela, torre do
 * sino, coreto) stand in ruins until the village restores them (server-wide, docs/design/village.md).
 * Run `pnpm art:export` first so the tilesets are current.
 * usage: pnpm map:village
 */
import {
  CHAPEL_LAMP,
  DEFAULT_SPAWN,
  GROUND_TERRAIN,
  MAP_ID,
  MAP_SPAWN,
  npcSpawn,
  strollSpawn,
  type Ground,
  type VillageNpcId,
  TRAIL_MAP,
} from '@ff2/shared'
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

const MAP_FILE = `${MAP_ID.village}.tmj`
/** The walkable village, in its own coordinates (the rest of this file); the map adds a forest border around it. */
const MAP_SIZE_TILES = 33
/**
 * Forest around the village. Only the road to the trail crosses this border.
 */
const BORDER_TILES = 10
const WORLD_SIZE_TILES = MAP_SIZE_TILES + 2 * BORDER_TILES
/** Border trees stand on a jittered grid this many tiles apart. */
const BORDER_TREE_SPACING = 2.6
const BORDER_TREES: readonly string[] = ['arvore', 'pinheiro', 'arvore_larga', 'pinheiro', 'arvore_alta', 'arbusto']
/**
 * Lanes are one cell wide (the ground's corner blend draws them about two tiles wide); the road from the gate is two,
 * wide enough for two farmers. Narrow lanes with grass up to the houses keep the village from feeling empty (critic, 2026-12-09).
 */
const LANE_WIDTH = 1
const ROAD_WIDTH = 2

type Cell = readonly [u: number, v: number]

/** A street through these corners (straight or 45° legs), this many cells wide. */
function street(corners: readonly Cell[], width = LANE_WIDTH): CellRect[] {
  const rects: CellRect[] = []
  for (let i = 0; i < corners.length - 1; i++) {
    let [u, v] = corners[i]!
    const [u1, v1] = corners[i + 1]!
    for (;;) {
      rects.push({ u0: u, v0: v, u1: u + width - 1, v1: v + width - 1 })
      if (u === u1 && v === v1) break
      u += Math.sign(u1 - u)
      v += Math.sign(v1 - v)
    }
  }
  return rects
}

/**
 * The rest corner at the end of the lane that climbed to the mine, which moved to the Morro (Lucas 2026-12-26): a bench
 * under a lamp, flowers and the woods behind. Only a place to stop.
 */
const REST_CORNER: CellRect = { u0: 12, v0: 1, u1: 13, v1: 2 }
const REST_CORNER_PIECES: readonly Placed[] = [
  ['banco', 13.4, 0.6],
  ['poste', 14.9, 0.8],
  // The flowers grow in clumps at the feet of the bench and of the lamp, or a phone never shows them (critic).
  ['canteiro-de-margaridas', 11.6, 0.9],
  ['florzinhas_g', 14.9, 1.4],
  ['florzinhas_m', 15.2, 1.2],
  ['florzinhas_g', 15.1, 1.8],
  ['florzinhas_g', 15.4, 1.5],
  ['florzinhas_m', 14.9, 2.1],
  ['florzinhas_g', 11.3, 2.4],
  ['florzinhas_m', 11.2, 2.8],
  ['florzinhas_g', 11.5, 2.9],
  ['florzinhas_g', 11.0, 2.5],
  ['arvore', 11.4, -1.6],
  ['arvore_larga', 14.6, -1.9],
]
/** The border keeps its own trees off the corner's. */
const REST_CORNER_LOT: CellRect = { u0: 9, v0: -4, u1: 17, v1: -1 }

/** Packed earth: the streets and the two squares. Keep inside the map (the last row is the gate). */
const STREETS: readonly CellRect[] = [
  // From the gate (bottom left edge) up to the fair square.
  ...street(
    [
      [28, 31],
      [28, 25],
    ],
    ROAD_WIDTH,
  ),
  ...street([
    [28, 25],
    [25, 25],
    [25, 23],
    [23, 23],
  ]),
  // The fair square (largo da feira), halfway up.
  { u0: 17, v0: 17, u1: 22, v1: 22 },
  // On up the slope to the chapel square.
  ...street([
    [16, 16],
    [16, 14],
    [14, 14],
    [14, 12],
    [12, 12],
    [11, 11],
  ]),
  // The chapel square at the top.
  { u0: 6, v0: 5, u1: 11, v1: 10 },
  // Past Patricia's stall to the forest.
  ...street([
    [23, 19],
    [32, 19],
  ]),
  // From the arrival left to the carpentry, and on to Ana's lane.
  ...street([
    [27, 31],
    [16, 31],
    [12, 27],
  ]),
  // The west side: from the fair square to Ana's house, up to Tio Cedinho's and on to the chapel square.
  ...street([
    [17, 22],
    [12, 22],
    [12, 27],
    [3, 27],
    [3, 20],
    [5, 18],
    [5, 11],
  ]),
  // The east side: from the chapel square to the bandstand and down to the forest lane.
  ...street([
    [12, 7],
    [20, 7],
  ]),
  // The bandstand's own square. It reaches left to where the werewolf's dance is drawn (shared `danceSpot`).
  { u0: 17, v0: 3, u1: 24, v1: 7 },
  ...street([
    [25, 7],
    [25, 18],
  ]),
  // Guilherme's stable, right of the road at the arrival: a yard of its own, where his horses come out (#888).
  ...street([
    [30, 27],
    [33, 27],
  ]),
  { u0: 31, v0: 26, u1: 33, v1: 27 },
  // The forge's yard.
  ...street([
    [31, 18],
    [31, 15],
  ]),
  ...street([
    [27, 15],
    [31, 15],
  ]),
  ...street([
    [13, 6],
    [13, 3],
  ]),
  REST_CORNER,
]

/**
 * Buildings and street furniture: the piece at its foot, and the lot its footprint covers (kept clear of trees). Feet
 * are set so each footprint stays off the streets, with doors facing the camera (critic, 2026-12-07).
 */
const BUILDINGS: readonly (readonly [piece: Placed, lot: CellRect])[] = [
  [['venda', 20.12, 13.07], { u0: 18, v0: 11, u1: 23, v1: 15 }],
  [['forja', 30, 12.4], { u0: 28, v0: 11, u1: 33, v1: 14 }],
  [['carpintaria', 17.5, 27.9], { u0: 16, v0: 26, u1: 20, v1: 30 }],
  // The one stretch of the road with nothing on its right, a screen away from the stalls and the forge (#888).
  [['estabulo', 31.9, 23.4], { u0: 29, v0: 22, u1: 34, v1: 25 }],
  [['casa-ana', 5.8, 23.2], { u0: 4, v0: 21, u1: 8, v1: 25 }],
  [['casa-cedinho', 2.6, 14.5], { u0: 0, v0: 13, u1: 4, v1: 17 }],
  // The chapel square: the chapel's facade (+v) opens on it, the bell tower beside.
  [['capela_ruina', 7.9, 2.6], { u0: 6, v0: 0, u1: 9, v1: 4 }],
  [['torre_ruina', 4.5, 3.4], { u0: 3, v0: 2, u1: 5, v1: 4 }],
  // The donation box stands by the chapel's door, at the forecourt's edge, so the way in stays open (#174).
  [['caixa-doacao', 9.9, 5.4], { u0: 9, v0: 5, u1: 10, v1: 5 }],
  // The bandstand has a square of its own, so the chapel's forecourt stays open (critic, 2026-12-10).
  [['coreto_ruina', 22.6, 4.6], { u0: 21, v0: 3, u1: 24, v1: 6 }],
  [['banco', 22.6, 8.4], { u0: 21, v0: 8, u1: 24, v1: 8 }],
  // The board at the forge door, where night tool orders go (#171): clear of Dona Cida, or a tap on it opens hers.
  [['mural', 27.6, 14.2], { u0: 26, v0: 14, u1: 28, v1: 14 }],
  // Far enough right of the fountain's corner for a farmer to walk between them to Tia Lurdinha (Lucas 2026-12-24).
  [['banca-animais', 27.4, 17.6], { u0: 26, v0: 16, u1: 29, v1: 18 }],
  [['banca-feira', 18.5, 17.6], { u0: 17, v0: 17, u1: 19, v1: 18 }],
  // The day's orders hang where everyone passes: between the carpentry and the village's sign (Lucas 2026-12-27).
  [['mural', 26.2, 30.1], { u0: 25, v0: 29, u1: 26, v1: 30 }],
  [['banco', 20.2, 22.5], { u0: 19, v0: 22, u1: 21, v1: 22 }],
  [['chafariz', 19.6, 19.9], { u0: 19, v0: 19, u1: 20, v1: 20 }],
]

/** Tio Cedinho, Tia Lurdinha and their daughter Patricia live in his house (Lucas 2026-12-24); Guilherme sleeps by his horses. */
const CEDINHO_DOOR = [3.1, 17.66] as const
/** The venda's door: nobody sleeps there, it only closes for the night. */
const SHOP_DOOR = [20.6, 16.7] as const

/**
 * The village's people (docs/design/village.md section 4): the door each goes in by (`casa`, on the face turned to
 * the camera) and their post a step out from it, where they stand by day. Tia Lurdinha stands at the end of the fair stall, in sight (behind it she was hidden).
 */
const NPC_SPOTS: Readonly<Record<VillageNpcId, { casa: readonly [number, number]; posto: readonly [number, number] }>> =
  {
    patricia: { casa: CEDINHO_DOOR, posto: [27.1, 19.4] },
    lurdinha: { casa: CEDINHO_DOOR, posto: [20.3, 17.7] },
    cida: { casa: [31.25, 14.47], posto: [31, 15.7] },
    ana: { casa: [6.4, 26.33], posto: [6, 27.33] },
    cedinho: { casa: CEDINHO_DOOR, posto: [17.13, 31.2] },
    guilherme: { casa: [31.8, 25.8], posto: [32.4, 26.6] },
  }
/** Before the stable's door, beside Guilherme: his horses come out to here. */
const STABLE_YARD = [31.2, 27.2] as const
/** The NPCs' daily walk: a loop around the fountain, through the fair square (spawns passeio-1..). */
const STROLL_LOOP: readonly (readonly [number, number])[] = [
  [17.6, 20.9],
  [21.2, 21.4],
  [21.4, 18.6],
  [17.4, 18.7],
]

/** The last three cells project beyond the forest, like the other end on the trail. */
const ROAD_OUT: CellRect = { u0: 28, v0: MAP_SIZE_TILES, u1: 29, v1: MAP_SIZE_TILES + BORDER_TILES - 1 }
const GATE: CellRect = { u0: ROAD_OUT.u0, v0: ROAD_OUT.v1 + 1, u1: ROAD_OUT.u1 + 1, v1: ROAD_OUT.v1 + 1 }
const ARRIVAL_TILE = [ROAD_OUT.u0 + 1, ROAD_OUT.v1] as const
/**
 * The village's sign, left of the road and across the lane from the order board: seen on arrival, and clear of the pins
 * on the screen's edge as one walks by (critic 2026-12-27).
 */
const VILLAGE_SIGN: Placed = ['placa-vila', 26.6, 35.6]
/**
 * Border cells this close to the village's edge get only low plants, so the canopy never covers the village. Tall
 * crowns reach up the screen, so the two edges nearest the camera (bottom left and bottom right) keep them farther.
 */
const LOW_EDGE_TILES = 2.5
const LOW_FRONT_EDGE_TILES = 7
/**
 * They grow in clumps with open grass between, never in even rows (critic 2026-12-27): one clump per square of
 * CLUMP_SPACING tiles, each plant at its place from the clump's middle.
 */
const CLUMP_SPACING = 5
const CLUMPS: readonly (readonly Placed[])[] = [
  [
    ['arbusto', 0, 0],
    ['arbusto', 1.1, 0.1],
    ['arbusto', 0.5, 1],
    ['tufo_flor', 1.8, 1],
  ],
  [
    ['arbusto', 0, 0],
    ['arbusto', 0.2, 1.2],
    ['tufo_capim', 1.1, 0.8],
    ['tufo_g', -0.9, 0.9],
  ],
  [
    ['arbusto', 0, 0],
    ['arbusto', 1, -0.5],
    ['arbusto', 1.4, 0.6],
    ['arbusto', 0.2, 1.1],
    ['tufo_g', 2, 1.4],
  ],
]

/**
 * What makes the village lived in: things by the doors, flowers and tufts on the verges, a fence run, and pebbles on
 * the streets so the dirt is not one flat colour (critic, 2026-12-09). Tufts, flowers and pebbles have no footprint.
 */
const DRESSING: readonly Placed[] = [
  // By the doors.
  ['caixote', 23.7, 15.6],
  ['barril', 17.5, 15.5],
  ['balde', 28.9, 14.6],
  ['lenha', 20.4, 29],
  ['caixote', 20.3, 27.8],
  ['mural', 9.6, 25.2], // Ana's fishing orders, beside her front door (#328).
  ['florzinhas_g', 5.6, 25.8],
  ['florzinhas_m', 5.0, 17],
  ['florzinhas_g', 10.3, 4.8],
  ['cerca-curta', 5, 29.2],
  ['cerca-curta', 6.15, 29.2],
  ['cerca-curta', 7.3, 29.2],
  ['tora', 14.6, 29.6],
  ['pilha-de-lenha', 14.2, 28],
  ['fardo-de-feno', 30.4, 17.4],
  // Around the stable's yard (#888).
  ['fardo-de-feno', 29.5, 24.4],
  ['balde', 30.3, 25.8],
  ['cerca-curta', 31.5, 28.9],
  ['cerca-curta', 32.65, 28.9],
  ['florzinhas_g', 30.6, 28.9],
  ['tufo_flor', 33.6, 28.6],
  ['canteiro-de-margaridas', 26.2, 4.4],
  ['canteiro-de-margaridas', 9.8, 23.4],
  ['banco', 10.9, 12.0],
  ['banco', 9.6, 28.9],
  ['florzinhas_g', 26, 7],
  ['florzinhas_m', 19.4, 8.6],
  ['florzinhas_g', 4.4, 19],
  ['florzinhas_p', 7, 13],
  ['tufo_flor', 6.6, 16],
  ['tufo_g', 2.2, 22],
  ['tufo_capim', 13.8, 24],
  ['tufo_g', 24, 11],
  ['tufo_ralo', 26.6, 12],
  ['tufo_flor', 24, 14],
  ['tufo_m', 23, 30],
  ['tufo_g', 24.2, 30.1],
  ['tufo_g', 25, 21.8],
  ['tufo_flor', 27, 22],
  // The fair square's edges.
  ['caixote', 28.8, 17.3],
  ['barril', 23.2, 16.6],
  ['tufo_m', 15.6, 22.8],
  ['florzinhas_p', 22.8, 22.6],
  // Verges along the streets.
  ['tufo_p', 26.6, 26.8],
  ['florzinhas_m', 24.2, 24.8],
  ['tufo_g', 15.5, 13.5],
  ['tufo_p', 18.4, 16.3],
  ['florzinhas_p', 12.6, 12.9],
  ['tufo_m', 5.4, 4.2],
  ['tufo_p', 12.4, 6],
  ['tufo_m', 28.8, 21.2],
  // More grass in clumps beside the verge tufts (Lucas 2026-12-10): tall grass, a flowering tuft, sparse blades.
  ['tufo_capim', 27.9, 30.5],
  ['tufo_ralo', 26.2, 27.2],
  ['tufo_capim', 15.1, 13.9],
  ['tufo_flor', 18.8, 16],
  ['tufo_ralo', 5.2, 4.6],
  ['tufo_capim', 12.8, 6.5],
  ['tufo_flor', 29.2, 21.3],
  ['tufo_ralo', 16.2, 23.1],
  // Pebbles on the dirt.
  ['pedrinhas_m', 28.7, 29.4],
  ['pedrinhas_p', 27.4, 25.6],
  ['pedrinhas_g', 21.2, 21.5],
  ['pedrinhas_p', 17.6, 18.7],
  ['pedrinhas_m', 14.6, 12.6],
  ['pedrinhas_p', 9.4, 10.2],
  ['pedrinhas_g', 7.4, 7.2],
  ['pedrinhas_p', 30.2, 19.6],
]

/**
 * One street lamp per gathering place (critic, 2026-12-10): lit at night through PIECE_LIGHTS. The chapel forecourt
 * gets its lamp only when the chapel is restored (Lucas, 2026-12-10): restoring it brings light to the square.
 */
const LAMPS: readonly Placed[] = [
  ['poste', 27.3, 29.9], // Arrival, by the order board.
  ['poste', 21.21, 22.39], // The fair square, at the bench's end: beside the fountain it closed the way to the stalls (Lucas 2026-12-24).
  ['poste', 8, 28.8], // Ana's lane.
  ['poste', 32.6, 16.6], // The forge's yard.
  ['poste', 6.9, 18.6], // Before Tio Cedinho's house.
  ['poste', 21.4, 30], // The carpentry lane.
  ['poste', 20.6, 8.4], // The bandstand's square.
  ['poste', 21.6, 16.2], // Before the venda's door, clear of the fair stall.
]

/** Trees round the village, off the streets and clear of the buildings. */
const TREES: readonly Placed[] = [
  ['arvore', 12, 16.4],
  ['pinheiro', 10.2, 13.8],
  ['arvore_larga', 8.6, 15.8],
  ['arbusto', 9.8, 20.4],
  ['pinheiro', 14, 18.2],
  ['arvore', 1, 22.5],
  ['pinheiro', 1.2, 25],
  ['arvore', 2, 31],
  ['pinheiro', 4.6, 32.2],
  ['arbusto', 13.4, 32],
  ['arbusto', 3.6, 30.2],
  ['arvore', 11.2, 18.6],
  ['arbusto', 7.6, 18.4],
  ['arbusto', 22, 26],
  ['pinheiro', 17, 1.6],
  ['arvore', 19, 1.2],
  ['pinheiro', 16.6, 10],
  ['arvore', 18.6, 10.2],
  ['arvore_larga', 27.8, 3],
  ['pinheiro', 29.8, 5],
  ['arvore', 31.6, 2.5],
  ['arbusto', 28.2, 6.6],
  ['arvore_alta', 31.6, 7],
  ['pinheiro', 25, 1.5],
  ['arbusto', 16.6, 0.6],
  ['arbusto', 2, 8],
  ['arvore', 2.3, 5],
  ['pinheiro', 1.4, 10.4],
  ['arbusto', 20.4, 24.8],
]
/** Trees keep this far (tiles) from streets and buildings. */
const TREE_CLEARANCE_TILES = 0.6
/** The side of the ground a street lamp stands on. */
const LAMP_FOOT_TILES = 0.35

/** Village coordinates to map coordinates (the forest border comes first). */
const shiftRect = (r: CellRect): CellRect => ({
  u0: r.u0 + BORDER_TILES,
  v0: r.v0 + BORDER_TILES,
  u1: r.u1 + BORDER_TILES,
  v1: r.v1 + BORDER_TILES,
})
const shiftPlaced = ([frame, u, v]: Placed): Placed => [frame, u + BORDER_TILES, v + BORDER_TILES]

// Continue the fair lane through the eastern forest. The stream and bridge are both beyond the approach in the Morro.
const laneV = BORDER_TILES + 19
const forestDoor = { u0: WORLD_SIZE_TILES - 1, u1: WORLD_SIZE_TILES - 1, v0: laneV - 1, v1: laneV + 1 }
const eastRoad = { u0: BORDER_TILES + MAP_SIZE_TILES, u1: forestDoor.u0 - 1, v0: laneV, v1: laneV }

function layGround(): Ground {
  const ground = newGround(WORLD_SIZE_TILES, WORLD_SIZE_TILES + 1)
  const cells = new Set<string>()
  // Exits run on into the forest; only the gate road leaves past the village's edge on the bottom.
  for (const rect of [...STREETS, ROAD_OUT, GATE]) {
    for (const [u, v] of cellsOf(shiftRect(rect))) {
      if (u >= 0 && v >= 0 && u < WORLD_SIZE_TILES && v < ground.height) cells.add(`${u},${v}`)
    }
  }
  const list = [...cells].map((key) => key.split(',').map(Number) as [number, number])
  layCells(ground, [...list, ...cellsOf(eastRoad), ...cellsOf(forestDoor)], GROUND_TERRAIN.path)
  return ground
}

/** Whether the forest around the village (map coordinates) may grow here: off the roads, the exits and the rest corner. */
function isForest(ground: Ground, u: number, v: number): boolean {
  const inside =
    u > BORDER_TILES - 1 &&
    v > BORDER_TILES - 1 &&
    u < BORDER_TILES + MAP_SIZE_TILES + 1 &&
    v < BORDER_TILES + MAP_SIZE_TILES + 1
  if (u >= forestDoor.u0 || inside) return false
  if (u >= eastRoad.u0 && v > laneV - 2.5 && v < laneV + 5) return false
  // Leave the passage clear of trunks and foreground canopies on both sides.
  const byRoad = u > BORDER_TILES + ROAD_OUT.u0 - 1.5 && u < BORDER_TILES + ROAD_OUT.u1 + 5
  if (v >= MAP_SIZE_TILES + BORDER_TILES && byRoad) return false
  if (inRect(shiftRect(REST_CORNER_LOT), u, v)) return false
  return ground.terrainOf(Math.floor(u), Math.floor(v)) !== GROUND_TERRAIN.path
}

/** Whether a tall crown here would cover the village. */
function isLowEdge(u: number, v: number): boolean {
  const front = u > BORDER_TILES + MAP_SIZE_TILES || v > BORDER_TILES + MAP_SIZE_TILES
  return edgeDistance(u, v) < (front ? LOW_FRONT_EDGE_TILES : LOW_EDGE_TILES)
}

/** The forest around the village (map coordinates): trees on a jittered grid, low clumps nearest the village. */
function borderTrees(ground: Ground): Placed[] {
  const trees: Placed[] = []
  for (let v = 0.8; v < WORLD_SIZE_TILES; v += BORDER_TREE_SPACING) {
    for (let u = 0.8; u < WORLD_SIZE_TILES; u += BORDER_TREE_SPACING) {
      const noise = cellNoise(Math.round(u * 10), Math.round(v * 10))
      const at: [number, number] = [u + ((noise % 9) - 4) / 10, v + ((noise % 7) - 3) / 10]
      if (isForest(ground, ...at) && !isLowEdge(...at)) trees.push([BORDER_TREES[noise % BORDER_TREES.length]!, ...at])
    }
  }
  return [...trees, ...lowClumps(ground)]
}

function lowClumps(ground: Ground): Placed[] {
  const plants: Placed[] = []
  for (let v = 0; v < WORLD_SIZE_TILES; v += CLUMP_SPACING) {
    for (let u = 0; u < WORLD_SIZE_TILES; u += CLUMP_SPACING) {
      const noise = cellNoise(u, v)
      const [middleU, middleV] = [u + 1 + (noise % 5) * 0.5, v + 1 + (noise % 7) * 0.35]
      for (const [frame, du, dv] of CLUMPS[noise % CLUMPS.length]!) {
        const at: [number, number] = [middleU + du, middleV + dv]
        if (at[0] < WORLD_SIZE_TILES && at[1] < WORLD_SIZE_TILES && isForest(ground, ...at) && isLowEdge(...at))
          plants.push([frame, ...at])
      }
    }
  }
  return plants
}

/** How far a map point is from the walkable village square (0 inside it). */
function edgeDistance(u: number, v: number): number {
  const low = BORDER_TILES
  const high = BORDER_TILES + MAP_SIZE_TILES
  const du = Math.max(low - u, 0, u - high)
  const dv = Math.max(low - v, 0, v - high)
  return Math.hypot(du, dv)
}

/** Split the front band around the approach and its wider last row. */
const road = shiftRect(ROAD_OUT)
const gate = shiftRect(GATE)
const BORDER_BANDS: readonly CellRect[] = [
  { u0: 0, v0: 0, u1: WORLD_SIZE_TILES - 1, v1: BORDER_TILES - 1 },
  { u0: 0, v0: road.v0, u1: road.u0 - 1, v1: gate.v1 },
  { u0: road.u1 + 1, v0: road.v0, u1: WORLD_SIZE_TILES - 1, v1: road.v1 },
  { u0: gate.u1 + 1, v0: gate.v0, u1: WORLD_SIZE_TILES - 1, v1: gate.v1 },
  { u0: 0, v0: BORDER_TILES, u1: BORDER_TILES - 1, v1: BORDER_TILES + MAP_SIZE_TILES - 1 },
  { u0: eastRoad.u0, u1: forestDoor.u1, v0: BORDER_TILES, v1: forestDoor.v0 - 1 },
  { u0: eastRoad.u0, u1: forestDoor.u1, v0: forestDoor.v1 + 1, v1: road.v0 - 1 },
]

/** A tree stands only on grass, clear of buildings. */
function placeable(ground: Ground, [, u, v]: Placed): boolean {
  const near = (rect: CellRect) =>
    u > rect.u0 - TREE_CLEARANCE_TILES &&
    u < rect.u1 + 1 + TREE_CLEARANCE_TILES &&
    v > rect.v0 - TREE_CLEARANCE_TILES &&
    v < rect.v1 + 1 + TREE_CLEARANCE_TILES
  for (let dv = -1; dv <= 1; dv++) {
    for (let du = -1; du <= 1; du++) {
      const [, mu, mv] = shiftPlaced(['', u, v])
      if (ground.terrainOf(Math.floor(mu) + du, Math.floor(mv) + dv) === GROUND_TERRAIN.path) return false
    }
  }
  return !BUILDINGS.some(([, lot]) => near(lot)) && !inRect(GATE, u, v)
}

/** The ground under the lamp the restored chapel will get (map coordinates; a rect's last cell counts whole). */
function chapelLampFoot(): CellRect {
  const [, chapelU, chapelV] = shiftPlaced(BUILDINGS.find(([[frame]]) => frame === 'capela_ruina')![0])
  const [u0, v0] = [chapelU + CHAPEL_LAMP.u - LAMP_FOOT_TILES / 2, chapelV + CHAPEL_LAMP.v - LAMP_FOOT_TILES / 2]
  return { u0, v0, u1: u0 + LAMP_FOOT_TILES - 1, v1: v0 + LAMP_FOOT_TILES - 1 }
}

function writeMap(): void {
  const ground = layGround()
  const map = new TiledMapWriter(ground, 'Vila do Sino written by tools/make-village-map.ts (docs/design/village.md)')
  const buildings = BUILDINGS.map(([piece]) => piece)
  const village = [
    VILLAGE_SIGN,
    ...buildings,
    ...DRESSING,
    ...LAMPS,
    ...REST_CORNER_PIECES,
    ...TREES.filter((tree) => placeable(ground, tree)),
  ].map(shiftPlaced)
  // Crates in the village reuse the farm shipping-box art as scenery, not a shipping box (#650).
  const isDecorativeProp = ([frame]: Placed) => frame === 'caixote'
  map.addPieces([...village.filter((piece) => !isDecorativeProp(piece)), ...borderTrees(ground)])
  map.addPieces(village.filter(isDecorativeProp), { scenery: true })
  const [arrivalU, arrivalV] = [ARRIVAL_TILE[0] + BORDER_TILES, ARRIVAL_TILE[1] + BORDER_TILES]
  map.addSpawn(DEFAULT_SPAWN, arrivalU, arrivalV)
  map.addSpawn(MAP_SPAWN.villageFromFarm, arrivalU, arrivalV)
  for (const [npc, spots] of Object.entries(NPC_SPOTS) as [VillageNpcId, (typeof NPC_SPOTS)[VillageNpcId]][]) {
    map.addSpawn(npcSpawn(npc, 'casa'), spots.casa[0] + BORDER_TILES, spots.casa[1] + BORDER_TILES)
    map.addSpawn(npcSpawn(npc, 'posto'), spots.posto[0] + BORDER_TILES, spots.posto[1] + BORDER_TILES)
  }
  map.addSpawn(npcSpawn('guilherme', 'patio'), STABLE_YARD[0] + BORDER_TILES, STABLE_YARD[1] + BORDER_TILES)
  STROLL_LOOP.forEach(([u, v], index) => map.addSpawn(strollSpawn(index), u + BORDER_TILES, v + BORDER_TILES))
  for (const band of BORDER_BANDS) map.addCollision(band)
  map.addCollision(chapelLampFoot())
  map.addDoor('porteira', gate, MAP_ID.trail, TRAIL_MAP.fromVillageSpawn)
  map.addDoor('morro', forestDoor, MAP_ID.morro, MAP_SPAWN.morroFromVillage)
  map.addSpawn(MAP_SPAWN.villageFromMorro, forestDoor.u0 - 0.5, laneV + 0.5)
  map.addSpawn(npcSpawn('lurdinha', 'loja'), SHOP_DOOR[0] + BORDER_TILES, SHOP_DOOR[1] + BORDER_TILES)
  map.addPieces([
    ['pedrinhas_p', 44.6, 28.3],
    ['arbusto', 45.3, 27.4],
    ['tufo_g', 44.3, 30.7],
    ['arbusto', 45.8, 31.9],
    ['tufo_m', 48.65, 28],
    ['pedrinhas_m', 48.4, 31.3],
    ['placa-morro', 49, 27.1], // Points along the road to the Morro (Lucas 2026-12-26).
    ['tufo_capim', 50.1, 31.3],
    ['arbusto', 49.1, 33.7],
    ['pedrinhas_p', 50.25, 28.3],
  ])
  map.write(MAP_FILE)
}

writeMap()
