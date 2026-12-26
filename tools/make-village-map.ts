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
  DEFAULT_SPAWN,
  GROUND_TERRAIN,
  MAP_ID,
  MAP_SPAWN,
  MINE_DOOR,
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
 * A Lavra's way in (#184): the mouth stands cut into the slope at the end of the serra lane, facing down it, where the
 * forest border starts; the door is the lane's last cell, right under the opening. The yard before it is 4x4 tiles.
 */
const MINE_DOOR_CELL: CellRect = { u0: 13, v0: 0, u1: 13, v1: 0 }
const MINE_YARD: CellRect = { u0: 12, v0: 0, u1: 15, v1: 3 }
/** The trodden earth runs on under the mouth, so the yard's earth reaches the opening (critic r1). */
const MINE_APRON: CellRect = { u0: 12, v0: -1, u1: 14, v1: -1 }
/**
 * The mouth's foot: its footprint (the rock hill's base, reaching a strip of bare ground in front of the drawn opening)
 * stops just short of the door cell's middle, so the opening stands right over the door.
 */
const MINE_MOUTH: Placed = ['mina-boca_fechada', 11.7, -1.39]
/** The border keeps its trees off the mouth and its rock shoulders. */
const MINE_MOUTH_LOT: CellRect = { u0: 8, v0: -6, u1: 15, v1: -1 }
/** Where a player coming up from the mine appears: one step down the yard in front of the mouth, facing the village. */
const MINE_ARRIVAL_TILE = [13.5, 1.6] as const
/** The yard's furniture: the old track out of the opening, a bench and a crate on the right, a street lamp either side of the mouth. */
const MINE_YARD_PIECES: readonly Placed[] = [
  // The cart's old track, out of the mouth down the yard (no footprint: ground dressing, critic r1).
  ['mina-trilho', 12.3, 1.6],
  ['banco', 15, 3.5],
  ['caixote', 14.6, 1.9],
  ['poste', 12.1, 1.0],
  ['poste', 14.9, 0.5],
]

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
  ]),
  // The chapel square at the top.
  { u0: 5, v0: 5, u1: 11, v1: 11 },
  // Exits: forest (right of the fair square), river (top left), serra (top right).
  ...street([
    [23, 19],
    [32, 19],
  ]),
  ...street([
    [4, 10],
    [0, 10],
  ]),
  ...street([
    [13, 6],
    [13, 0],
  ]),
  // The Pátio da Lavra (#184, owner 2026-12-18): the serra lane widens into packed earth before the mine's mouth.
  MINE_YARD,
  MINE_APRON,
]

/**
 * Buildings and street furniture: the piece at its foot, and the lot its footprint covers (kept clear of trees). Feet
 * are set so each footprint stays off the streets, with doors facing the camera (critic, 2026-12-07).
 */
