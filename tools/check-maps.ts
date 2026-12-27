/**
 * Validates every map in maps/: the loader's own checks, the ground (atelier's tileset), pieces known to the atelier atlas, doors that lead to
 * a real map and spawn, and ways kept clear: no piece stands on a spawn, every spawn can walk to every door, and
 * every free path cell can be walked to (critic, 2026-12-09). Exits 1 with every problem listed. Runs in CI.
 * usage: pnpm check:maps
 */
import { readdirSync, readFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  blockFarmGround,
  CollisionGrid,
  fieldZoneOrigin,
  findPath,
  gardenFencePieces,
  gardenGate,
  gardenSign,
  gardenSizes,
  FOOTPRINT_HALF_SIZE_TILES,
  GROUND_TERRAIN,
  DEFAULT_SPAWN,
  HOUSE_FILES,
  INTERIOR_MAP,
  MAP_ID,
  MAP_SPAWN,
  ESTUFA_FILES,
  ESTUFA_SIDES,
  isWorkableCell,
  COOP_FILES,
  BARN_FILES,
  MINE_MAP_FILES,
  MINE_ZONE,
  type Ground,
  GroundTileset,
  isPointInPolygon,
  vec2,
  loadTiledMap,
  MapFormatError,
  readGround,
  type GameMap,
  type GroundPolygon,
  type GroundTilesetData,
  type TiledMap,
  isTrailSpawnName,
} from '@ff2/shared'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const MAPS_DIR = join(ROOT, 'maps')
const ATLAS_FILE = join(ROOT, 'apps/client/public/assets/atelier/phaser/pecas.json')
const GROUND_INFO_FILE = join(ROOT, 'apps/client/public/assets/atelier/tiles/chao.json')
const MAP_EXTENSION = '.tmj'
/** A walk counts as reaching a door when it ends this close to the door's middle (tiles). */
const DOOR_REACH_TILES = 1

const atlasFrames = new Set(Object.keys((JSON.parse(readFileSync(ATLAS_FILE, 'utf8')) as { frames: object }).frames))
const groundTileset = new GroundTileset(JSON.parse(readFileSync(GROUND_INFO_FILE, 'utf8')) as GroundTilesetData)
const problems: string[] = []
const maps = new Map<string, GameMap>()
const grounds = new Map<string, Ground>()

for (const file of readdirSync(MAPS_DIR).filter((name) => name.endsWith(MAP_EXTENSION))) {
  const id = basename(file, MAP_EXTENSION)
  try {
    const tiled = JSON.parse(readFileSync(join(MAPS_DIR, file), 'utf8')) as TiledMap
    maps.set(id, loadTiledMap(tiled))
    // The ground: atelier's tileset, every corner agreed on by the cells around it, a tile for every cell.
    const groundProblems: string[] = []
    const ground = readGround(tiled, groundTileset, groundProblems)
    for (let v = 0; v < ground.height; v++) {
      for (let u = 0; u < ground.width; u++) {
        if (ground.tileAt(u, v) < 0) groundProblems.push(`ground cell ${u},${v} meets three terrains`)
      }
    }
    problems.push(...groundProblems.map((problem) => `${file}: ${problem}`))
    grounds.set(id, ground)
  } catch (error) {
    const found = error instanceof MapFormatError ? error.problems : [String(error)]
    problems.push(...found.map((problem) => `${file}: ${problem}`))
  }
}

for (const [id, map] of maps) {
  for (const piece of map.pieces) {
    if (!atlasFrames.has(piece.piece)) problems.push(`${id}: piece "${piece.piece}" is not in the atelier atlas`)
  }
  for (const door of map.doors) {
    // The trail is built at run time from the player's gates (#337): only its spawn names are fixed.
    if (door.targetMap === MAP_ID.trail) {
      if (!isTrailSpawnName(door.targetSpawn)) {
        problems.push(`${id}: door "${door.name}" leads to unknown trail spawn "${door.targetSpawn}"`)
      }
      continue
    }
    // A door into the mine leads to every band's map (the floor picks one): each must have the spawn.
    // The same goes for the farmhouse, whose inside depends on its renovations.
    const files =
      door.targetMap === MAP_ID.mine
        ? MINE_MAP_FILES
        : door.targetMap === INTERIOR_MAP.house
          ? HOUSE_FILES
          : [door.targetMap]
    for (const file of files) {
      const target = maps.get(file)
      if (!target) problems.push(`${id}: door "${door.name}" leads to unknown map "${file}"`)
      // The return point moves with the completed building. Every barn or coop still needs its own entry point.
      else if (
        door.targetMap === MAP_ID.farm &&
        ((door.targetSpawn === MAP_SPAWN.farmFromEstufa && Object.values(ESTUFA_FILES).some((file) => file === id)) ||
          (door.targetSpawn === MAP_SPAWN.farmFromBarn && Object.values(BARN_FILES).some((file) => file === id)) ||
          (door.targetSpawn === MAP_SPAWN.farmFromCoop && Object.values(COOP_FILES).some((file) => file === id)))
      ) {
        if (!door.interior || door.private || !map.spawns.has(MAP_SPAWN.houseFromFarm))
          problems.push(id + ': missing shared passage')
      } else if (!target.spawns.has(door.targetSpawn)) {
        problems.push(`${id}: door "${door.name}" leads to unknown spawn "${door.targetSpawn}" in "${file}"`)
      }
    }
  }
}