const BUILDINGS: readonly (readonly [piece: Placed, lot: CellRect])[] = [
  [['venda', 20.12, 13.07], { u0: 18, v0: 11, u1: 23, v1: 15 }],
  [['forja', 28.55, 22.23], { u0: 27, v0: 21, u1: 31, v1: 23 }],
  [['carpintaria', 21.77, 28.51], { u0: 20, v0: 27, u1: 24, v1: 30 }],
  [['casa-ana', 13, 17.27], { u0: 11, v0: 16, u1: 15, v1: 19 }],
  [['casa-cedinho', 2.81, 7.14], { u0: 1, v0: 6, u1: 4, v1: 9 }],
  // The chapel square: the chapel's facade (+v) opens on it, the bell tower beside, the bandstand in the middle.
  [['capela_ruina', 7.9, 2.6], { u0: 6, v0: 0, u1: 9, v1: 4 }],
  [['torre_ruina', 4.5, 3.4], { u0: 3, v0: 2, u1: 5, v1: 4 }],
  // The donation box stands by the chapel's door, at the forecourt's edge, so the way in stays open (#174).
  [['caixa-doacao', 9.9, 5.4], { u0: 9, v0: 5, u1: 10, v1: 5 }],
  // The chapel keeps an open forecourt (2+ tiles) before its door; the bandstand stands aside with benches facing it
  // (critic, 2026-12-10).
  [['coreto_ruina', 11.4, 9.5], { u0: 10, v0: 8, u1: 12, v1: 10 }],
  [['banco', 11.4, 11.6], { u0: 10, v0: 11, u1: 12, v1: 11 }],
  // The board at the forge door, where night tool orders go (#171).
  [['mural', 26, 24.8], { u0: 25, v0: 24, u1: 26, v1: 24 }],
  // Far enough right of the fountain's corner for a farmer to walk between them to Tia Lurdinha (Lucas 2026-12-24).
  [['banca-animais', 22.75, 17.6], { u0: 21, v0: 17, u1: 23, v1: 18 }],
  [['banca-feira', 18.5, 17.6], { u0: 17, v0: 17, u1: 19, v1: 18 }],
  [['mural', 17.8, 22.4], { u0: 17, v0: 22, u1: 18, v1: 22 }],
  [['banco', 20.2, 22.5], { u0: 19, v0: 22, u1: 21, v1: 22 }],
  [['chafariz', 19.6, 19.9], { u0: 19, v0: 19, u1: 20, v1: 20 }],
]

/** Tio Cedinho, Tia Lurdinha and their daughter Patricia live in his house (Lucas 2026-12-24). */
const CEDINHO_DOOR = [3.3, 10.3] as const
/** The venda's door: nobody sleeps there, it only closes for the night. */
const SHOP_DOOR = [20.6, 16.7] as const

/**
 * The village's people (docs/design/village.md section 4): the door each goes in by (`casa`, on the face turned to
 * the camera) and their post a step out from it, where they stand by day. Tia Lurdinha stands at the end of the fair stall, in sight (behind it she was hidden).
 */
const NPC_SPOTS: Readonly<Record<VillageNpcId, { casa: readonly [number, number]; posto: readonly [number, number] }>> =
  {
    patricia: { casa: CEDINHO_DOOR, posto: [22.5, 19.4] },
    lurdinha: { casa: CEDINHO_DOOR, posto: [20.3, 17.7] },
    cida: { casa: [29.8, 24.3], posto: [29.0, 25.4] },
    ana: { casa: [13.6, 20.4], posto: [13.2, 21.4] },
    cedinho: { casa: CEDINHO_DOOR, posto: [21.4, 31.8] },
  }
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
/** Keep the village sign at the inner end of the road. */
const VILLAGE_SIGN: Placed = ['placa-vila', 31.4, 30.6]
/**
 * Border cells this close to the village's edge get only low plants, so the canopy never covers the village. Tall
 * crowns reach up the screen, so the two edges nearest the camera (bottom left and bottom right) keep them farther.
 */
const LOW_EDGE_TILES = 2.5
const LOW_FRONT_EDGE_TILES = 7
const LOW_PLANTS: readonly string[] = ['arbusto', 'tufo_g', 'arbusto', 'tufo_m']

/**
 * What makes the village lived in: things by the doors, flowers and tufts on the verges, a fence run, and pebbles on
 * the streets so the dirt is not one flat colour (critic, 2026-12-09). Tufts, flowers and pebbles have no footprint.
 */
const DRESSING: readonly Placed[] = [
  // By the doors.
  ['caixote', 23.7, 15.6],
  ['barril', 17.5, 15.5],
  ['balde', 26.6, 23.4],
  ['lenha', 24.6, 29.6],
  ['caixote', 24.5, 28.4],
  ['mural', 16.9, 19.2], // Ana's fishing orders, beside her front door (#328).
  ['florzinhas_g', 13, 19.8],
  ['florzinhas_m', 5.3, 9.6],
  ['florzinhas_g', 10.3, 4.8],
  ['cerca-curta', 10.6, 20.4],
  // The fair square's edges.
  ['caixote', 22.85, 17.3],
  ['barril', 22.95, 18.2],
  ['tufo_m', 16.6, 22.8],
  ['florzinhas_p', 22.8, 22.6],
  // Verges along the streets.
  ['tufo_g', 27.4, 30.2],
  ['tufo_m', 30.3, 27.6],
  ['tufo_p', 26.6, 26.8],
  ['florzinhas_m', 24.2, 24.8],
  ['tufo_g', 15.5, 13.5],
  ['tufo_p', 18.4, 16.3],
  ['florzinhas_p', 12.6, 12.9],
  ['tufo_m', 5.4, 5.2],
  ['tufo_p', 12.4, 6.8],
  ['tufo_g', 24.5, 18.3],
  ['tufo_m', 28.8, 21],
  // More grass in clumps beside the verge tufts (Lucas 2026-12-10): tall grass, a flowering tuft, sparse blades.
  ['tufo_capim', 27.9, 30.5],
  ['tufo_ralo', 27, 29.8],
  ['tufo_flor', 30.7, 27.2],
  ['tufo_ralo', 26.2, 27.2],
  ['tufo_capim', 15.1, 13.9],
  ['tufo_flor', 18.8, 16],
  ['tufo_ralo', 5.8, 5.6],
  ['tufo_capim', 12.8, 6.5],
  ['tufo_ralo', 24.1, 18.6],
  ['tufo_flor', 29.2, 21.3],
  ['tufo_ralo', 16.2, 23.1],
  // Pebbles on the dirt.
  ['pedrinhas_m', 28.7, 29.4],
  ['pedrinhas_p', 27.4, 25.6],
  ['pedrinhas_g', 21.2, 21.5],
  ['pedrinhas_p', 17.6, 18.7],
  ['pedrinhas_m', 14.6, 12.6],
  ['pedrinhas_p', 9.4, 10.2],
  ['pedrinhas_g', 6.4, 7.2],
  ['pedrinhas_p', 30.2, 19.6],
]

/**
 * One street lamp per gathering place (critic, 2026-12-10): lit at night through PIECE_LIGHTS. The chapel forecourt
 * gets its lamp only when the chapel is restored (Lucas, 2026-12-10): restoring it brings light to the square.
 */
const LAMPS: readonly Placed[] = [
  ['poste', 30.4, 28.6], // Arrival, by the FAZENDA sign.
  ['poste', 21.21, 22.39], // The fair square, at the bench's end: beside the fountain it closed the way to the stalls (Lucas 2026-12-24).
  ['poste', 21.6, 16.2], // Before the venda's door, clear of the fair stall.
]

/** Trees round the village, off the streets and clear of the buildings. */
const TREES: readonly Placed[] = [
  ['arvore', 3, 15],
  ['pinheiro', 5, 18],
  ['arvore', 7, 22],
  ['arbusto', 10, 25],
  ['pinheiro', 14, 27],
  ['arvore', 3, 25],
  ['pinheiro', 20, 3],
  ['arvore', 24, 6],
  ['pinheiro', 26, 10],
  ['arvore', 22, 9],
  ['arbusto', 25, 14],
  ['pinheiro', 18, 28],
  ['arvore', 6, 28],
  ['arbusto', 2, 20],
  ['arvore', 16, 30],
  ['pinheiro', 24, 30],
  ['arbusto', 30, 26],
  ['arvore', 31, 23],
  ['pinheiro', 29, 14],
  ['arbusto', 16, 3],
]
/** Trees keep this far (tiles) from streets and buildings. */
const TREE_CLEARANCE_TILES = 1.5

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