function middleOf(area: GroundPolygon): { x: number; y: number } {
  const sum = area.reduce((total, point) => ({ x: total.x + point.x, y: total.y + point.y }), { x: 0, y: 0 })
  return { x: sum.x / area.length, y: sum.y / area.length }
}

/** Every collision cell the farmer fits in that can be walked to from `from`. */
function walkableFrom(map: GameMap, from: { x: number; y: number }): Uint8Array {
  const grid = map.collision
  const fits = (column: number, row: number) =>
    !grid.isSquareBlocked(grid.cellCentre(column), grid.cellCentre(row), FOOTPRINT_HALF_SIZE_TILES)
  const seen = new Uint8Array(grid.columns * grid.rows)
  const start = grid.cellOf(from.y) * grid.columns + grid.cellOf(from.x)
  const queue = [start]
  seen[start] = 1
  while (queue.length > 0) {
    const cell = queue.pop()!
    const column = cell % grid.columns
    const row = Math.floor(cell / grid.columns)
    for (const [dc, dr] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const [c, r] = [column + dc, row + dr]
      const next = r * grid.columns + c
      if (c < 0 || r < 0 || c >= grid.columns || r >= grid.rows || seen[next] || !fits(c, r)) continue
      seen[next] = 1
      queue.push(next)
    }
  }
  return seen
}

for (const [id, map] of maps) {
  for (const piece of map.pieces) {
    for (const [name, spawn] of map.spawns) {
      if (piece.footprint.length > 0 && isPointInPolygon(spawn.x, spawn.y, piece.footprint)) {
        problems.push(`${id}: piece "${piece.piece}" stands on spawn "${name}"`)
      }
    }
  }
  for (const [name, spawn] of map.spawns) {
    if (map.collision.isSquareBlocked(spawn.x, spawn.y, FOOTPRINT_HALF_SIZE_TILES)) {
      problems.push(`${id}: spawn "${name}" is blocked`)
      continue
    }
    for (const door of map.doors) {
      const middle = middleOf(door.area)
      const end = findPath(map.collision, vec2(spawn.x, spawn.y), vec2(middle.x, middle.y)).at(-1)
      if (!end || Math.hypot(end.x - middle.x, end.y - middle.y) > DOOR_REACH_TILES) {
        problems.push(`${id}: spawn "${name}" cannot walk to door "${door.name}"`)
      }
    }
  }
  // No street cut off: the farmer can walk to the middle of every path cell that is free, from the first spawn.
  const ground = grounds.get(id)
  const spawn = map.spawns.get(DEFAULT_SPAWN)
  if (!ground || !spawn) continue
  const reached = walkableFrom(map, spawn)
  const grid = map.collision
  for (let v = 0; v < ground.height; v++) {
    for (let u = 0; u < ground.width; u++) {
      if (ground.terrainOf(u, v) !== GROUND_TERRAIN.path) continue
      const [column, row] = [grid.cellOf(u + 0.5), grid.cellOf(v + 0.5)]
      if (grid.isSquareBlocked(grid.cellCentre(column), grid.cellCentre(row), FOOTPRINT_HALF_SIZE_TILES)) continue
      if (!reached[row * grid.columns + column]) problems.push(`${id}: path cell ${u},${v} cannot be walked to`)
    }
  }
}

// A mine floor's rock and stair zones (#180): every cell free and walkable from the way in, and the stair never shares
// a cell with a rock (it never opens under an ore rock, #183).
for (const id of MINE_MAP_FILES) {
  const map = maps.get(id)
  const spawn = map?.spawns.get(DEFAULT_SPAWN)
  if (!map || !spawn) {
    problems.push(`${id}: the mine floor map is missing or has no "${DEFAULT_SPAWN}" spawn`)
    continue
  }
  const reached = walkableFrom(map, spawn)
  const grid = map.collision
  const zoneCells = (kind: string) => {
    const cells = new Set<string>()
    for (const zone of map.zones.filter((candidate) => candidate.kind === kind)) {
      const xs = zone.area.map((point) => point.x)
      const ys = zone.area.map((point) => point.y)
      for (let v = Math.floor(Math.min(...ys)); v < Math.max(...ys); v++) {
        for (let u = Math.floor(Math.min(...xs)); u < Math.max(...xs); u++) cells.add(`${u},${v}`)
      }
    }
    return cells
  }
  const rocks = zoneCells(MINE_ZONE.rocks)
  const stair = zoneCells(MINE_ZONE.stair)
  if (rocks.size === 0 || stair.size === 0)
    problems.push(`${id}: needs "${MINE_ZONE.rocks}" and "${MINE_ZONE.stair}" zones`)
  for (const [kind, cells] of [
    [MINE_ZONE.rocks, rocks],
    [MINE_ZONE.stair, stair],
  ] as const) {
    for (const cell of cells) {
      const [u, v] = cell.split(',').map(Number) as [number, number]
      if (kind === MINE_ZONE.stair && rocks.has(cell))
        problems.push(`${id}: cell ${cell} is in both a rock and a stair zone`)
      const [column, row] = [grid.cellOf(u + 0.5), grid.cellOf(v + 0.5)]
      if (grid.isSquareBlocked(grid.cellCentre(column), grid.cellCentre(row), FOOTPRINT_HALF_SIZE_TILES)) {
        problems.push(`${id}: ${kind} zone cell ${cell} is blocked`)
      } else if (!reached[row * grid.columns + column])
        problems.push(`${id}: ${kind} zone cell ${cell} cannot be walked to`)
    }
  }
}

/** How far inside the gate a farmer walks to enter the garden, and how far in front of the sign one stands (tiles). */
const GARDEN_ENTRY_TILES = 0.5
const SIGN_STAND_TILES = 0.6

// The garden fence comes from the doc (#139): at every step the farmer can walk in at its gate and up to its sign.
for (const [id, map] of maps) {
  const origin = fieldZoneOrigin(map)
  const spawn = map.spawns.get(DEFAULT_SPAWN)
  const side = ESTUFA_SIDES.find((n) => ESTUFA_FILES[n] === id)
  if (side) {
    if (!spawn || !map.doors.some((d) => d.targetSpawn === MAP_SPAWN.farmFromEstufa))
      problems.push(id + ': missing greenhouse passage')
    for (let u = 0; u < map.widthTiles; u++)
      for (let v = 0; v < map.heightTiles; v++)
        if (isWorkableCell(map, u, v) !== (u > 0 && u <= side && v > 0 && v <= side))
          problems.push(id + ': wrong greenhouse plot at ' + u + ',' + v)
    continue
  }
  if (!origin || !spawn) continue
  for (const size of gardenSizes()) {
    const grid = new CollisionGrid(map.widthTiles, map.heightTiles)
    const fence = gardenFencePieces(origin, size).map((piece) => piece.footprint)
    blockFarmGround(grid, map, () => ({ cleared: false, at: null }), [], fence)
    const gate = gardenGate(origin, size)
    const sign = gardenSign(origin, size)
    const goals = [
      { name: 'gate', at: vec2(gate.x, gate.y - GARDEN_ENTRY_TILES) },
      { name: 'sign', at: vec2(sign.u, sign.v + SIGN_STAND_TILES) },
    ]
    for (const goal of goals) {
      const end = findPath(grid, vec2(spawn.x, spawn.y), goal.at).at(-1)
      if (!end || Math.hypot(end.x - goal.at.x, end.y - goal.at.y) > DOOR_REACH_TILES) {
        problems.push(`${id}: the garden's ${goal.name} cannot be walked to at ${size.cols}x${size.rows}`)
      }
    }
  }
}

if (problems.length > 0) {
  console.error(`map check failed:\n- ${problems.join('\n- ')}`)
  process.exit(1)
}
console.log(`map check ok: ${maps.size} map(s)`)