/** The forest around the village (map coordinates): trees on a jittered grid, off the roads. */
function borderTrees(ground: Ground): Placed[] {
  const trees: Placed[] = []
  const inside = (u: number, v: number) =>
    u > BORDER_TILES - 1 &&
    v > BORDER_TILES - 1 &&
    u < BORDER_TILES + MAP_SIZE_TILES + 1 &&
    v < BORDER_TILES + MAP_SIZE_TILES + 1
  for (let v = 0.8; v < WORLD_SIZE_TILES; v += BORDER_TREE_SPACING) {
    for (let u = 0.8; u < WORLD_SIZE_TILES; u += BORDER_TREE_SPACING) {
      const noise = cellNoise(Math.round(u * 10), Math.round(v * 10))
      const at: [number, number] = [u + ((noise % 9) - 4) / 10, v + ((noise % 7) - 3) / 10]
      if (at[0] >= forestDoor.u0 || inside(at[0], at[1])) continue
      if (at[0] >= eastRoad.u0 && at[1] > laneV - 2.5 && at[1] < laneV + 5) continue
      // Leave the passage clear of trunks and foreground canopies on both sides.
      if (
        at[1] >= MAP_SIZE_TILES + BORDER_TILES &&
        at[0] > BORDER_TILES + ROAD_OUT.u0 - 1.5 &&
        at[0] < BORDER_TILES + ROAD_OUT.u1 + 5
      )
        continue
      if (inRect(shiftRect(MINE_MOUTH_LOT), at[0], at[1])) continue
      if (ground.terrainOf(Math.floor(at[0]), Math.floor(at[1])) === GROUND_TERRAIN.path) continue
      const front = at[0] > BORDER_TILES + MAP_SIZE_TILES || at[1] > BORDER_TILES + MAP_SIZE_TILES
      const low = edgeDistance(at[0], at[1]) < (front ? LOW_FRONT_EDGE_TILES : LOW_EDGE_TILES)
      const kinds = low ? LOW_PLANTS : BORDER_TREES
      trees.push([kinds[noise % kinds.length]!, at[0], at[1]])
    }
  }
  return trees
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

function writeMap(): void {
  const ground = layGround()
  const map = new TiledMapWriter(ground, 'Vila do Sino written by tools/make-village-map.ts (docs/design/village.md)')
  const buildings = BUILDINGS.map(([piece]) => piece)
  const village = [
    VILLAGE_SIGN,
    ...buildings,
    ...DRESSING,
    ...LAMPS,
    MINE_MOUTH,
    ...MINE_YARD_PIECES,
    ...TREES.filter((tree) => placeable(ground, tree)),
  ].map(shiftPlaced)
  // Crates in the village and mine yard reuse the farm shipping-box art as scenery, not a shipping box (#650).
  const isDecorativeProp = ([frame]: Placed) => frame === 'caixote'
  map.addPieces([...village.filter((piece) => !isDecorativeProp(piece)), ...borderTrees(ground)])
  map.addPieces(village.filter(isDecorativeProp), { scenery: true })
  const [arrivalU, arrivalV] = [ARRIVAL_TILE[0] + BORDER_TILES, ARRIVAL_TILE[1] + BORDER_TILES]
  map.addSpawn(DEFAULT_SPAWN, arrivalU, arrivalV)
  map.addSpawn(MAP_SPAWN.villageFromFarm, arrivalU, arrivalV)
  map.addSpawn(MAP_SPAWN.villageFromMine, MINE_ARRIVAL_TILE[0] + BORDER_TILES, MINE_ARRIVAL_TILE[1] + BORDER_TILES)
  for (const [npc, spots] of Object.entries(NPC_SPOTS) as [VillageNpcId, (typeof NPC_SPOTS)[VillageNpcId]][]) {
    map.addSpawn(npcSpawn(npc, 'casa'), spots.casa[0] + BORDER_TILES, spots.casa[1] + BORDER_TILES)
    map.addSpawn(npcSpawn(npc, 'posto'), spots.posto[0] + BORDER_TILES, spots.posto[1] + BORDER_TILES)
  }
  STROLL_LOOP.forEach(([u, v], index) => map.addSpawn(strollSpawn(index), u + BORDER_TILES, v + BORDER_TILES))
  for (const band of BORDER_BANDS) map.addCollision(band)
  map.addDoor('porteira', gate, MAP_ID.trail, TRAIL_MAP.fromVillageSpawn)
  map.addDoor(MINE_DOOR, shiftRect(MINE_DOOR_CELL), MAP_ID.mine, MAP_SPAWN.mineFromVillage)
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
